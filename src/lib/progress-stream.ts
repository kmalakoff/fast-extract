import { Transform } from 'extract-base-iterator';
import type { TransformCallback } from 'stream';

export interface Update {
  percentage: number;
  transferred: number;
  length: number;
  remaining: number;
  eta: number;
  runtime: number;
  delta: number;
  speed: number;
}

export interface ProgressOptions {
  length?: number;
  time?: number;
}

const RESOLUTION = 4; // speed buckets per second
const WINDOW = 5; // seconds averaged for speed
const MAX_TICK = 65535;

// Counts the bytes passing through and reports progress. It starts no timers (a timer keeps a Node 0.8 process alive):
// speed buckets are keyed from Date.now() when a chunk arrives.
export class ProgressStream extends Transform {
  private length: number;
  private time: number;
  private transferred = 0;
  private delta = 0;
  private startTime = Date.now();
  private nextUpdate: number;
  private onProgress: (update: Update) => void;
  private update: Update;
  private buffer: number[] = [0];
  private pointer = 1;
  private last = 0;

  constructor(options: ProgressOptions, onProgress: (update: Update) => void) {
    super();
    this.length = options.length || 0;
    this.time = options.time || 0;
    this.onProgress = onProgress;
    this.nextUpdate = this.startTime + this.time;
    this.update = { percentage: 0, transferred: 0, length: this.length, remaining: this.length, eta: 0, runtime: 0, delta: 0, speed: 0 };
    this.last = (this.tick() - 1) & MAX_TICK;
  }

  setLength(length: number): void {
    this.length = length;
    this.update.length = length;
    this.update.remaining = length - this.update.transferred;
    this.emit('length', length);
  }

  _transform(chunk: Buffer | string, _encoding: BufferEncoding, callback: TransformCallback): void {
    const len = chunk.length;
    this.transferred += len;
    this.delta += len;
    this.update.transferred = this.transferred;
    this.update.remaining = this.length >= this.transferred ? this.length - this.transferred : 0;
    if (Date.now() >= this.nextUpdate) this.emitProgress(false);
    callback(null, chunk);
  }

  _flush(callback: TransformCallback): void {
    this.emitProgress(true);
    callback();
  }

  private tick(): number {
    return (1 + Math.floor((Date.now() - this.startTime) / (1000 / RESOLUTION))) & MAX_TICK;
  }

  // bytes per second over the last WINDOW seconds, from a ring of cumulative per-bucket counts
  private measure(delta: number): number {
    const size = RESOLUTION * WINDOW;
    const tick = this.tick();
    let dist = (tick - this.last) & MAX_TICK;
    if (dist > size) dist = size;
    this.last = tick;
    while (dist--) {
      if (this.pointer === size) this.pointer = 0;
      this.buffer[this.pointer] = this.buffer[this.pointer === 0 ? size - 1 : this.pointer - 1];
      this.pointer++;
    }
    if (delta) this.buffer[this.pointer - 1] += delta;
    const top = this.buffer[this.pointer - 1];
    const bottom = this.buffer.length < size ? 0 : this.buffer[this.pointer === size ? 0 : this.pointer];
    return this.buffer.length < RESOLUTION ? top : ((top - bottom) * RESOLUTION) / this.buffer.length;
  }

  private emitProgress(ended: boolean): void {
    const update = this.update;
    update.delta = this.delta;
    update.percentage = ended ? 100 : this.length ? (this.transferred / this.length) * 100 : 0;
    update.speed = this.measure(this.delta);
    update.eta = Math.round(update.remaining / update.speed);
    update.runtime = parseInt(String((Date.now() - this.startTime) / 1000), 10);
    this.nextUpdate = Date.now() + this.time;
    this.delta = 0;
    this.onProgress(update);
  }
}

export default function progressStream(options: ProgressOptions, onProgress: (update: Update) => void): ProgressStream {
  return new ProgressStream(options, onProgress);
}
