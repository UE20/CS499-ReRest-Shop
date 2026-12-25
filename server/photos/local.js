// Saves photos in a folder on this computer (server/uploads, git ignores it). Used while there are no Cloudinary keys.

import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import settings from '../settings.js';

const fileFor = (name, size) => path.join(settings.uploadsFolder, name + '-' + size + '.webp');

// Returns the name that is saved in the database.
export async function save(sizes) {
  const name = crypto.randomBytes(12).toString('hex');
  await fs.mkdir(settings.uploadsFolder, { recursive: true });
  await fs.writeFile(fileFor(name, 'small'), sizes.small);
  await fs.writeFile(fileFor(name, 'large'), sizes.large);
  return name;
}

export async function remove(name) {
  await fs.rm(fileFor(name, 'small'), { force: true });
  await fs.rm(fileFor(name, 'large'), { force: true });
}

// app.js sends the files of this folder under /shop/api/photos.
export function urls(name) {
  return { small: 'api/photos/' + name + '-small.webp', large: 'api/photos/' + name + '-large.webp' };
}
