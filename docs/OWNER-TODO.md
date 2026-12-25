# What only you can do

Nobody can decide or do these for you. Tick them off as you go: `[ ]` = to do, `[x]` = done.

## Before the shop can open

- [ ] **Confirm the domain.** Check that you own rerests.com (or pick another one). The shop never has the address written in the code. It comes from one setting, `SITE_URL` in `server/.env`, so changing your mind costs one line.
- [ ] **Take real product photos.** Today's photos are AI pictures. Customers must see the real product, with what is really inside each kit. One clear photo per product is enough to start.
- [ ] **Decide sales tax.** The shop charges $0 tax until you decide, and it refuses live payments until then. Find out:
  - in which states you must collect it (Indiana first, because you are there)
  - if you must register before you collect it
  - if shipping is taxed too

  Ask Indiana's Department of Revenue or an accountant. I did not guess any rates.
- [ ] **Decide shipping prices.** Today it is $4, and free from $75. Check it against what a real package costs you to send.

## Also needed before opening

- [ ] Real stock numbers and prices. Today's are sample data.
- [ ] Returns: how many days, who pays to send it back, and what happens with opened hygiene products.
- [ ] Shipping: who packs, how fast, and with which carrier.
- [ ] The business name, address and contact email for Terms, Privacy and Contact.
- [ ] Read and approve every page marked DRAFT. The texts are in `src/pages/info/texts.jsx`. Each open question is marked "To decide", and `isDraft: false` takes the DRAFT note away. Get help from someone who knows the law for Returns, Terms and Privacy.
- [ ] The contact email goes in `CONTACT_EMAIL` in `shared/shop-config.js`.
- [ ] Ask the accountant one more thing: is sales tax counted before or after a discount? The shop counts it after.

## Accounts only you can make

Step by step in [`SETUP-KEYS.md`](./SETUP-KEYS.md). Keys only go in `server/.env`, never in a chat.

- [ ] Stripe, test mode. Then buy something with a test card. So far payments were only tested with a pretend Stripe.
- [ ] Neon, for the online database.
- [ ] Resend, for the order emails. It needs your domain.
- [ ] Cloudinary, for product photos. Until then they are saved on your computer.

## Things to know

- A refund is made in the Stripe dashboard. The shop then shows "Refunded", but the stock does not go up by itself. Change it in the admin when the item is back.
- Free shipping counts the products **after** a discount, as in your Figma file.
- A discount code cannot be edited. Turn it off and make a new one, so old orders stay clear.

## In summer

- [ ] Follow [`CONNECT-TO-REREST.md`](./CONNECT-TO-REREST.md), in its order.

## For class

- [x] The submitted version is tagged `cs499-final` (commit `0e577d2`). Never move this tag.
- [ ] Tell Claude when your grade is final. The `shop-ready` pull request stays unmerged until then.
