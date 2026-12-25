// What the order emails say, as plain text and as a simple page in the shop's colors.

import settings from '../settings.js';
import { formatPrice } from '../../shared/money.js';
import { BASE_PATH } from '../../shared/shop-config.js';

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (letter) => '&#' + letter.charCodeAt(0) + ';');
}

// The lines with an amount: items, code, shipping, tax and total.
function amountLines(order) {
  const lines = order.items.map((item) => [item.name + ' × ' + item.quantity, formatPrice(item.priceCents * item.quantity)]);
  if (order.discountCents > 0) {
    lines.push(['Code ' + order.discountCode + ' (you saved)', '−' + formatPrice(order.discountCents)]);
  }
  lines.push(['Shipping', order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)]);
  lines.push(['Tax', formatPrice(order.taxCents)]);
  lines.push(['Total paid', formatPrice(order.totalCents)]);
  return lines;
}

function addressLines(address) {
  return [address.name, address.street + (address.apt ? ', ' + address.apt : ''), address.city + ', ' + address.state + ' ' + address.zip];
}

// Builds both versions from the same parts.
function buildEmail(subject, intro, order, extraLink) {
  const orderLink = settings.siteUrl + BASE_PATH + '/#/orders/' + order.id;
  const amounts = amountLines(order);
  const address = addressLines(order.address);
  const text = [
    ...intro,
    extraLink ? extraLink.label + ': ' + extraLink.address : '',
    amounts.map(([label, amount]) => label + ': ' + amount).join('\n'),
    'Delivery to:\n' + address.join('\n'),
    'See your order: ' + orderLink,
    'ReRest Shop',
  ];

  const link = (href, label) => `<a href="${escapeHtml(href)}" style="color:#0061FF">${escapeHtml(label)}</a>`;
  const rows = amounts.map(
    ([label, amount]) => `<tr><td style="padding:6px 0">${escapeHtml(label)}</td><td align="right">${escapeHtml(amount)}</td></tr>`,
  );
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#EDEAEA;font-family:Poppins,Arial,sans-serif;color:#263069">
<div style="max-width:520px;margin:0 auto;padding:28px;background:#FFFFFF;border-radius:12px">
<h1 style="margin:0 0 16px;font-size:22px;font-weight:500">${escapeHtml(subject)}</h1>
${intro.map((line) => `<p style="color:#4D4D4D">${escapeHtml(line)}</p>`).join('\n')}
${extraLink ? `<p>${link(extraLink.address, extraLink.label)}</p>` : ''}
<table width="100%" style="border-collapse:collapse;border-top:1px solid #EDEAEA;border-bottom:1px solid #EDEAEA">${rows.join('')}</table>
<p style="color:#4D4D4D">Delivery to:<br>${address.map(escapeHtml).join('<br>')}</p>
<p>${link(orderLink, 'See your order')}</p>
<p style="font-size:13px;color:#4D4D4D">ReRest Shop</p>
</div></body></html>`;

  return { subject: subject, text: text.filter((part) => part !== '').join('\n\n'), html: html };
}

export function orderReceivedEmail(order) {
  return buildEmail('We got your order ' + order.number, ['Thank you, ' + order.address.name + '. Your payment is confirmed and we are preparing your order.'], order);
}

export function orderShippedEmail(order) {
  const intro = ['Your order ' + order.number + ' is on its way.'];
  if (order.trackingNumber) {
    intro.push('Tracking number: ' + order.trackingNumber + (order.carrier === 'Other' ? '' : ' (' + order.carrier + ')'));
  }
  const track = order.trackingLink ? { label: 'Track your package', address: order.trackingLink } : null;
  return buildEmail('Your order ' + order.number + ' is on its way', intro, order, track);
}
