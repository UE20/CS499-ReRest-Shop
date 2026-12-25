// Stripe sends the customer here after "Back" or "Cancel" (/checkout-canceled/1042).
// We tell the server, so the items it was holding go back to the shop.
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { cancelCheckout } from '../api';

export default function CheckoutCanceledPage({ user, userLoading, onCanceled, onNavigate }) {
  const { id } = useParams();
  const [isLoading, setIsLoading] = useState(true);

  const userId = user ? user.id : null;

  useEffect(() => {
    if (userId === null) {
      return;
    }
    cancelCheckout(id)
      .then((data) => {
        if (data.canceled) {
          onCanceled();
        } else {
          onNavigate('/order-done/' + id); // it was already paid
        }
      })
      // If this fails, the items go back by themselves when the time to pay runs out.
      .catch(() => {})
      .finally(() => setIsLoading(false));
    // The two functions are new on every render of App, so they are left out on purpose.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [id, userId]);

  if (userLoading || (user && isLoading)) {
    return <p className="container section muted">Loading...</p>;
  }

  return (
    <section className="container section">
      <h1 className="page-title">Checkout canceled</h1>
      <p className="page-subtitle">Nothing was charged. Your items are still in your bag.</p>
      <button className="btn btn-primary" onClick={() => onNavigate('/bag')}>
        View bag
      </button>
    </section>
  );
}
