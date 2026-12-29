# Changelog

All notable changes to fast-extract are documented here.

## [1.14.17] - 2026-12-29

### Fixed

- On Node 0.8, a process that loads fast-extract now exits; a progress timer kept it alive.

## [1.14.16] - 2026-12-29

### Fixed

- Importing the ES module build from node -e, node -p or a script piped to Node no longer resolves files and dependencies from the current directory (or crashes); it now behaves as it does from a script file.

## [1.14.15] - 2026-12-28

### Fixed

- Extracting a zip whose deflate entry uses a data descriptor and whose data contains a literal `PK` signature (for example a zip nested inside a zip) no longer fails with `Truncated archive: unexpected end of file data`. Requires zip-iterator ^3.3.5 (fast-extract#83).

### Changed

- Requires extract-base-iterator 3.5.2 or later, which rejects archive entries whose path or link target would leave the destination folder.

## [1.14.13] - 2026-11-23

### Fixed

- `fastExtract(src, dest, callback)` no longer passes the `dest` string as `options` (which threw `TypeError: Object.keys called on non-object` on Node 0.8–0.12 and spread string indices into `options` on Node 4+).
- `fastExtract(src, options[, callback])` now resolves `options.dest` without overwriting `options.type` with the options object.
