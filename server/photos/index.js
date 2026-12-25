// Product photos. The rest of the server only uses this file and never cares where the photos are.
// Each photo remembers its own place, so old photos keep working after switching to Cloudinary.

import settings from '../settings.js';
import { ShopError } from '../errors.js';
import * as local from './local.js';
import * as cloudinary from './cloudinary.js';
import { makeSizes } from './resize.js';

const places = {
  local: local,
  cloudinary: cloudinary,
  // A photo that belongs to the site itself, like images/products/travel-pouch.jpg. It has one size.
  link: { urls: (file) => ({ small: file, large: file }), remove: async () => {} },
};

// Checks and saves an uploaded photo. Returns the values for the product_photos table.
export async function savePhoto(bytes) {
  const sizes = await makeSizes(bytes);
  const storage = settings.cloudinary ? 'cloudinary' : 'local';
  try {
    return { storage: storage, file: await places[storage].save(sizes), width: sizes.width };
  } catch (error) {
    console.error('Could not save a photo (' + storage + '): ' + error.message);
    throw new ShopError(502, 'The photo could not be saved. Please try again.');
  }
}

// The photo is already gone from the shop, so a problem here is only written to the terminal.
export async function removePhotoFile(photo) {
  try {
    await places[photo.storage].remove(photo.file);
  } catch (error) {
    console.error('Could not delete the file of photo ' + photo.id + ': ' + error.message);
  }
}

// One photo in the shape React uses.
export function photoFromRow(row) {
  return { id: row.id, width: row.width, ...places[row.storage].urls(row.file) };
}
