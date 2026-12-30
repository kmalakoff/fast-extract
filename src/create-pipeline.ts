import SevenZipIterator from '7z-iterator';
import type { Transform } from 'stream';
import TarIterator from 'tar-iterator';
import unbzip2Stream from 'unbzip2-stream';
import { createXZDecoder } from 'xz-compat';
import ZipIterator from 'zip-iterator';
import zlib from 'zlib';

import extname from './extname.ts';
import statsBasename from './source-stats/basename.ts';
import createFilePipeline from './streams/pipelines/file.ts';
import DestinationExists from './streams/transforms/destination-exists.ts';
import DestinationRemove from './streams/transforms/destination-remove.ts';
import EntryProgressTransform from './streams/transforms/entry-progress.ts';
import createIteratorTransform from './streams/transforms/iterator-transform.ts';
import createWriteEntriesStream from './streams/write/entries.ts';

import type { OptionsInternal, Pipeline, Source } from './types.ts';

const TRANSFORMS = {
  bz2: unbzip2Stream,
  tgz: zlib.createUnzip.bind(zlib),
  gz: zlib.createUnzip.bind(zlib),
  xz: createXZDecoder,
};

// Create transform classes for each iterator type
const ZipTransform = createIteratorTransform(ZipIterator);
const TarTransform = createIteratorTransform(TarIterator);
const SevenZTransform = createIteratorTransform(SevenZipIterator);

function createArchivePipeline(dest: string, streams: Pipeline, options: OptionsInternal, TransformClass: new (options?: OptionsInternal) => Transform): Pipeline {
  streams = streams.slice();
  streams.push(new TransformClass(options));
  if (options.progress) streams.push(new EntryProgressTransform(options));
  streams.push(createWriteEntriesStream(dest, options));
  return streams;
}

const WRITERS = {
  zip: (dest: string, streams: Pipeline, options: OptionsInternal) => createArchivePipeline(dest, streams, options, ZipTransform),
  tar: (dest: string, streams: Pipeline, options: OptionsInternal) => createArchivePipeline(dest, streams, options, TarTransform),
  tgz: (dest: string, streams: Pipeline, options: OptionsInternal) => createArchivePipeline(dest, streams, options, TarTransform),
  '7z': (dest: string, streams: Pipeline, options: OptionsInternal) => createArchivePipeline(dest, streams, options, SevenZTransform),
};

export default function createPipeline(dest: string, options: OptionsInternal): Pipeline {
  const type = options.type === undefined ? extname(statsBasename(options.source as Source, options) || '') : options.type;

  const parts = type.split('.');
  const streams: Pipeline = [options.force ? new DestinationRemove(dest) : new DestinationExists(dest)];
  const transforms = TRANSFORMS as Record<string, () => Transform>;
  const writers = WRITERS as Record<string, (dest: string, streams: Pipeline, options: OptionsInternal) => Pipeline>;
  for (let index = parts.length - 1; index >= 0; index--) {
    // append transform
    const transform = transforms[parts[index]];
    if (transform) streams.push(transform());

    // finish with a write stream
    const writer = writers[parts[index]];
    if (writer) return writer(dest, streams, options);
  }

  // default is to write the result to a file
  return createFilePipeline(dest, streams, options);
}
