'use strict';

/*
 * cls-bluebird
 * Function to shim `Promise.using`
 *
 * `Promise.using()` calls `.then()` and `.lastly` internally which leads to
 * unnecessary CLS context binding with a naive patch.
 *
 * This custom patch intercepts calls to `Promise.all()` (v3) or `Promise.settle()` (v2)
 * within `Promise.using()` and patches the resulting promise's `.then`/`.lastly` methods
 * so they do not bind callbacks to CLS context.
 *
 * NB This patch could break if bluebird internals change, but this is covered by the tests.
 */

// Polyfill for older Node.js versions
var Set = global.Set || function() {
	var values = [];
	
	return {
		add: function(value) {
			if (values.indexOf(value) === -1) {
				values.push(value);
			}
			return this;
		},
		has: function(value) {
			return values.indexOf(value) !== -1;
		},
		forEach: function(callback) {
			for (var i = 0; i < values.length; i++) {
				callback(values[i], values[i], this);
			}
		}
	};
};

// Modules
var shimmer = require('shimmer');

// Exports

/**
 * Patch `Promise.using` method to run callbacks in current CLS context.
 *
 * @param {Function} Promise - Bluebird Promise constructor to patch
 * @param {Object|Set} ns - CLS namespace or Set of namespaces to bind callbacks to
 * @param {boolean} v3 - `true` if bluebird being patched is v3.x
 * @returns {undefined}
 */
module.exports = function(Promise, ns, v3) {
	(v3 ? patchV3 : patchV2)(Promise, ns);
};

// Patch for `Promise.using()` in bluebird v3
function patchV3(Promise, ns) {
	var thenOriginal = Promise.prototype.then.__original,
		lastlyOriginal = Promise.prototype.lastly.__original;

	// Patch method
	shimmer.wrap(Promise, 'using', function(usingOriginal) {
		return function() {
			// Bind `using` callback (last arg)
			var argIndex = arguments.length - 1,
				callback = arguments[argIndex];
			if (typeof callback === 'function') {
				// If ns is a Set, bind to all namespaces
				if (ns instanceof Set) {
					arguments[argIndex] = bindToMultipleNamespaces(callback, ns);
				} else {
					// Single namespace case (backward compatibility)
					arguments[argIndex] = ns.bind(callback);
				}
			}

			// Temporarily patch `Promise.all()`
			shimmer.wrap(Promise, 'all', function(allOriginal) {
				return function(promises) {
					// Remove temporary patch on `Promise.all()`
					Promise.all = allOriginal;

					// Call original `Promise.all()`
					var p = allOriginal.call(this, promises);

					// Patch `.then()` method on this promise to not bind callbacks
					p.then = function() {
						var p = thenOriginal.apply(this, arguments);

						// Patch `.lastly()` method on this promise to not bind callbacks
						p.lastly = lastlyOriginal;
						
						return p;
					};

					return p;
				};
			});

			// Call original `Promise.using()` method
			return usingOriginal.apply(this, arguments);
		};
	});
}

// Patch for `Promise.using()` in bluebird v2
function patchV2(Promise, ns) {
	var thenOriginal = Promise.prototype.then.__original;

	// Patch method
	shimmer.wrap(Promise, 'using', function(usingOriginal) {
		return function() {
			// Bind `using` callback (last arg)
			var argIndex = arguments.length - 1,
				callback = arguments[argIndex];
			if (typeof callback === 'function') {
				// If ns is a Set, bind to all namespaces
				if (ns instanceof Set) {
					arguments[argIndex] = bindToMultipleNamespaces(callback, ns);
				} else {
					// Single namespace case (backward compatibility)
					arguments[argIndex] = ns.bind(callback);
				}
			}

			// Temporarily patch `Promise.settle()`
			shimmer.wrap(Promise, 'settle', function(settleOriginal) {
				return function(resources) {
					// Remove temporary patch on `Promise.settle()`
					Promise.settle = settleOriginal;

					// Call original `Promise.settle()`
					var p = settleOriginal.call(this, resources);

					// Patch `.then()` method on this promise to not bind callbacks
					p.then = function() {
						var p = thenOriginal.apply(this, arguments);

						// Patch `.then()` method on this promise to not bind callbacks
						p.then = thenOriginal;
						return p;
					};

					return p;
				};
			});

			// Call original `Promise.using()` method
			return usingOriginal.apply(this, arguments);
		};
	});
}

/**
 * Bind a callback to multiple namespaces
 *
 * @param {Function} callback - The callback function to bind
 * @param {Set} namespaces - Set of namespaces to bind to
 * @returns {Function} - The bound callback function
 */
function bindToMultipleNamespaces(callback, namespaces) {
	var boundCallback = callback;
	namespaces.forEach(function(namespace) {
		boundCallback = namespace.bind(boundCallback);
	});
	return boundCallback;
}
