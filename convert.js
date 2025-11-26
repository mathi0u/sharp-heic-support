#!/usr/bin/env node

import { dirname, resolve } from 'node:path';
import { mkdir, stat } from 'node:fs/promises';
import sharp from 'sharp';

const args = process.argv.slice(2);

const isMetadataOnly = args[0] === 'metadata' || args[0] === '--metadata';
const inputArg = isMetadataOnly ? args[1] : args[0];
const outputArg = isMetadataOnly ? undefined : args[1];

const usage = () => {
  console.error('Usage:');
  console.error('  node convert.js <input.heic> <output.(jpg|png|webp)>');
  console.error('  node convert.js metadata <input.heic>');
  process.exit(1);
};

if (!inputArg) {
  usage();
}

const resolvePath = (value) => resolve(process.cwd(), value);

const ensureInputExists = async (inputPath) => {
  try {
    await stat(inputPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error(`Input file not found: ${inputPath}`);
      process.exit(1);
    }

    throw error;
  }
};

const logMetadata = (metadata) => {
  const printable = {
    format: metadata.format,
    width: metadata.width,
    height: metadata.height,
    space: metadata.space,
    depth: metadata.depth,
    hasAlpha: metadata.hasAlpha,
    orientation: metadata.orientation,
    chromaSubsampling: metadata.chromaSubsampling,
    pages: metadata.pages,
  };

  console.log('Metadata:');
  console.log(JSON.stringify(printable, null, 2));
};

const detectTargetFormat = (outputPath) => {
  const extension = outputPath.split('.').pop()?.toLowerCase();

  if (extension === 'jpg' || extension === 'jpeg') {
    return 'jpeg';
  }

  if (extension === 'png') {
    return 'png';
  }

  if (extension === 'webp') {
    return 'webp';
  }

  return null;
};

const convertImage = async (inputPath, outputPath) => {
  const format = detectTargetFormat(outputPath);

  if (!format) {
    console.error('Output file must use jpg, jpeg, png, or webp extension.');
    process.exit(1);
  }

  await mkdir(dirname(outputPath), { recursive: true });

  const pipeline = sharp(inputPath);

  if (format === 'jpeg') {
    await pipeline.jpeg({ mozjpeg: true }).toFile(outputPath);
    return;
  }

  if (format === 'png') {
    await pipeline.png({ compressionLevel: 9 }).toFile(outputPath);
    return;
  }

  await pipeline.webp({ quality: 90 }).toFile(outputPath);
};

const formatDuration = (durationMs) => {
  const seconds = Math.floor(durationMs / 1000);
  const ms = durationMs % 1000;
  return seconds > 0 ? `${seconds}s ${ms}ms` : `${ms}ms`;
};

const run = async () => {
  const startTime = process.hrtime.bigint();
  const inputPath = resolvePath(inputArg);
  await ensureInputExists(inputPath);

  const metadata = await sharp(inputPath).metadata();
  logMetadata(metadata);

  if (isMetadataOnly) {
    return;
  }

  if (!outputArg) {
    usage();
  }

  const outputPath = resolvePath(outputArg);
  await convertImage(inputPath, outputPath);
  console.log(`Saved converted image to ${outputPath}`);

  const durationMs = Number((process.hrtime.bigint() - startTime) / 1000000n);
  console.log(`Elapsed time: ${formatDuration(durationMs)}`);
};

run().catch((error) => {
  console.error('Conversion failed:', error);
  process.exitCode = 1;
});

