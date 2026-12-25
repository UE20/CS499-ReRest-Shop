// All photos of one product. Phone: swipe. Everywhere: the small photos under it are buttons.
import { useRef, useState } from 'react';
import Photo from './Photo';

export default function PhotoGallery({ product }) {
  const rowRef = useRef(null);
  // The number of the photo on the screen, starting at 0.
  const [current, setCurrent] = useState(0);
  const photos = product.photos;

  if (photos.length === 0) {
    return (
      <div className="product-detail-photo">
        <span className="no-photo">No photo yet</span>
      </div>
    );
  }

  // The photos are next to each other in a row that scrolls, one photo wide each.
  function handleScroll() {
    const row = rowRef.current;
    setCurrent(Math.round(row.scrollLeft / row.clientWidth));
  }

  function showPhoto(index) {
    const row = rowRef.current;
    row.scrollTo({ left: index * row.clientWidth }); // the CSS makes it smooth, or not with "reduce motion"
  }

  return (
    <div className="gallery">
      <div className="product-detail-photo">
        <div className="gallery-row" ref={rowRef} onScroll={handleScroll}>
          {photos.map((photo, index) => (
            <Photo
              key={photo.id}
              photo={photo}
              alt={index === 0 ? product.name : product.name + ', photo ' + (index + 1)}
              name={product.name}
              sizes="(min-width: 900px) 640px, 100vw"
              loading={index === 0 ? 'eager' : 'lazy'}
            />
          ))}
        </div>
        {photos.length > 1 && (
          <span className="gallery-count" aria-hidden="true">
            {current + 1} / {photos.length}
          </span>
        )}
      </div>

      {photos.length > 1 && (
        <div className="gallery-buttons">
          {photos.map((photo, index) => (
            <button
              key={photo.id}
              className={index === current ? 'gallery-button gallery-button-active' : 'gallery-button'}
              onClick={() => showPhoto(index)}
              aria-label={'Show photo ' + (index + 1) + ' of ' + photos.length}
              aria-current={index === current}
            >
              <Photo photo={{ ...photo, width: 0 }} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
