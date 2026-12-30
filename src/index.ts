import type { Callback, Options, Source } from './types.ts';
import worker from './worker.ts';

export { default as createWriteStream } from './create-write-stream.ts';
export * from './types.ts';

export default function fastExtract(src: Source, dest: string): Promise<void>;
export default function fastExtract(src: Source, dest: string, type: string): Promise<void>;
export default function fastExtract(src: Source, options: Options): Promise<void>;
export default function fastExtract(src: Source, dest: string, options: Options): Promise<void>;

export default function fastExtract(src: Source, dest: string, callback: Callback): void;
export default function fastExtract(src: Source, dest: string, type: string, callback: Callback): void;
export default function fastExtract(src: Source, options: Options, callback: Callback): void;
export default function fastExtract(src: Source, dest: string, options: Options, callback: Callback): void;

export default function fastExtract(src: Source, dest: string | Options | Callback, options?: Options | Callback | string, callback?: Callback): void | Promise<void> {
  if (typeof options === 'function') {
    callback = options;
    options = undefined;
  }

  let resolvedDest: string;
  let resolvedOptions: Options;
  if (typeof dest === 'string') {
    resolvedDest = dest;
    resolvedOptions = typeof options === 'string' ? { type: options } : ((options || {}) as Options);
  } else {
    resolvedOptions = dest && typeof dest === 'object' ? dest : {};
    resolvedDest = resolvedOptions.dest as string;
  }

  if (typeof callback === 'function') return worker(src, resolvedDest, resolvedOptions, callback);
  return new Promise((resolve, reject) => worker(src, resolvedDest, resolvedOptions, (err?: Error | null) => (err ? reject(err) : resolve())));
}
