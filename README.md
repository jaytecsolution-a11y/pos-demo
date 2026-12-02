# POS Demo

A modern point-of-sale system that runs entirely in the browser. It needs no server, database or installation.

**Live demo:** https://jaytecsolution-a11y.github.io/pos-demo/

To run it locally, open `index.html`, or upload the folder to any web host.
Demo PINs: **Admin 1234** (manager, sees everything) · **Nimal 0000** (cashier, sees Sell and Orders only).

## Features

| Area | What it does |
|---|---|
| **Lock screen** | Choose a user and enter a 4-digit PIN. Each user has a role (manager or cashier). |
| **Dashboard** | Today's revenue, orders, average order and profit compared with the same time yesterday. Revenue chart (7, 14 or 30 days), sales by hour, payment mix, best sellers, low-stock alerts and recent orders. |
| **Sell** | Product tiles with category filters, search and barcode scanning (scan, then Enter). Weighed items (kg or litre) prompt for a weight. Discounts (% or amount), tax, hold and resume orders. |
| **Payment** | Cash, card or QR payment. Quick-cash buttons and automatic change. A success screen and a printable receipt (80 mm thermal or A4). |
| **Orders** | History filtered by Today, Yesterday, 7 days or 30 days. Search, reopen and reprint receipts, refund sales (stock goes back), export to CSV. |
| **Inventory** | Add, edit and delete products with emoji icon, category, barcode, cost, price and margin. Receive stock, see low-stock and out-of-stock items, export to CSV. |
| **Settings** | Business details, currency, tax, receipt footer, brand colour, light or dark theme, switch the demo business type (Grocery, Café, Pharmacy), backup, restore and reset. |
| **Everywhere** | Responsive (desktop, tablet, phone), dark mode, keyboard shortcuts: **F2** search, **F9** pay. |

## Rebrand or adapt it

Everything you need is in **`config.js`**:

- `preset`: which demo business to start with (`grocery`, `cafe` or `pharmacy`)
- `brand`: name, tagline, logo (emoji or letters) and accent colour
- `business`: address, phone, currency, tax rate and receipt footer
- `users`: names, PINs and roles
- `paymentMethods`: add or remove payment options
- `features`: turn login, dashboard, held orders, refunds, the demo banner and the business switcher on or off

After you save `config.js`, reloading the page rebuilds the demo with your changes.

**Product catalogs** are in `assets/demo-data.js`. To add a new business type (for example a hardware store or bakery), copy one block and give it a new name.

**Colours and fonts** are CSS variables at the top of `assets/style.css`.

## How it's built

| File | Role |
|---|---|
| `index.html` | Page structure |
| `config.js` | Branding and options (edit this) |
| `assets/demo-data.js` | Sample catalogs per business type |
| `assets/store.js` | **Data layer**, the only file that reads or saves data |
| `assets/app.js` | Screens and interactions |
| `assets/style.css` | Design: light and dark theme, responsive layout, receipt print style |

It's plain HTML, CSS and JavaScript with no build step and no frameworks. Data is saved in the visitor's browser (localStorage), so every visitor gets their own private copy of the demo. To turn it into a real multi-device system, change only `assets/store.js` so it calls a backend API. The screens stay as they are.

Money is stored as whole cents to avoid rounding errors. The sample sales history is generated with a fixed seed, so every visitor sees the same realistic numbers.
