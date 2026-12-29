'use strict';

const fs = require('node:fs');
const path = require('node:path');

const LF = 0x0a;
const DEFAULT_INPUT_DIR = '/input';
const DEFAULT_OUTPUT_DIR = '/output';
const INITIAL_OFFSET_CAPACITY = 1024;
const MAX_INITIAL_OFFSET_CAPACITY = 1 << 16;

/**
 * Doubles the capacity of a Uint32Array while preserving existing entries.
 *
 * @param {Uint32Array} source - Existing offset buffer.
 * @returns {Uint32Array} Resized buffer with twice the capacity.
 */
function growUint32Array(source) {
  const resized = new Uint32Array(source.length * 2);
  resized.set(source);
  return resized;
}

/**
 * Performs a single-pass scan over raw bytes to record the starting offset of
 * every line delimited strictly by LF (0x0A).
 *
 * For each LF found at byte offset `nl`, `starts[k + 1]` is set to `nl + 1`.
 * Thus for every `i` in `[0, lfCount)`, the line spans `[starts[i], starts[i + 1] - 1)`.
 * When `hasTrailingLf` is false, an extra final line spans `[starts[lfCount], input.length)`.
 * Supports inputs up to 4 GiB (Uint32 offset range).
 *
 * @param {Buffer} input - Raw input bytes (must be non-empty).
 * @returns {{ starts: Uint32Array, lfCount: number, hasTrailingLf: boolean }}
 */
function indexLineStarts(input) {
  const len = input.length;
  if (len > 0xffffffff) {
    throw new RangeError(`Input exceeds Uint32 offset range (${len} bytes)`);
  }

  const estimate = (len >>> 5) + 2;
  const initialCapacity = Math.min(
    MAX_INITIAL_OFFSET_CAPACITY,
    Math.max(INITIAL_OFFSET_CAPACITY, estimate),
  );

  let starts = new Uint32Array(initialCapacity);
  starts[0] = 0;

  let lfCount = 0;
  let pos = 0;

  while (pos < len) {
    const nl = input.indexOf(LF, pos);
    if (nl === -1) {
      break;
    }
    pos = nl + 1;
    lfCount += 1;
    if (lfCount === starts.length) {
      starts = growUint32Array(starts);
    }
    starts[lfCount] = pos;
  }

  return {
    starts,
    lfCount,
    hasTrailingLf: input[len - 1] === LF,
  };
}

/**
 * Allocates a single output Buffer and copies every indexed line segment in
 * reverse order, terminating each output line with a single LF byte.
 *
 * @param {Buffer} input - Raw input bytes.
 * @param {{ starts: Uint32Array, lfCount: number, hasTrailingLf: boolean }} index - Line start index.
 * @returns {Buffer} Reversed output bytes.
 */
function buildReversedBuffer(input, index) {
  const len = input.length;
  const { starts, lfCount, hasTrailingLf } = index;
  const outputLen = hasTrailingLf ? len : len + 1;
  const out = Buffer.allocUnsafe(outputLen);
  let writePos = 0;

  if (!hasTrailingLf) {
    const tailStart = starts[lfCount];
    if (len > tailStart) {
      input.copy(out, writePos, tailStart, len);
      writePos += len - tailStart;
    }
    out[writePos++] = LF;
  }

  for (let i = lfCount - 1; i >= 0; i--) {
    const start = starts[i];
    const end = starts[i + 1] - 1;
    if (end > start) {
      input.copy(out, writePos, start, end);
      writePos += end - start;
    }
    out[writePos++] = LF;
  }

  return out;
}

/**
 * Reverses the LF-delimited lines of a raw byte Buffer while preserving every
 * other byte (including CR, UTF-8 BOM, vertical tab, and non-UTF-8 sequences).
 *
 * @param {Buffer} input - Raw input bytes.
 * @returns {Buffer} Raw output bytes with lines reversed and LF-terminated.
 */
function reverseLines(input) {
  if (input.length === 0) {
    return Buffer.allocUnsafe(0);
  }
  const index = indexLineStarts(input);
  return buildReversedBuffer(input, index);
}

/**
 * Reads an entire file into a raw Buffer without decoding.
 *
 * @param {string} filePath - Path to the input file.
 * @returns {Buffer} File contents as raw bytes.
 */
function readInputBuffer(filePath) {
  return fs.readFileSync(filePath);
}

/**
 * Writes raw bytes to stdout when non-empty.
 *
 * @param {Buffer} output - Raw output bytes.
 */
function writeStdout(output) {
  if (output.length > 0) {
    process.stdout.write(output);
  }
}

/**
 * Locates the sole `.in` file inside the grader input directory and returns
 * its full input and corresponding output paths.
 *
 * @param {string} inputDir - Directory containing the `.in` file.
 * @param {string} outputDir - Directory where the `.out` file should be written.
 * @returns {{ inputPath: string, outputPath: string }}
 */
function resolveGraderPaths(inputDir, outputDir) {
  const candidates = fs.readdirSync(inputDir).filter((entry) => {
    if (!entry.endsWith('.in')) {
      return false;
    }
    return fs.statSync(path.join(inputDir, entry)).isFile();
  });

  if (candidates.length !== 1) {
    throw new Error(`Expected exactly one .in file in ${inputDir}, found ${candidates.length}`);
  }

  const fileName = candidates[0];
  const id = fileName.slice(0, -3);
  return {
    inputPath: path.join(inputDir, fileName),
    outputPath: path.join(outputDir, `${id}.out`),
  };
}

/**
 * Ensures the output directory exists and writes the reversed bytes to disk.
 *
 * @param {string} outputDir - Target output directory.
 * @param {string} outputPath - Target `.out` file path.
 * @param {Buffer} output - Raw output bytes (may be empty).
 */
function writeGraderOutput(outputDir, outputPath, output) {
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, output);
}

/**
 * Program entrypoint supporting both CLI file-argument mode (raw stdout) and
 * no-argument grader mode (`/input/<id>.in` -> `/output/<id>.out`).
 *
 * @param {string[]} argv - Process argv array.
 */
function main(argv) {
  if (argv.length >= 3) {
    const input = readInputBuffer(argv[2]);
    writeStdout(reverseLines(input));
    return;
  }

  const { inputPath, outputPath } = resolveGraderPaths(DEFAULT_INPUT_DIR, DEFAULT_OUTPUT_DIR);
  const input = readInputBuffer(inputPath);
  writeGraderOutput(DEFAULT_OUTPUT_DIR, outputPath, reverseLines(input));
}

main(process.argv);
