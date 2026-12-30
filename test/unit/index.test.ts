import assert from 'assert';
import cr from 'cr';
import { safeRm } from 'fs-remove-compat';
import mkdirp from 'mkdirp-classic';
import path from 'path';
import Pinkie from 'pinkie-promise';
import fastExtract from '../../src/index.ts';
import { CONTENTS, TARGET, TMP_DIR } from '../lib/constants.ts';
import { DATA_DIR, getFixture } from '../lib/fixtures.ts';
import getStats, { type Stats } from '../lib/get-stats.ts';

function verifyArchive(root: string, fixtureName: string, callback: (err?: Error | null) => void): void {
  const { expected } = getFixture(fixtureName);
  getStats(
    root,
    (err, statsOpt) => {
      if (err) return callback(err);
      const stats = statsOpt as Stats;
      assert.equal(stats.dirs, expected.dirs, `expected ${expected.dirs} dirs, got ${stats.dirs}`);
      assert.equal(stats.files, expected.files, `expected ${expected.files} files, got ${stats.files}`);
      assert.equal(stats.links, expected.links, `expected ${expected.links} links, got ${stats.links}`);
      callback();
    },
    (_fullPath, content) => {
      assert.equal(cr(content.toString()), CONTENTS, 'file content mismatch');
    }
  );
}

describe('fastExtract overloads', () => {
  (() => {
    if (typeof global === 'undefined') return;
    const globalPromise = global.Promise;
    before(() => {
      global.Promise = Pinkie;
    });
    after(() => {
      global.Promise = globalPromise;
    });
  })();

  beforeEach((done) => {
    safeRm(TMP_DIR, () => {
      mkdirp(TMP_DIR, done);
    });
  });

  after((done) => {
    safeRm(TMP_DIR, done);
  });

  describe('callback overloads', () => {
    it('fastExtract(src, dest, cb)', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture.tar'), TARGET, (err) => {
        if (err) return done(err);
        verifyArchive(path.join(TARGET, 'data'), 'fixture.tar', done);
      });
    });

    it('fastExtract(src, { dest, type }, cb)', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture-tar'), { dest: TARGET, type: 'tar' }, (err) => {
        if (err) return done(err);
        verifyArchive(path.join(TARGET, 'data'), 'fixture.tar', done);
      });
    });

    it('fastExtract(src, dest, type, cb)', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture-tar'), TARGET, 'tar', (err) => {
        if (err) return done(err);
        verifyArchive(path.join(TARGET, 'data'), 'fixture.tar', done);
      });
    });

    it('fastExtract(src, dest, {}, cb)', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture.tar'), TARGET, {}, (err) => {
        if (err) return done(err);
        verifyArchive(path.join(TARGET, 'data'), 'fixture.tar', done);
      });
    });

    it('fastExtract(src, dest, options, cb)', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture-tar'), TARGET, { type: 'tar', strip: 1 }, (err) => {
        if (err) return done(err);
        verifyArchive(TARGET, 'fixture.tar', done);
      });
    });
  });

  describe('promise overloads', () => {
    it('fastExtract(src, dest)', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture.tar'), TARGET).then(() => {
        verifyArchive(path.join(TARGET, 'data'), 'fixture.tar', done);
      }, done);
    });

    it('fastExtract(src, dest, type)', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture-tar'), TARGET, 'tar').then(() => {
        verifyArchive(path.join(TARGET, 'data'), 'fixture.tar', done);
      }, done);
    });

    it('fastExtract(src, { dest, type, strip })', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture-tar'), { dest: TARGET, type: 'tar', strip: 1 }).then(() => {
        verifyArchive(TARGET, 'fixture.tar', done);
      }, done);
    });

    it('fastExtract(src, dest, options)', (done) => {
      fastExtract(path.join(DATA_DIR, 'fixture-tar'), TARGET, { type: 'tar', strip: 1 }).then(() => {
        verifyArchive(TARGET, 'fixture.tar', done);
      }, done);
    });
  });
});
