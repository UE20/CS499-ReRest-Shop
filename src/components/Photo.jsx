// One product photo. The browser picks the small or the large version by itself.
import { useState } from 'react';
import { imageUrl } from '../utils/imageUrl';
import { SMALL_WIDTH } from '../../shared/photos';

// sizes tells the browser how wide the photo is on the page, like "(min-width: 600px) 50vw, 100vw".
// name shows instead of the photo if the file cannot be loaded.
export default function Photo({ photo, alt, sizes, name, ...imageProps }) {
  const [isBroken, setIsBroken] = useState(false);

  if (isBroken && name) {
    return <span className="no-photo">{name}</span>;
  }

  const hasLargeVersion = photo.width > SMALL_WIDTH;
  return (
    <img
      src={imageUrl(hasLargeVersion ? photo.large : photo.small)}
      srcSet={
        hasLargeVersion ? imageUrl(photo.small) + ' ' + SMALL_WIDTH + 'w, ' + imageUrl(photo.large) + ' ' + photo.width + 'w' : undefined
      }
      sizes={hasLargeVersion ? sizes : undefined}
      alt={alt}
      onError={() => setIsBroken(true)}
      {...imageProps}
    />
  );
}
