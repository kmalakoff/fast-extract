import assert from 'assert';

import progressStream, { type Update } from '../../../src/lib/progress-stream.ts';

// strings become Buffers of the same byte length when written
function chunk(size: number): string {
  return new Array(size + 1).join('a');
}

// runs `check` on the next turns until it returns true, then continues; the run's kill timer bounds a stuck wait
function until(check: () => boolean, callback: () => void): void {
  if (check()) return callback();
  setTimeout(() => until(check, callback), 1);
}

function run(options: { length?: number; time?: number }, sizes: number[], callback: (updates: Update[]) => void): void {
  const updates: Update[] = [];
  const stream = progressStream(options, (update) => {
    updates.push({ ...update });
  });
  stream.on('end', () => callback(updates));
  stream.resume();
  for (let index = 0; index < sizes.length; index++) stream.write(chunk(sizes[index]));
  stream.end();
}

describe('progressStream', () => {
  it('reports every chunk then a final 100% update', (done) => {
    run({ length: 1000 }, [250, 250, 500], (updates) => {
      assert.deepEqual(
        updates.map((u) => u.transferred),
        [250, 500, 1000, 1000]
      );
      assert.deepEqual(
        updates.map((u) => u.percentage),
        [25, 50, 100, 100]
      );
      assert.deepEqual(
        updates.map((u) => u.remaining),
        [750, 500, 0, 0]
      );
      assert.deepEqual(
        updates.map((u) => u.delta),
        [250, 250, 500, 0]
      );
      assert.deepEqual(
        updates.map((u) => u.length),
        [1000, 1000, 1000, 1000]
      );
      for (let index = 0; index < updates.length; index++) {
        assert.ok(Number.isFinite(updates[index].speed) && updates[index].speed >= 0);
        assert.equal(typeof updates[index].eta, 'number');
        assert.equal(typeof updates[index].runtime, 'number');
      }
      assert.ok(updates[0].speed > 0);
      done();
    });
  });

  it('reports 0% while the length is unknown and 100% at the end', (done) => {
    run({}, [100, 100], (updates) => {
      assert.deepEqual(
        updates.map((u) => u.percentage),
        [0, 0, 100]
      );
      assert.deepEqual(
        updates.map((u) => u.remaining),
        [0, 0, 0]
      );
      assert.deepEqual(
        updates.map((u) => u.transferred),
        [100, 200, 200]
      );
      done();
    });
  });

  it('reports a final update when nothing was written', (done) => {
    run({ length: 10 }, [], (updates) => {
      assert.equal(updates.length, 1);
      assert.equal(updates[0].percentage, 100);
      assert.equal(updates[0].transferred, 0);
      done();
    });
  });

  it('uses the length set after chunks have passed', (done) => {
    const updates: Update[] = [];
    const lengths: number[] = [];
    const stream = progressStream({}, (update) => {
      updates.push({ ...update });
    });
    stream.on('length', (length: number) => lengths.push(length));
    stream.on('end', () => {
      assert.deepEqual(lengths, [1000]);
      assert.deepEqual(
        updates.map((u) => u.length),
        [0, 1000, 1000]
      );
      assert.deepEqual(
        updates.map((u) => u.remaining),
        [0, 500, 500]
      );
      assert.deepEqual(
        updates.map((u) => u.percentage),
        [0, 50, 100]
      );
      done();
    });
    stream.resume();
    stream.write(chunk(250));
    stream.setLength(1000);
    stream.write(chunk(250));
    stream.end();
  });

  it('reports a chunk only after the time has passed', (done) => {
    const updates: Update[] = [];
    const stream = progressStream({ length: 100, time: 50 }, (update) => {
      updates.push({ ...update });
    });
    const waitUntil = Date.now() + 50;
    stream.resume();
    stream.write(chunk(10));
    assert.equal(updates.length, 0);
    until(
      () => Date.now() >= waitUntil,
      () => {
        stream.write(chunk(10));
        assert.equal(updates.length, 1);
        assert.equal(updates[0].transferred, 20);
        assert.equal(updates[0].delta, 20);
        stream.on('end', () => {
          assert.equal(updates.length, 2);
          assert.equal(updates[1].percentage, 100);
          done();
        });
        stream.end();
      }
    );
  });

  it('passes the data through unchanged', (done) => {
    const stream = progressStream({}, () => {});
    const received: Buffer[] = [];
    stream.on('data', (data: Buffer) => received.push(data));
    stream.on('end', () => {
      assert.equal(Buffer.concat(received).toString(), 'hello world');
      done();
    });
    stream.write('hello ');
    stream.write('world');
    stream.end();
  });
});
