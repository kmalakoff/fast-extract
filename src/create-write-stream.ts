import type { CallFn } from 'call-once-fn';
import callOnce from 'call-once-fn';
import oo from 'on-one';
import writer from './compat/flush-write-stream.ts';
import createPipeline from './create-pipeline.ts';
import exitCleanup from './exit-cleanup.ts';

import type { Options, OptionsInternal } from './types.ts';

export default function createWriteStream(dest: string, options_: Options): NodeJS.WritableStream {
  if (typeof options_ === 'string') options_ = { type: options_ };
  const options: OptionsInternal = { ...options_ };
  const streams = createPipeline(dest, options);
  exitCleanup.add(dest);

  // Get first and last streams
  const first = streams[0];
  const last = streams[streams.length - 1];

  let error: Error | null = null;
  let ended = false;
  let lastFinished = false;
  let finishCallback: (() => void) | null = null;
  let errorEmittedOnWrite = false;

  // Manually pipe streams (instead of using pump which has complex completion semantics)
  for (let i = 0; i < streams.length - 1; i++) {
    streams[i].pipe(streams[i + 1]);
  }

  // Handle errors from all streams - use on-one to ensure each stream only triggers once
  let errorHandling = false;
  function handleError(err: Error): void {
    if (!err || errorHandling) return; // only handle actual errors, once
    errorHandling = true;
    error = err;
    // Emit error immediately to prevent 'finish' from being emitted (Node 12 timing issue)
    if (!errorEmittedOnWrite) {
      errorEmittedOnWrite = true;
      write.destroy(err);
    }
    // Note: Don't clean up dest on error - if user retries with force, safeRm will handle it.
    // Background cleanup here causes race conditions where new files get deleted.
    exitCleanup.remove(dest);
  }

  // Listen for errors on all streams (errors may not propagate through all pipe types)
  for (let i = 0; i < streams.length; i++) {
    oo(streams[i], ['error'], handleError as unknown as CallFn);
  }

  // Track when last stream finishes (use on-one for cross-version compatibility)
  oo(last, ['end', 'close', 'finish'], () => {
    if (error) return; // don't complete if errored
    lastFinished = true;
    if (finishCallback) {
      finishCallback();
      finishCallback = null;
    }
  });

  function onEnd(callback: (err?: Error | null) => void): void {
    if (error || ended) return callback();
    ended = true;
    exitCleanup.remove(dest);
    callback();
  }

  const write = writer(
    function write(chunk, encoding, callback) {
      if (error) return callback(error);
      first.write(chunk, encoding, (err) => {
        if (error) return; // skip if errored
        if (err) {
          error = err;
          errorEmittedOnWrite = true; // error will be emitted by Writable base class via callback
          return callback(err);
        }
        callback();
      });
    },
    function flush(callback: (error?: Error | null) => void): void {
      if (error) {
        errorEmittedOnWrite = true; // error will be emitted by Writable base class via callback
        return callback(error);
      }

      // Ensure callback is only called once (race conditions on older Node)
      const cb = callOnce(callback as unknown as CallFn) as unknown as (err?: Error | null) => void;

      const onComplete = (): void => {
        if (error) return cb(error);
        onEnd(cb);
      };

      // If last already finished, complete immediately
      if (lastFinished) {
        onComplete();
      } else {
        // Wait for last stream to finish
        finishCallback = onComplete;

        // End the first stream to signal no more data - this propagates through the pipeline
        first.end();
      }
    }
  );

  // Track when error is emitted on write stream (from any source)
  write.on('error', () => {
    errorEmittedOnWrite = true;
  });

  return write;
}
