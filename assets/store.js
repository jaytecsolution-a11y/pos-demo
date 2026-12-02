/* ================================================================
   DATA STORE: the only file that knows where data lives.
   It currently saves to the browser (localStorage), so every visitor
   gets a private copy of the demo. To connect a real backend later,
   re-implement the functions in `Store` with API calls; the UI
   doesn't need to change.
   All money values are whole cents (integers) to avoid rounding errors.
   ================================================================ */
(function () {
  'use strict';
  const C = window.POS_CONFIG;
  const PRESETS = window.POS_PRESETS;
  const VERSION = 2;
  const UNITS = ['pcs', 'kg', 'l'];
  let db = null;

  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, '0');
  const localISO = (d = new Date()) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const find = (id) => db.products.find((p) => p.id === id && p.active);

  // Reset the demo automatically when config.js or demo-data.js changes.
  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return String(h >>> 0); }
  const configHash = hash(JSON.stringify(C) + JSON.stringify(PRESETS));

  function persist() {
    try { localStorage.setItem(C.storageKey, JSON.stringify(db)); }
    catch (e) { console.warn('[POS] Browser storage unavailable; changes last until the page is closed.', e); }
  }
  function loadSaved() {
    try {
      const d = JSON.parse(localStorage.getItem(C.storageKey) || 'null');
      if (d && d.version === VERSION && d.configHash === configHash) return d;
    } catch (e) { /* ignore */ }
    return null;
  }

  // Deterministic random numbers so every visitor sees the same demo history.
  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pickWeighted(items, weights, rand) {
    const total = weights.reduce((a, b) => a + b, 0);
    let x = rand() * total;
    for (let i = 0; i < items.length; i++) { x -= weights[i]; if (x <= 0) return items[i]; }
    return items[items.length - 1];
  }

  const lineFrom = (p, qty) => ({
    pid: p.id, name: p.name, icon: p.icon, unit: p.unit,
    price: p.price, cost: p.cost, qty, total: Math.round(p.price * qty),
  });

  function computeTotals(lines, discount, taxRate) {
    const subtotal = lines.reduce((s, l) => s + l.total, 0);
    const disc = Math.max(0, Math.min(Math.round(Number(discount) || 0), subtotal));
    const taxable = subtotal - disc;
    const tax = Math.round((taxable * (Number(taxRate) || 0)) / 100);
    return { subtotal, discount: disc, tax, total: taxable + tax };
  }

  function settingsFor(key) {
    const p = PRESETS[key];
    const brand = { ...p.brand, tagline: C.brand.tagline || 'Point of Sale' };
    if (key === C.preset) for (const k of ['name', 'logo', 'accent', 'tagline']) if (C.brand[k]) brand[k] = C.brand[k];
    const own = key === C.preset;
    return {
      preset: key,
      name: brand.name, tagline: brand.tagline, logo: brand.logo, accent: brand.accent,
      address: (!own && p.address) || C.business.address,
      phone: C.business.phone,
      currency: C.business.currency,
      taxRate: Number(C.business.taxRate) || 0,
      taxLabel: C.business.taxLabel || 'Tax',
      receiptFooter: (!own && p.receiptFooter) || C.business.receiptFooter,
      theme: 'light',
    };
  }

  function reset(key) {
    if (!PRESETS[key]) key = PRESETS[C.preset] ? C.preset : Object.keys(PRESETS)[0];
    const preset = PRESETS[key];
    const prevTheme = db && db.settings && db.settings.theme;
    const pi = Object.keys(PRESETS).indexOf(key) + 1;
    const products = preset.products.map(([icon, name, category, unit, price, cost, stock, low], i) => ({
      id: i + 1, icon, name, category, unit,
      price: Math.round(price * 100), cost: Math.round(cost * 100), stock, low,
      barcode: `479${pi}${String(i + 1).padStart(9, '0')}`, active: true,
    }));
    db = {
      version: VERSION, configHash,
      settings: settingsFor(key),
      products, sales: [], held: [],
      seq: { product: products.length, sale: 1000, held: 0 },
    };
    if (prevTheme) db.settings.theme = prevTheme;
    generateHistory(preset);
    persist();
  }

  // Creates realistic-looking past sales so the dashboard has something to show.
  function generateHistory(preset) {
    const rand = rng(20240607);
    const days = C.historyDays || 30;
    const users = C.users.map((u) => u.name);
    const methods = C.paymentMethods.map((m) => m.id);
    const mWeights = methods.map((_, i) => (i === 0 ? 0.55 : 0.45 / Math.max(1, methods.length - 1)));
    const [openH, closeH] = preset.open || [8, 21];
    const hours = []; const hWeights = [];
    for (let h = openH; h < closeH; h++) {
      hours.push(h);
      hWeights.push(0.35 + preset.peaks.reduce((s, p) => s + Math.exp(-((h - p) ** 2) / 3), 0));
    }
    const prods = db.products;
    const pop = prods.map(() => 0.25 + rand() * rand() * 3);
    const notes = (C.cashNotes || [100]).slice(0, 2).map((n) => n * 100);
    const now = new Date();
    const sales = [];

    for (let d = days - 1; d >= 0; d--) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d);
      const weekend = day.getDay() === 0 || day.getDay() === 6;
      const n = Math.round(preset.dailyOrders * (weekend ? 1.3 : 1) * (0.8 + rand() * 0.4) * (0.85 + 0.15 * (1 - d / days)));
      for (let k = 0; k < n; k++) {
        const date = new Date(day);
        date.setHours(pickWeighted(hours, hWeights, rand), Math.floor(rand() * 60), Math.floor(rand() * 60));
        if (date > now) continue;
        const want = 1 + Math.floor(rand() * rand() * preset.maxLines);
        const lines = []; const used = new Set();
        for (let j = 0; j < want; j++) {
          const p = pickWeighted(prods, pop, rand);
          if (used.has(p.id)) continue;
          used.add(p.id);
          const qty = p.unit === 'pcs'
            ? (rand() < 0.7 ? 1 : 2 + Math.floor(rand() * 2))
            : [0.25, 0.5, 0.5, 1, 1, 1.5, 2][Math.floor(rand() * 7)];
          lines.push(lineFrom(p, qty));
        }
        const sub = lines.reduce((s, l) => s + l.total, 0);
        const discount = rand() < 0.07 ? Math.round((sub * 0.05) / 100) * 100 : 0;
        const t = computeTotals(lines, discount, db.settings.taxRate);
        const method = pickWeighted(methods, mWeights, rand);
        let paid = t.total;
        if (method === 'cash') { const note = notes[Math.floor(rand() * notes.length)]; paid = Math.ceil(t.total / note) * note; }
        sales.push({
          date: localISO(date), items: lines, ...t, method, paid, change: paid - t.total,
          cashier: users[Math.floor(rand() * users.length)],
          status: rand() < 0.012 ? 'refunded' : 'completed',
        });
      }
    }
    sales.sort((a, b) => (a.date < b.date ? -1 : 1));
    for (const s of sales) {
      s.id = ++db.seq.sale;
      if (s.status === 'refunded') s.refundedAt = s.date;
    }
    db.sales = sales;
  }

  // ---------- public API ----------
  const Store = {
    init() { db = loadSaved(); if (!db) reset(C.preset); },
    reset(key) { reset(key || (db && db.settings.preset) || C.preset); },
    computeTotals,

    presets: () => Object.entries(PRESETS).map(([key, p]) => ({ key, label: p.label, description: p.description, logo: p.brand.logo, accent: p.brand.accent, count: p.products.length })),

    settings: () => clone(db.settings),
    saveSettings(patch) {
      const s = db.settings;
      for (const k of ['name', 'tagline', 'logo', 'accent', 'address', 'phone', 'currency', 'taxLabel', 'receiptFooter', 'theme'])
        if (k in patch) s[k] = String(patch[k] ?? '').trim();
      if ('taxRate' in patch) {
        const r = Number(patch.taxRate);
        if (!(r >= 0 && r <= 100)) throw new Error('Tax rate must be between 0 and 100');
        s.taxRate = r;
      }
      if (!s.name) throw new Error('Business name is required');
      persist();
      return clone(s);
    },

    // Products
    products: () => clone(db.products.filter((p) => p.active)),
    categories() {
      const seen = [];
      for (const p of db.products) if (p.active && p.category && !seen.includes(p.category)) seen.push(p.category);
      return seen;
    },
    saveProduct(input) {
      const name = String(input.name || '').trim();
      if (!name) throw new Error('Product name is required');
      const price = Math.round(Number(input.price));
      if (!(price >= 0)) throw new Error('Enter a valid selling price');
      const cost = Math.round(Number(input.cost) || 0);
      if (cost < 0) throw new Error('Cost cannot be negative');
      const barcode = String(input.barcode || '').trim();
      if (barcode && db.products.some((p) => p.active && p.barcode === barcode && p.id !== input.id))
        throw new Error('That barcode is already used by another product');
      const data = {
        name, barcode, price, cost,
        icon: String(input.icon || '').trim() || '📦',
        category: String(input.category || '').trim() || 'General',
        unit: UNITS.includes(input.unit) ? input.unit : 'pcs',
        stock: r3(Number(input.stock) || 0),
        low: Math.max(0, r3(Number(input.low) || 0)),
      };
      let p;
      if (input.id) {
        p = find(input.id);
        if (!p) throw new Error('Product not found');
        Object.assign(p, data);
      } else {
        p = { id: ++db.seq.product, active: true, ...data };
        db.products.push(p);
      }
      persist();
      return clone(p);
    },
    deleteProduct(id) {
      const p = find(id);
      if (!p) throw new Error('Product not found');
      p.active = false; // kept so old receipts still work
      p.barcode = '';
      persist();
    },
    adjustStock(id, delta) {
      const p = find(id);
      if (!p) throw new Error('Product not found');
      const d = Number(delta);
      if (!Number.isFinite(d) || d === 0) throw new Error('Enter a quantity');
      if (p.unit === 'pcs' && !Number.isInteger(d)) throw new Error(`${p.name} is counted in whole pieces`);
      p.stock = r3(p.stock + d);
      persist();
      return clone(p);
    },

    // Sales
    createSale({ items, discount = 0, method, paid = null, cashier = '' }) {
      if (!items || !items.length) throw new Error('The order is empty');
      if (!C.paymentMethods.some((m) => m.id === method)) throw new Error('Choose a payment method');
      const lines = items.map((it) => {
        const p = find(it.id);
        if (!p) throw new Error('A product in the order no longer exists');
        const qty = r3(Number(it.qty));
        if (!(qty > 0)) throw new Error(`Invalid quantity for ${p.name}`);
        if (p.unit === 'pcs' && !Number.isInteger(qty)) throw new Error(`${p.name} is sold per piece`);
        return lineFrom(p, qty);
      });
      const t = computeTotals(lines, discount, db.settings.taxRate);
      let paidC = t.total;
      if (method === 'cash' && paid !== null && paid !== '') {
        paidC = Math.round(Number(paid));
        if (!(paidC >= t.total)) throw new Error('Cash received is less than the total');
      }
      const sale = {
        id: ++db.seq.sale, date: localISO(), items: lines, ...t,
        method, paid: paidC, change: paidC - t.total, cashier, status: 'completed',
      };
      db.sales.push(sale);
      for (const l of lines) { const p = find(l.pid); p.stock = r3(p.stock - l.qty); }
      persist();
      return clone(sale);
    },
    sales(from, to) {
      return clone(db.sales.filter((s) => { const d = s.date.slice(0, 10); return d >= from && d <= to; }).reverse());
    },
    recentSales: (n) => clone(db.sales.slice(-n).reverse()),
    sale(id) { const s = db.sales.find((x) => x.id === id); if (!s) throw new Error('Sale not found'); return clone(s); },
    refundSale(id) {
      const s = db.sales.find((x) => x.id === id);
      if (!s) throw new Error('Sale not found');
      if (s.status !== 'completed') throw new Error('This sale was already refunded');
      s.status = 'refunded';
      s.refundedAt = localISO();
      for (const l of s.items) { const p = find(l.pid); if (p) p.stock = r3(p.stock + l.qty); }
      persist();
      return clone(s);
    },

    // Totals for a date range ('YYYY-MM-DD', inclusive)
    summary(from, to) {
      const inRange = db.sales.filter((s) => { const d = s.date.slice(0, 10); return d >= from && d <= to; });
      const out = {
        revenue: 0, orders: 0, items: 0, profit: 0, discount: 0, tax: 0, avg: 0,
        byDay: {}, byHour: Array(24).fill(0), byMethod: {}, top: [], refunds: { count: 0, total: 0 },
      };
      for (let d = new Date(`${from}T00:00:00`); localISO(d).slice(0, 10) <= to; d.setDate(d.getDate() + 1))
        out.byDay[localISO(d).slice(0, 10)] = 0;
      const top = new Map();
      for (const s of inRange) {
        if (s.status === 'refunded') { out.refunds.count++; out.refunds.total += s.total; continue; }
        out.orders++;
        out.revenue += s.total; out.discount += s.discount; out.tax += s.tax;
        out.byDay[s.date.slice(0, 10)] = (out.byDay[s.date.slice(0, 10)] || 0) + s.total;
        out.byHour[Number(s.date.slice(11, 13))] += s.total;
        const m = (out.byMethod[s.method] = out.byMethod[s.method] || { count: 0, total: 0 });
        m.count++; m.total += s.total;
        let margin = 0;
        for (const l of s.items) {
          out.items += l.unit === 'pcs' ? l.qty : 1;
          margin += l.total - Math.round(l.cost * l.qty);
          const t = top.get(l.pid) || { pid: l.pid, name: l.name, icon: l.icon, unit: l.unit, qty: 0, total: 0 };
          t.qty = r3(t.qty + l.qty); t.total += l.total;
          top.set(l.pid, t);
        }
        out.profit += margin - s.discount;
      }
      out.avg = out.orders ? Math.round(out.revenue / out.orders) : 0;
      out.top = [...top.values()].sort((a, b) => b.total - a.total).slice(0, 8);
      return out;
    },

    // Held (parked) orders
    held: () => clone(db.held),
    holdOrder({ items, discount, cashier }) {
      const h = { id: ++db.seq.held, at: localISO(), items, discount, cashier };
      db.held.push(h);
      persist();
      return clone(h);
    },
    takeHeld(id) {
      const i = db.held.findIndex((h) => h.id === id);
      if (i < 0) return null;
      const [h] = db.held.splice(i, 1);
      persist();
      return h;
    },

    // Backup
    exportData: () => JSON.stringify(db, null, 2),
    importData(text) {
      let d;
      try { d = JSON.parse(text); } catch { throw new Error('This file is not valid JSON'); }
      if (!d || !Array.isArray(d.products) || !Array.isArray(d.sales) || !d.settings) throw new Error('This is not a POS backup file');
      d.version = VERSION; d.configHash = configHash; d.held = d.held || [];
      d.seq = d.seq || {
        product: Math.max(0, ...d.products.map((p) => p.id)),
        sale: Math.max(1000, ...d.sales.map((s) => s.id)), held: 0,
      };
      db = d;
      persist();
    },
  };

  window.Store = Store;
})();
