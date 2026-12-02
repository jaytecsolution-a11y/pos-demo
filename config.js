/* ================================================================
   POS CONFIGURATION
   Edit this file to rebrand the system or adapt it to another business.
   Save the file and reload the page; the demo rebuilds with the new values.
   (Most of these can also be changed live on the Settings screen.)
   ================================================================ */
window.POS_CONFIG = {
  // Business type the demo starts with: 'grocery' | 'cafe' | 'pharmacy'
  // (catalogs are defined in assets/demo-data.js; add your own there)
  preset: 'grocery',

  // Branding for the starting preset. Leave a value empty ('') to use the preset's own.
  brand: {
    name: '',          // e.g. 'Green Basket'
    tagline: 'Point of Sale',
    logo: '',          // an emoji or 1–2 letters
    accent: '',        // main colour, e.g. '#15803d' (pick a darker shade so white text stays readable)
  },

  business: {
    address: '42 Market Street, Colombo 03',
    phone: '+94 11 234 5678',
    currency: 'Rs.',
    taxRate: 0,                 // % added on top of each sale (0 = no tax line)
    taxLabel: 'VAT',
    receiptFooter: 'Thank you for shopping with us!',
  },

  // Who can sign in. 'admin' sees everything; 'cashier' sees only Sell and Orders.
  users: [
    { name: 'Admin', pin: '1234', role: 'admin' },
    { name: 'Nimal', pin: '0000', role: 'cashier' },
  ],

  // Payment options shown at checkout. Icons: cash | card | qr
  paymentMethods: [
    { id: 'cash', label: 'Cash', icon: 'cash' },
    { id: 'card', label: 'Card', icon: 'card' },
    { id: 'qr', label: 'QR Pay', icon: 'qr' },
  ],

  // Banknotes used for the quick-cash buttons (in whole currency units)
  cashNotes: [100, 500, 1000, 5000],

  // Turn features on/off
  features: {
    login: true,            // PIN lock screen
    dashboard: true,        // charts & KPIs for admins
    holdOrders: true,       // park an order and resume it later
    refunds: true,          // refund completed sales
    demoBanner: true,       // "this is a demo" strip with a reset button
    businessSwitcher: true, // let visitors load Grocery / Café / Pharmacy demos in Settings
  },

  historyDays: 30,          // days of sample sales generated for the demo
  storageKey: 'pos-demo',   // browser storage key (change it to run two demos side by side)
};
