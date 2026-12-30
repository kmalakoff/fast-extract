import Module from 'module';

// `node -e`, `node -p` and stdin scripts define require and __filename as globals, so a typeof check alone
// sends the ESM build down the CJS branch there; only the CJS build has module-scoped bindings that differ from the globals.
const _require = typeof require !== 'undefined' && require !== global.require ? require : Module.createRequire(import.meta.url);

export default function optionalRequire(name: string): unknown {
  try {
    return _require(name);
  } catch (_err) {
    return null;
  }
}
