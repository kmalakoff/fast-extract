# Changelog

All notable changes to fast-extract are documented here.

## [1.14.13] - 2026-11-23

### Fixed

- `fastExtract(src, dest, callback)` no longer passes the `dest` string as `options` (which threw `TypeError: Object.keys called on non-object` on Node 0.8–0.12 and spread string indices into `options` on Node 4+).
- `fastExtract(src, options[, callback])` now resolves `options.dest` without overwriting `options.type` with the options object.
