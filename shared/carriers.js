// The companies that deliver packages, and their public tracking pages.
const carriers = {
  USPS: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=',
  UPS: 'https://www.ups.com/track?tracknum=',
  FedEx: 'https://www.fedex.com/fedextrack/?trknbr=',
  Other: '',
};

export const carrierNames = Object.keys(carriers);

// The link to follow a package, or '' when we do not know the page.
export function trackingLink(carrier, trackingNumber) {
  const page = carriers[carrier];
  return page && trackingNumber ? page + encodeURIComponent(trackingNumber) : '';
}
