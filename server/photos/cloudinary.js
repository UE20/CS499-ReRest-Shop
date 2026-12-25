// Saves photos on Cloudinary. Used as soon as its three keys are in server/.env.
// https://cloudinary.com/documentation/upload_images#uploading_with_a_direct_call_to_the_rest_api

import crypto from 'crypto';
import settings from '../settings.js';

// Cloudinary wants every request signed: the values in alphabetical order, then the secret, as one SHA-1 code.
function signed(values) {
  const { apiKey, apiSecret } = settings.cloudinary;
  const all = { ...values, timestamp: Math.floor(Date.now() / 1000) };
  const text = Object.keys(all)
    .sort()
    .map((name) => name + '=' + all[name])
    .join('&');
  const signature = crypto.createHash('sha1').update(text + apiSecret).digest('hex');

  const form = new FormData();
  Object.entries({ ...all, api_key: apiKey, signature: signature }).forEach(([name, value]) => form.append(name, value));
  return form;
}

async function send(action, form) {
  const address = 'https://api.cloudinary.com/v1_1/' + settings.cloudinary.cloudName + '/image/' + action;
  const response = await fetch(address, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  if (!response.ok) {
    throw new Error('Cloudinary answered ' + response.status + ' to ' + action);
  }
}

// Returns the name that is saved in the database: the cloud name, a slash and Cloudinary's own name for the photo.
export async function save(sizes) {
  const publicId = 'rerest-shop/' + crypto.randomBytes(12).toString('hex');
  const form = signed({ public_id: publicId });
  form.append('file', new Blob([sizes.large], { type: 'image/webp' }), 'photo.webp');
  await send('upload', form);
  return settings.cloudinary.cloudName + '/' + publicId;
}

export async function remove(name) {
  if (!settings.cloudinary) {
    throw new Error('The Cloudinary keys are missing');
  }
  await send('destroy', signed({ public_id: name.slice(name.indexOf('/') + 1) }));
}

// Cloudinary makes the small version by itself and picks the best file type for each browser.
export function urls(name) {
  const slash = name.indexOf('/');
  const link = (width) =>
    'https://res.cloudinary.com/' + name.slice(0, slash) + '/image/upload/c_limit,w_' + width + ',f_auto,q_auto' + name.slice(slash);
  return { small: link(480), large: link(1200) };
}
