// An error with a message that is safe to show to the customer, and its HTTP status.
// Example: throw new ShopError(404, 'Order not found.')
export class ShopError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
