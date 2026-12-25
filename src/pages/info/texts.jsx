// The texts of the info pages. They only say what the shop really does today.
//
// For the owner:
// 1. replace each <ToDecide> with your own rule
// 2. read the page, and get help with the legal ones (Returns, Terms, Privacy)
// 3. change isDraft to false. Then the DRAFT note is gone.

import { Link } from 'react-router-dom';
import { formatPrice } from '../../../shared/money';
import { CONTACT_EMAIL, FREE_SHIPPING_MIN_CENTS, SHIPPING_CENTS } from '../../../shared/shop-config';

// Something only the owner can decide. It is easy to see, so it is not forgotten.
function ToDecide({ children }) {
  return <mark className="to-decide">To decide: {children}</mark>;
}

const contact = CONTACT_EMAIL ? <a href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a> : <ToDecide>the contact email</ToDecide>;

export const infoPages = [
  {
    path: '/about',
    name: 'About',
    title: 'About the shop',
    intro: 'Small essentials for days away from home.',
    isDraft: true,
    sections: [
      {
        title: 'Part of ReRest',
        text: (
          <p>
            ReRest helps you find a restroom when you are out. ReRest Shop sells the small things that help once you are there:
            hygiene kits, wipes, seat covers and other travel essentials.
          </p>
        ),
      },
      {
        title: 'One account',
        text: <p>The shop uses your ReRest account. You do not need a second one.</p>,
      },
    ],
  },
  {
    path: '/contact',
    name: 'Contact',
    title: 'Contact',
    intro: 'Questions about an order or a product?',
    isDraft: true,
    sections: [
      { title: 'Email', text: <p>Write to {contact}.</p> },
      {
        title: 'About an order',
        text: (
          <p>
            Please add your order number, like RR-1042. You find it in <Link to="/orders">My orders</Link>.
          </p>
        ),
      },
    ],
  },
  {
    path: '/faq',
    name: 'FAQ',
    title: 'Questions and answers',
    isDraft: true,
    sections: [
      {
        title: 'Do I need an account?',
        text: <p>You can look around and fill your bag without one. To pay, you sign in with your ReRest account.</p>,
      },
      {
        title: 'How do I pay?',
        text: <p>By card, on the secure page of Stripe, our payment company. ReRest Shop never sees or saves your card number.</p>,
      },
      {
        title: 'What does shipping cost?',
        text: (
          <p>
            You see it before you pay. The details are on the <Link to="/shipping">Shipping</Link> page.
          </p>
        ),
      },
      {
        title: 'Where is my order?',
        text: (
          <p>
            <Link to="/orders">My orders</Link> shows if it is being prepared, packed, shipped or delivered. If your package has a
            tracking number, you find it there too.
          </p>
        ),
      },
      {
        title: 'I left the payment page. What now?',
        text: <p>Nothing was charged. Your items are still in your bag, and you can try again.</p>,
      },
      {
        title: 'Can I send something back?',
        text: (
          <p>
            Please see the <Link to="/returns">Returns</Link> page.
          </p>
        ),
      },
    ],
  },
  {
    path: '/shipping',
    name: 'Shipping',
    title: 'Shipping',
    isDraft: true,
    sections: [
      {
        title: 'Price',
        text: (
          <p>
            Standard shipping is {formatPrice(SHIPPING_CENTS)}. It is free when the products in your order cost{' '}
            {formatPrice(FREE_SHIPPING_MIN_CENTS)} or more, after any discount.
          </p>
        ),
      },
      { title: 'Where we ship', text: <p>To addresses in the United States.</p> },
      {
        title: 'How long it takes',
        text: (
          <p>
            <ToDecide>how fast orders are packed, and how long delivery takes</ToDecide>
          </p>
        ),
      },
      {
        title: 'Following your package',
        text: (
          <p>
            You see each step in <Link to="/orders">My orders</Link>, and the tracking number if there is one.
          </p>
        ),
      },
      {
        title: 'Lost or damaged packages',
        text: (
          <p>
            <ToDecide>what happens then</ToDecide>
          </p>
        ),
      },
    ],
  },
  {
    path: '/returns',
    name: 'Returns',
    title: 'Returns',
    isDraft: true,
    sections: [
      {
        title: 'How long you have',
        text: (
          <p>
            <ToDecide>how many days, counted from which day</ToDecide>
          </p>
        ),
      },
      {
        title: 'Opened hygiene products',
        text: (
          <p>
            <ToDecide>if opened products can come back</ToDecide>
          </p>
        ),
      },
      {
        title: 'How to send something back',
        text: (
          <p>
            <ToDecide>the address, and who pays for it</ToDecide> Please write to us first: {contact}.
          </p>
        ),
      },
      {
        title: 'Your money',
        text: (
          <p>
            Refunds go back to the card you paid with. My orders then shows the order as refunded. <ToDecide>how long this takes</ToDecide>
          </p>
        ),
      },
    ],
  },
  {
    path: '/terms',
    name: 'Terms',
    title: 'Terms',
    isDraft: true,
    sections: [
      {
        title: 'Who we are',
        text: (
          <p>
            <ToDecide>the business name and address</ToDecide>
          </p>
        ),
      },
      {
        title: 'Your order',
        text: (
          <p>
            All prices are in US dollars. You see the products, any discount, shipping, tax and the total before you pay. Your order is
            confirmed when your payment is confirmed.
          </p>
        ),
      },
      {
        title: 'Payment',
        text: <p>Payments are handled by Stripe. If you do not finish the payment, nothing is charged and the order is closed.</p>,
      },
      {
        title: 'Shipping and returns',
        text: (
          <p>
            See <Link to="/shipping">Shipping</Link> and <Link to="/returns">Returns</Link>.
          </p>
        ),
      },
      {
        title: 'Your account',
        text: <p>Please keep your password to yourself, and tell us if you think someone else is using your account.</p>,
      },
      {
        title: 'The law',
        text: (
          <p>
            <ToDecide>which state’s law applies, and anything a lawyer wants to add</ToDecide>
          </p>
        ),
      },
    ],
  },
  {
    path: '/privacy',
    name: 'Privacy',
    title: 'Privacy',
    isDraft: true,
    sections: [
      {
        title: 'What we save',
        text: (
          <ul>
            <li>Your account: name, email and a scrambled version of your password</li>
            <li>Your orders: what you bought, the delivery address, the status and the payment reference</li>
          </ul>
        ),
      },
      { title: 'What we never see', text: <p>Your card number. You type it on Stripe’s page, not in our shop.</p> },
      {
        title: 'Who gets it',
        text: (
          <ul>
            <li>Stripe, our payment company, gets your email and what is in your order</li>
            <li>The company that sends our emails gets your email address and your order details</li>
            <li>The company that delivers your package gets your name and address</li>
          </ul>
        ),
      },
      {
        title: 'Cookies',
        text: <p>One cookie keeps you signed in. Your bag is saved in your own browser. We use no ads and no tracking.</p>,
      },
      {
        title: 'How long we keep it, and how to delete it',
        text: (
          <p>
            <ToDecide>how long orders and accounts are kept</ToDecide> For questions or to delete your account, write to {contact}.
          </p>
        ),
      },
    ],
  },
];
