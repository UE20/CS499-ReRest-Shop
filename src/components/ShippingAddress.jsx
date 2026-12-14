// Shows a saved delivery address on 4 lines:
//   Abdo Ey
//   1800 Lincoln Ave, Apt 2
//   Evansville, IN 47722
//   United States
// address is { name, street, apt, city, state, zip, country }. apt can be empty.
export default function ShippingAddress({ address }) {
  return (
    <p className="muted address">
      {address.name}
      <br />
      {address.street}
      {address.apt && ', ' + address.apt}
      <br />
      {address.city}, {address.state} {address.zip}
      <br />
      {address.country}
    </p>
  );
}
