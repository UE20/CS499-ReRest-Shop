// Thin navy bar above the header with the shipping offer.
// The amount comes from shared/shop-config.js.
import { FREE_SHIPPING_MIN_CENTS } from '../../shared/shop-config';

export default function ShippingBar() {
  return (
    <aside className="shipping-bar" aria-label="Shipping">
      Free standard shipping on orders ${FREE_SHIPPING_MIN_CENTS / 100}+
    </aside>
  );
}
