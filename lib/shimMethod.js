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

	// Special handling for methods that commonly lose CLS context
	// These methods are often used in frameworks like Sequelize and can cause
	// CLS context to be lost due to their side-effect nature or promise chain isolation
	var isSpecialMethod = methodName === 'tap' || methodName === 'tapCatch' || 
		methodName === 'finally' || methodName === 'lastly' || 
		methodName === 'done' || methodName === 'asCallback';

	// Patch method
	shimmer.wrap(obj, methodName, function(original) {
		return function() {
			// For special methods like .tap(), we need to ensure CLS context is preserved
			var contexts = null;
			if (isSpecialMethod) {
				// Store the current CLS context for each namespace
				contexts = {};
				if (ns instanceof Set) {
					ns.forEach(function(namespace) {
						contexts[namespace.name] = namespace.active;
					});
				} else {
					contexts[ns.name] = ns.active;
				}
			}

			for (var i = 0; i < args.length; i++) {
				var argIndex = args[i];
				if (argIndex < 0) argIndex += arguments.length;

				var callback = arguments[argIndex];
				if (typeof callback === 'function') {
					// If ns is a Set, bind to all namespaces
					if (ns instanceof Set) {
						arguments[argIndex] = bindToMultipleNamespaces(callback, ns, isSpecialMethod ? contexts : null);
					} else {
						// Single namespace case (backward compatibility)
						if (isSpecialMethod && contexts && contexts[ns.name]) {
							// For special methods, ensure we preserve the context
							arguments[argIndex] = bindWithContextPreservation(callback, ns, contexts[ns.name]);
						} else {
							arguments[argIndex] = ns.bind(callback);
						}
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
 * @param {Object} contexts - Optional contexts to preserve for special methods
 * @returns {Function} - The bound callback function
 */
function bindToMultipleNamespaces(callback, namespaces, contexts) {
	var boundCallback = callback;
	namespaces.forEach(function(namespace) {
		if (contexts && contexts[namespace.name]) {
			// For special methods, preserve the context
			boundCallback = bindWithContextPreservation(boundCallback, namespace, contexts[namespace.name]);
		} else {
			boundCallback = namespace.bind(boundCallback);
		}
	});
	return boundCallback;
}

/**
 * Bind a callback with context preservation for special methods
 *
 * @param {Function} callback - The callback function to bind
 * @param {Object} namespace - CLS namespace to bind to
 * @param {Object} context - The context to preserve
 * @returns {Function} - The bound callback function
 */
function bindWithContextPreservation(callback, namespace, context) {
	return function() {
		// Temporarily restore the context if it's not active
		var wasActive = namespace.active === context;
		if (!wasActive && context) {
			namespace.enter(context);
		}
		
		try {
			return callback.apply(this, arguments);
		} finally {
			// Restore the previous context if we changed it
			if (!wasActive && context) {
				namespace.exit(context);
			}
		}
	};
}
