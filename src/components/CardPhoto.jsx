// The photo on a product card. With a mouse, it fades softly to photo 2 and back.
// A product with one photo just shows that photo, and nothing happens on hover.
import { useState } from 'react';
import Photo from './Photo';

const SIZES = '(min-width: 1024px) 384px, (min-width: 600px) 50vw, 100vw';

// true for a mouse or trackpad. Phones never load the second photo here, they swipe on the product page.
const hasMouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export default function CardPhoto({ product }) {
  // Photo 2 loads early, right with the page. The fade only starts to work once it is really there, so it never blinks.
  const [isSecondReady, setIsSecondReady] = useState(false);
  const [first, second] = product.photos;

  if (!first) {
    return <span className="no-photo">No photo yet</span>;
  }

  return (
    <span className={isSecondReady ? 'card-photos card-photos-fade' : 'card-photos'}>
      <Photo key={first.id} photo={first} alt={product.name} name={product.name} sizes={SIZES} />
      {hasMouse && second && (
        <Photo
          key={second.id}
          photo={second}
          alt=""
          sizes={SIZES}
          className="second-photo"
          fetchPriority="low"
          onLoad={() => setIsSecondReady(true)}
          onError={() => setIsSecondReady(false)}
        />
      )}
    </span>
  );
}
