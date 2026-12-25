// Checks an uploaded photo and makes the two sizes the shop uses.

import sharp from 'sharp';
import { ShopError } from '../errors.js';
import { SMALL_WIDTH } from '../../shared/photos.js';

const LARGE_WIDTH = 1200;
const MAX_PIXELS = 60_000_000; // a tiny file can unpack to a huge picture and fill the memory

// The browser says "this is a JPG", but anybody can write that. The first bytes of the file show what it really is.
export function isPhoto(bytes) {
  const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp = bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
  return isJpg || isPng || isWebp;
}

// Makes a new WebP picture. That also drops everything hidden in the file, like where it was taken.
async function resize(bytes, width) {
  return sharp(bytes, { limitInputPixels: MAX_PIXELS })
    .rotate() // phones save sideways photos with a note "turn me"
    .resize({ width: width, withoutEnlargement: true })
    .flatten({ background: '#ffffff' }) // see-through parts become white
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
}

// Returns { small, large, width }. width is the width of the large one.
export async function makeSizes(bytes) {
  if (!Buffer.isBuffer(bytes) || !isPhoto(bytes)) {
    throw new ShopError(400, 'Please choose a JPG, PNG or WebP photo.');
  }
  try {
    const small = await resize(bytes, SMALL_WIDTH);
    const large = await resize(bytes, LARGE_WIDTH);
    return { small: small.data, large: large.data, width: large.info.width };
  } catch {
    throw new ShopError(400, 'This photo could not be read. Please try another file.');
  }
}
