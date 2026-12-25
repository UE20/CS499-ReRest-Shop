import { MAX_ID } from '../shared/validate.js';
import { ShopError } from './errors.js';

// Turns the id from a link, like "1042", into a number.
// Anything that cannot be an id gets the same answer as an id that does not exist.
export function readId(text, notFoundMessage) {
  const id = Number(text);
  if (!/^\d+$/.test(text) || id < 1 || id > MAX_ID) {
    throw new ShopError(404, notFoundMessage);
  }
  return id;
}
