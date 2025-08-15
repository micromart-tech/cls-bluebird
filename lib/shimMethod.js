'use strict';

/*
 * cls-bluebird
 * Function to shim an object method to retain CLS context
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
 * Patch method to run callbacks in current CLS context.
 *
 * @param {Object} obj - Object on which to find method
 * @param {string} methodName - method name
 * @param {Array} args - Array of indexes of arguments which are callbacks
 *   (negative numbers count from end e.g. -1 is last argument, -2 is penultimate)
 * @param {Object|Set} ns - CLS namespace or Set of namespaces to bind callbacks to
 * @returns {undefined}
 */
module.exports = function(obj, methodName, args, ns) {
	// Skip non-existent methods
	if (!obj[methodName]) return;

	// Patch method
	shimmer.wrap(obj, methodName, function(original) {
		return function() {
			for (var i = 0; i < args.length; i++) {
				var argIndex = args[i];
				if (argIndex < 0) argIndex += arguments.length;

				var callback = arguments[argIndex];
				if (typeof callback === 'function') {
					// If ns is a Set, bind to all namespaces
					if (ns instanceof Set) {
						arguments[argIndex] = bindToMultipleNamespaces(callback, ns);
					} else {
						// Single namespace case (backward compatibility)
						arguments[argIndex] = ns.bind(callback);
					}
				}
			}

			return original.apply(this, arguments);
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
