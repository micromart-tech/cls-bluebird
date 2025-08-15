'use strict';

/*
 * cls-bluebird
 * Function to shim `Promise.prototype._resolveFromExecutor`
 * in order to patch `onCancel` handler in `new Promise()`.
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
 * Patch `_resolveFromExecutor` proto method to run `onCancel` callbacks in current CLS context.
 *
 * @param {Function} Promise - Bluebird Promise constructor to patch
 * @param {Object|Set} ns - CLS namespace or Set of namespaces to bind callbacks to
 * @returns {undefined}
 */
module.exports = function(Promise, ns) {
	// Patch method
	shimmer.wrap(Promise.prototype, '_resolveFromExecutor', function(_resolveFromExecutorOriginal) {
		return function(executor) {
			// Patch executor
			var executorPatched = function() {
				var onCancel = arguments[2];
				if (onCancel) {
					// Patch onCancel function
					arguments[2] = function(fn) {
						// Bind onCancel handler to current CLS context
						if (typeof fn === 'function') {
							// If ns is a Set, bind to all namespaces
							if (ns instanceof Set) {
								fn = bindToMultipleNamespaces(fn, ns);
							} else {
								// Single namespace case (backward compatibility)
								fn = ns.bind(fn);
							}
						}
						return onCancel.call(this, fn);
					};
				}

				return executor.apply(this, arguments);
			};

			// Call original method
			return _resolveFromExecutorOriginal.call(this, executorPatched);
		};
	});
};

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
