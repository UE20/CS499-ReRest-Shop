// The product in the form Google reads: name, photo, price and if it is in stock. Nothing of this shows on the page.
// https://developers.google.com/search/docs/appearance/structured-data/product
import { imageUrl } from '../utils/imageUrl';

export default function ProductData({ product }) {
  const fullAddress = (path) => new URL(path, window.location.origin).href;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || product.summary,
    category: product.category,
    image: product.photos.map((photo) => fullAddress(imageUrl(photo.large))),
    offers: {
      '@type': 'Offer',
      url: fullAddress(import.meta.env.BASE_URL + 'product/' + product.id),
      price: (product.priceCents / 100).toFixed(2),
      priceCurrency: 'USD',
      availability: 'https://schema.org/' + (product.stock > 0 ? 'InStock' : 'OutOfStock'),
    },
  };
  return <script type="application/ld+json">{JSON.stringify(data)}</script>;
}
