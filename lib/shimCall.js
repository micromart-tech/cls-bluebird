'use strict';

/*
 * cls-bluebird
 * Function to shim `Promise.prototype.call`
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

var hasOwnProperty = Object.prototype.hasOwnProperty;

/**
 * Patch `call` method to run callbacks in current CLS context.
 *
 * @param {Function} Promise - Bluebird Promise constructor to patch
 * @param {Object|Set} ns - CLS namespace or Set of namespaces to bind callbacks to
 * @returns {undefined}
 */
module.exports = function(Promise, ns) {
	// Patch method
	shimmer.wrap(Promise.prototype, 'call', function(callOriginal) {
		return function() {
			// Temporarily wrap `this._then` to bind the object method to current CLS context
			// (`this.call()` will call `this._then()` synchronously)
			var _thenOriginal = this._then,
				ownProperty = hasOwnProperty.call(this, '_then');

			this._then = function() {
				// Unwrap `this._then`
				if (ownProperty) {
					this._then = _thenOriginal;
				} else {
					delete this._then;
				}

				// Bind function that will be called to call object method to CLS context
				var callback = arguments[0];
				if (typeof callback === 'function') {
					// If ns is a Set, bind to all namespaces
					if (ns instanceof Set) {
						arguments[0] = bindToMultipleNamespaces(callback, ns);
					} else {
						// Single namespace case (backward compatibility)
						arguments[0] = ns.bind(callback);
					}
				}

				// Run original `this._then` method
				return _thenOriginal.apply(this, arguments);
			};

			// Call original `call` method
			return callOriginal.apply(this, arguments);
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
