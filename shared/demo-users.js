// The two demo accounts. They only ever exist in a database on this computer (npm run db:demo),
// and the sign-in page only shows them while developing (npm run dev).
export const demoUsers = [
  { name: 'Demo Customer', email: 'customer@example.com', password: 'shop12345', role: 'customer' },
  { name: 'Demo Admin', email: 'admin@example.com', password: 'admin12345', role: 'admin' },
];
