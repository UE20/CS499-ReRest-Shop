// Admin: the photos of one product. Each change is saved right away.
import { useRef, useState } from 'react';
import Modal from '../../components/Modal';
import Photo from '../../components/Photo';
import { uploadPhoto, savePhotoOrder, deletePhoto } from '../../api';
import { MAX_PHOTO_MB, MAX_PHOTOS, PHOTO_TYPES } from '../../../shared/photos';

// What a photo is used for, by its place in the list.
function photoRole(index) {
  if (index === 0) {
    return 'Main photo';
  }
  return index === 1 ? 'Shows on hover' : 'Product page';
}

// onChange gets the product with its new photos.
export default function PhotoEditor({ product, onChange }) {
  const fileInput = useRef(null);
  const [busyText, setBusyText] = useState(''); // "Uploading 1 of 3..."
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [photoToRemove, setPhotoToRemove] = useState(null);

  const photos = product.photos;
  const isBusy = busyText !== '';

  // Runs one change on the server and shows what happened.
  async function save(text, doneText, change) {
    setBusyText(text);
    setMessage('');
    setError('');
    try {
      onChange(await change());
      setMessage(doneText);
    } catch (err) {
      setError(err.message);
    }
    setBusyText('');
  }

  // One file after the other, so the order stays the way they were picked.
  async function handleFiles(event) {
    const files = Array.from(event.target.files);
    event.target.value = ''; // so the same file can be picked again
    for (const [index, file] of files.entries()) {
      if (!PHOTO_TYPES.includes(file.type)) {
        setError(file.name + ': please choose a JPG, PNG or WebP photo.');
        return;
      }
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        setError(file.name + ': a photo can be at most ' + MAX_PHOTO_MB + ' MB.');
        return;
      }
      await save('Uploading ' + (index + 1) + ' of ' + files.length + '...', 'Photo added.', () => uploadPhoto(product.id, file));
    }
  }

  function move(index, step) {
    const ids = photos.map((photo) => photo.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    save('Saving...', 'New order saved.', () => savePhotoOrder(product.id, ids));
  }

  function handleRemove() {
    const photoId = photoToRemove.id;
    setPhotoToRemove(null);
    save('Removing...', 'Photo removed.', () => deletePhoto(product.id, photoId));
  }

  return (
    <section aria-labelledby="photos-title">
      <h2 className="small-heading photos-title" id="photos-title">
        Photos
      </h2>
      <p className="field-help">
        JPG, PNG or WebP, up to {MAX_PHOTO_MB} MB each. Photo 1 is the main one. Photo 2 shows when the mouse is over the card.
      </p>

      {photos.length === 0 && <p className="muted empty-note">No photos yet.</p>}
      <ol className="photo-list">
        {photos.map((photo, index) => (
          <li key={photo.id} className="photo-item">
            <Photo photo={{ ...photo, width: 0 }} alt={'Photo ' + (index + 1)} name="Photo not found" />
            <div>
              <p className="small">
                <strong>{index + 1}</strong> · {photoRole(index)}
              </p>
              <div className="photo-actions">
                <button
                  className="stepper-button"
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={isBusy || index === 0}
                  aria-label={'Move photo ' + (index + 1) + ' up'}
                >
                  ↑
                </button>
                <button
                  className="stepper-button"
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={isBusy || index === photos.length - 1}
                  aria-label={'Move photo ' + (index + 1) + ' down'}
                >
                  ↓
                </button>
                <button
                  className="link-button link-danger"
                  type="button"
                  onClick={() => setPhotoToRemove(photo)}
                  disabled={isBusy}
                  aria-label={'Remove photo ' + (index + 1)}
                >
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <label className="visually-hidden" htmlFor="photo-files">
        Choose photos
      </label>
      <input
        id="photo-files"
        ref={fileInput}
        className="visually-hidden"
        type="file"
        accept={PHOTO_TYPES.join(',')}
        multiple
        tabIndex={-1}
        onChange={handleFiles}
      />
      <button
        className="btn btn-secondary"
        type="button"
        onClick={() => fileInput.current.click()}
        disabled={isBusy || photos.length >= MAX_PHOTOS}
      >
        {isBusy ? busyText : 'Add photos'}
      </button>
      {photos.length >= MAX_PHOTOS && <p className="field-help">This product has the most photos possible ({MAX_PHOTOS}).</p>}

      <div role="status">{message && !error && <p className="saved-message">{message}</p>}</div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {photoToRemove && (
        <Modal title="Remove this photo?" onClose={() => setPhotoToRemove(null)}>
          <p className="muted">The file is deleted. You can upload it again later.</p>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={() => setPhotoToRemove(null)}>
              Keep photo
            </button>
            <button className="btn btn-danger" onClick={handleRemove}>
              Remove photo
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
