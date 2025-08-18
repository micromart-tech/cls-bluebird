# Changelog

## 2.2.0

* **NEW**: Support for multiple namespaces per Promise instance
* **NEW**: Prevent multiple patching of the same Promise constructor
* **NEW**: Global registry to track patched promises and their namespaces
* **NEW**: Utility functions: `isPatched()`, `getNamespaces()`, `getRegistry()`
* **IMPROVEMENT**: All shim functions now support multiple namespaces
* **IMPROVEMENT**: Better security against duplicate patching
* **IMPROVEMENT**: Maintains backward compatibility with single namespace usage
* **FIX**: Enhanced CLS context preservation for `.tap()`, `.finally()`, `.lastly()`, `.done()`, and `.asCallback()` methods
* **FIX**: Resolves CLS context loss in Sequelize `afterFind` hooks and similar framework scenarios

## 2.1.0

* Fix: `Promise.coroutine.addYieldHandler()` is maintained
* Patch `.tapCatch()` prototype method
* Tests: Workaround for uncaught rejections bug in Bluebird v3.5.1
* Travis CI run tests on Node versions 8 + 9
* Travis CI does not run tests on Node versions before v4
* Skip Travis CI runs on release tags
* Test against latest Bluebird v3
* Update dev dependencies
* Code style: Fix spacing in tests

## 2.0.1

* Correct typos in README

## 2.0.0

* Complete re-write
* New test suite

## 1.1.3

* Improved validation that `ns` argument is a namespace
* Add npm keywords

## 1.1.2

* README

## 1.1.1

* Use `is-bluebird` module for checking `Promise` argument

## 1.1.0

* Remove peer dependencies
* Update `shimmer` dependency

## 1.0.1

* Fix: `domain` argument for `_addCallbacks`

## 1.0.0

* Initial release