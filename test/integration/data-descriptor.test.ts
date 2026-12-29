import assert from 'assert';
import crypto from 'crypto';
import extract from 'fast-extract';
import fs from 'fs';
import { safeRm } from 'fs-remove-compat';
import mkdirp from 'mkdirp-classic';
import path from 'path';
import { TARGET, TMP_DIR } from '../lib/constants.ts';
import { DATA_DIR } from '../lib/fixtures.ts';

// nested-zip-data-descriptor.zip is copied from zip-iterator's test/data (zip-iterator#72, fast-extract#83):
// a deflate entry written with a data descriptor whose data contains a literal PK signature (an inner zip),
// followed by a second entry. zip-iterator <3.3.5 truncated the first entry at the inner signature.
describe('zip data descriptor with embedded PK signature', () => {
  beforeEach((callback) => {
    safeRm(TMP_DIR, () => {
      mkdirp(TMP_DIR, callback);
    });
  });

  it('extracts the nested zip and the entry after it intact', (done) => {
    extract(path.join(DATA_DIR, 'nested-zip-data-descriptor.zip'), TARGET, {}, (err) => {
      if (err) return done(err);
      const inner = fs.readFileSync(path.join(TARGET, 'inner', 'svd_data.zip'));
      assert.equal(inner.length, 20114);
      assert.equal(crypto.createHash('sha256').update(inner).digest('hex'), 'de95b49097c41770088ac4baf18ff39047fa60e75812eca3dc4a287731b211a7');
      assert.equal(
        fs
          .readFileSync(path.join(TARGET, 'after.txt'))
          .toString()
          .replace(/\r?\n$/, ''),
        'after entry'
      );
      done();
    });
  });
});
