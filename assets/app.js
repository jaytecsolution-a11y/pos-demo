/* ================================================================
   POS USER INTERFACE
   Talks only to window.Store (assets/store.js) for data.
   ================================================================ */
(function () {
  'use strict';
  const C = window.POS_CONFIG;
  const S = window.Store;

  // ================= helpers =================
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const toCents = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const initials = (name) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const isTouch = () => matchMedia('(pointer: coarse)').matches;

  let settings = {};
  const num = (c) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (c) => `${settings.currency || ''} ${num(c)}`.trim();
  const compact = (c) => {
    const v = c / 100;
    const s = v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(/\.0$/, '')}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1).replace(/\.0$/, '')}K` : String(Math.round(v));
    return `${settings.currency || ''} ${s}`.trim();
  };
  const qtyText = (q, u) => (u === 'pcs' ? String(q) : `${+(+q).toFixed(3)} ${u}`);
  const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const fmtTime = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const methodOf = (id) => C.paymentMethods.find((m) => m.id === id) || { id, label: id, icon: 'cash' };
  const session = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
  };

  // ================= icons (inline SVG, no downloads) =================
  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    sell: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L22 7H6"/>',
    orders: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    products: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v.01M14 21h.01M17 21h4v-4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
    restock: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    up: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    down: '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
    backspace: '<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><path d="m18 9-6 6M12 9l6 6"/>',
    revenue: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    avg: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    profit: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 10l3-3 3 3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  };
  const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  // ================= feedback =================
  function toast(msg, type = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `${icon(type === 'err' ? 'alert' : type === 'warn' ? 'info' : 'check')}<span>${esc(msg)}</span>`;
    $('#toasts').appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 2800);
  }
  const openDlg = (id) => { const d = $(`#${id}`); if (!d.open) d.showModal(); return d; };
  const closeDlg = (id) => { const d = $(`#${id}`); if (d.open) d.close(); };

  function confirmBox({ title, message, ok = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      const d = $('#confirm-dialog');
      $('#cf-title').textContent = title;
      $('#cf-msg').textContent = message;
      const b = $('#cf-ok');
      b.textContent = ok;
      b.className = `btn ${danger ? 'danger' : 'primary'}`;
      d.returnValue = '';
      d.addEventListener('close', () => resolve(d.returnValue === 'ok'), { once: true });
      d.showModal();
    });
  }

  function download(name, text, type = 'text/plain') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const csv = (rows) => rows.map((r) => r.map((v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');

  // ================= branding / theme =================
  function inkFor(hex) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || '');
    if (!m) return '#ffffff';
    const [r, g, b] = m.slice(1).map((h) => { const c = parseInt(h, 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0586 ? '#ffffff' : '#0f172a';
  }
  function applyBranding() {
    settings = S.settings();
    const root = document.documentElement;
    root.dataset.theme = settings.theme === 'dark' ? 'dark' : 'light';
    root.style.setProperty('--accent', settings.accent || '#15803d');
    root.style.setProperty('--on-accent', inkFor(settings.accent));
    $$('[data-bind]').forEach((el) => { el.textContent = settings[el.dataset.bind] ?? ''; });
    document.title = `${settings.name} · POS`;
    $('#btn-theme').innerHTML = icon(settings.theme === 'dark' ? 'sun' : 'moon');
  }

  // ================= session / login =================
  let user = null;
  let pinUser = 0;
  let pin = '';
  const VIEWS = {
    dashboard: { title: 'Dashboard', sub: 'How your store is doing today', icon: 'dashboard' },
    sell: { title: 'Point of Sale', sub: 'Tap products or scan barcodes to build an order', icon: 'sell', label: 'Sell' },
    orders: { title: 'Orders', sub: 'Sales history, receipts and refunds', icon: 'orders' },
    products: { title: 'Inventory', sub: 'Products, prices and stock levels', icon: 'products' },
    settings: { title: 'Settings', sub: 'Business details, appearance and data', icon: 'settings' },
  };
  const isAdmin = () => user && user.role === 'admin';
  function allowedViews() {
    return Object.keys(VIEWS).filter((v) => (v !== 'dashboard' || C.features.dashboard) && (isAdmin() || v === 'sell' || v === 'orders'));
  }

  function showLock() {
    user = null;
    session.del('pos-user');
    pin = '';
    renderLock();
    $('#app').classList.add('hidden');
    $('#lock').classList.remove('hidden');
  }
  function renderLock() {
    $('#lock-users').innerHTML = C.users.map((u, i) => `
      <button class="lock-user ${i === pinUser ? 'active' : ''}" data-i="${i}">
        <span class="avatar lg">${esc(initials(u.name))}</span>
        <strong>${esc(u.name)}</strong><small>${u.role === 'admin' ? 'Manager' : 'Cashier'}</small>
      </button>`).join('');
    $('#lock-hint').innerHTML = `Demo PINs: ${C.users.map((u) => `${esc(u.name)} <b>${esc(u.pin)}</b>`).join(' · ')}`;
    $('#pin-msg').textContent = `Enter PIN for ${C.users[pinUser].name}`;
    $('#pin-msg').classList.remove('err');
    renderPin();
  }
  function renderPin() {
    const len = String(C.users[pinUser].pin).length;
    $('#pin-dots').innerHTML = Array.from({ length: len }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('');
  }
  function pressKey(k) {
    const len = String(C.users[pinUser].pin).length;
    if (k === 'del') pin = pin.slice(0, -1);
    else if (k === 'clr') pin = '';
    else if (pin.length < len) pin += k;
    renderPin();
    if (pin.length === len) setTimeout(checkPin, 120);
  }
  function checkPin() {
    if (pin === String(C.users[pinUser].pin)) return login(pinUser);
    const dots = $('#pin-dots');
    dots.classList.add('shake');
    $('#pin-msg').textContent = 'Wrong PIN, try again';
    $('#pin-msg').classList.add('err');
    setTimeout(() => { dots.classList.remove('shake'); pin = ''; renderPin(); }, 450);
  }
  function login(i) {
    user = C.users[i];
    session.set('pos-user', String(i));
    $('#lock').classList.add('hidden');
    $('#app').classList.remove('hidden');
    $('#user-avatar').textContent = initials(user.name);
    $('#user-name').textContent = user.name;
    $('#user-role').textContent = isAdmin() ? 'Manager' : 'Cashier';
    $('#nav').innerHTML = allowedViews().map((v) => `<a href="#${v}" class="nav-item" data-view="${v}">${icon(VIEWS[v].icon)}<span>${VIEWS[v].label || VIEWS[v].title}</span></a>`).join('');
    route();
  }

  // ================= routing =================
  let current = null;
  const RENDER = {};
  function route() {
    if (!user) return;
    const views = allowedViews();
    let v = location.hash.slice(1);
    if (!views.includes(v)) {
      v = isAdmin() && views.includes('dashboard') ? 'dashboard' : 'sell';
      history.replaceState(null, '', `#${v}`);
    }
    current = v;
    $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${v}`));
    $$('.nav-item').forEach((a) => a.classList.toggle('active', a.dataset.view === v));
    $('#page-title').textContent = VIEWS[v].title;
    $('#page-sub').textContent = VIEWS[v].sub;
    $('.main').scrollTop = 0;
    RENDER[v]();
  }

  // ================= charts =================
  function niceMax(v) {
    if (v <= 0) return 1;
    const mag = 10 ** Math.floor(Math.log10(v));
    for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * mag >= v) return m * mag;
    return 10 * mag;
  }
  // Single-series bar chart with hover tooltips. data: [{label, value, tip}]
  function barChart(el, data, { height = 220, highlight = -1 } = {}) {
    const W = Math.max(260, el.clientWidth || 600);
    const H = height, padL = 52, padR = 6, padT = 10, padB = 26;
    const iw = W - padL - padR, ih = H - padT - padB;
    const max = niceMax(Math.max(...data.map((d) => d.value), 0));
    const step = iw / data.length;
    const bw = Math.max(2, step - Math.max(2, step * 0.28));
    const every = Math.ceil(data.length / Math.max(1, Math.floor(iw / 46)));
    let grid = '', bars = '', hits = '', labels = '';
    for (let i = 0; i <= 3; i++) {
      const v = (max / 3) * i, y = padT + ih - (ih * i) / 3;
      grid += `<line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}" class="${i === 0 ? 'axis' : 'gridline'}"/>`;
      grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" class="tick">${esc(compact(v))}</text>`;
    }
    data.forEach((d, i) => {
      const x = padL + i * step + (step - bw) / 2;
      const h = d.value > 0 ? Math.max(2, (d.value / max) * ih) : 0;
      const y = padT + ih - h;
      const r = Math.min(4, bw / 2, h);
      if (h > 0) bars += `<path class="bar ${i === highlight ? 'hl' : ''}" data-i="${i}" d="M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${y + h}Z"/>`;
      hits += `<rect class="hit" data-i="${i}" x="${padL + i * step}" y="${padT}" width="${step}" height="${ih}"/>`;
      if (i % every === 0) labels += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="tick">${esc(d.label)}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img">${grid}${bars}${labels}${hits}</svg><div class="chart-tip"></div>`;
    const tip = $('.chart-tip', el);
    const svg = $('svg', el);
    svg.addEventListener('pointermove', (e) => {
      const hit = e.target.closest('.hit');
      $$('.bar', el).forEach((b) => b.classList.toggle('dim', !!hit && b.dataset.i !== hit?.dataset.i));
      if (!hit) { tip.classList.remove('show'); return; }
      const d = data[+hit.dataset.i];
      tip.innerHTML = `<span>${esc(d.tip || d.label)}</span><strong>${esc(money(d.value))}</strong>`;
      const rect = el.getBoundingClientRect();
      const x = Math.min(Math.max(e.clientX - rect.left, 70), rect.width - 70);
      tip.style.left = `${x}px`;
      tip.classList.add('show');
    });
    svg.addEventListener('pointerleave', () => { tip.classList.remove('show'); $$('.bar', el).forEach((b) => b.classList.remove('dim')); });
  }
  function barList(items) {
    const max = Math.max(...items.map((i) => i.value), 1);
    return items.map((i) => `
      <div class="bl-row">
        <div class="bl-top"><span class="bl-label">${i.lead || ''}${esc(i.label)}</span><span class="bl-value">${i.valueText}</span></div>
        <div class="bl-track"><div class="bl-fill" style="width:${Math.max(2, (i.value / max) * 100)}%"></div></div>
        ${i.sub ? `<div class="bl-sub">${i.sub}</div>` : ''}
      </div>`).join('');
  }

  // ================= DASHBOARD =================
  let dashRange = 14;
  RENDER.dashboard = function () {
    const today = dayKey(), yest = dayKey(addDays(-1));
    const t = S.summary(today, today);
    const nowT = new Date().toTimeString().slice(0, 8);
    const ySales = S.sales(yest, yest).filter((s) => s.status === 'completed' && s.date.slice(11) <= nowT);
    const yRev = ySales.reduce((a, s) => a + s.total, 0);
    const yOrders = ySales.length;
    const yAvg = yOrders ? yRev / yOrders : 0;
    const delta = (a, b) => {
      if (!b) return '<div class="kpi-delta flat">No data yesterday</div>';
      const p = ((a - b) / b) * 100;
      const up = p >= 0;
      return `<div class="kpi-delta ${up ? 'up' : 'down'}">${icon(up ? 'up' : 'down')}<b>${Math.abs(p).toFixed(1)}%</b><span>vs this time yesterday</span></div>`;
    };
    const margin = t.revenue ? Math.round((t.profit / (t.revenue - t.tax || 1)) * 100) : 0;
    const kpi = (ic, label, value, foot) => `<div class="kpi"><div class="kpi-top"><span class="kpi-icon">${icon(ic)}</span><span>${label}</span></div><div class="kpi-value">${value}</div>${foot}</div>`;
    $('#kpis').innerHTML =
      kpi('revenue', "Today's revenue", money(t.revenue), delta(t.revenue, yRev)) +
      kpi('bag', 'Orders', t.orders, delta(t.orders, yOrders)) +
      kpi('avg', 'Average order', money(t.avg), delta(t.avg, yAvg)) +
      kpi('profit', 'Gross profit', money(t.profit), `<div class="kpi-delta flat"><b>${margin}%</b><span>margin · ${plural(Math.round(t.items), 'item')} sold</span></div>`);

    $$('#dash-range button').forEach((b) => b.classList.toggle('active', +b.dataset.range === dashRange));
    const from = dayKey(addDays(-(dashRange - 1)));
    const r = S.summary(from, today);
    $('#revenue-sub').innerHTML = `<b>${money(r.revenue)}</b> in the last ${dashRange} days · ${plural(r.orders, 'order')}`;
    const days = Object.entries(r.byDay).map(([d, v]) => {
      const dt = new Date(`${d}T00:00:00`);
      return { label: dashRange > 14 ? String(dt.getDate()) : dt.toLocaleDateString('en-US', { weekday: 'short' }), value: v, tip: dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) };
    });
    barChart($('#chart-revenue'), days, { height: 240, highlight: days.length - 1 });

    const hours = [];
    for (let h = 6; h <= 22; h++) {
      const lbl = `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`;
      hours.push({ label: lbl, value: t.byHour[h], tip: `${lbl.replace('a', ' AM').replace('p', ' PM')} – ${(h + 1) % 12 || 12}${h + 1 < 12 ? ' AM' : ' PM'}` });
    }
    barChart($('#chart-hours'), hours, { height: 200, highlight: new Date().getHours() - 6 });

    $('#mix-sub').textContent = `Last ${dashRange} days`;
    const mix = C.paymentMethods.map((m) => ({ m, v: r.byMethod[m.id] || { count: 0, total: 0 } }));
    $('#pay-mix').innerHTML = barList(mix.map(({ m, v }) => ({
      lead: `<span class="bl-icon">${icon(m.icon)}</span>`, label: m.label, value: v.total,
      valueText: money(v.total), sub: `${plural(v.count, 'order')} · ${r.revenue ? Math.round((v.total / r.revenue) * 100) : 0}% of revenue`,
    })));

    $('#top-sub').textContent = `By revenue, last ${dashRange} days`;
    $('#top-products').innerHTML = barList(r.top.slice(0, 6).map((p) => ({
      lead: `<span class="bl-emoji">${esc(p.icon)}</span>`, label: p.name, value: p.total,
      valueText: money(p.total), sub: `${qtyText(p.qty, p.unit)}${p.unit === 'pcs' ? ' sold' : ' sold'}`,
    }))) || '<p class="empty-small">No sales yet</p>';

    const low = S.products().filter((p) => p.stock <= p.low).sort((a, b) => a.stock / (a.low || 1) - b.stock / (b.low || 1)).slice(0, 6);
    $('#low-stock').innerHTML = low.map((p) => `
      <div class="mini-row">
        <span class="mini-emoji">${esc(p.icon)}</span>
        <div class="mini-main"><b>${esc(p.name)}</b><small>Alert at ${qtyText(p.low, p.unit)}</small></div>
        <span class="stock-badge ${p.stock <= 0 ? 'out' : 'low'}">${p.stock <= 0 ? 'Out' : qtyText(p.stock, p.unit === 'pcs' ? 'pcs' : p.unit)}</span>
        ${isAdmin() ? `<button class="icon-btn sm" data-restock="${p.id}" title="Receive stock" aria-label="Receive stock">${icon('restock')}</button>` : ''}
      </div>`).join('') || `<div class="empty-small">${icon('check')} All products are well stocked</div>`;

    const recent = S.recentSales(6);
    $('#recent-orders').innerHTML = recent.map(orderRow).join('') || '<tr><td class="empty-small">No orders yet</td></tr>';
  };
  function orderRow(s) {
    const m = methodOf(s.method);
    return `<tr class="clickable" data-sale="${s.id}">
      <td><b>#${s.id}</b></td>
      <td>${fmtDate(s.date)} <span class="muted">${fmtTime(s.date)}</span></td>
      <td class="hide-mobile">${esc(s.cashier)}</td>
      <td class="num hide-mobile">${s.items.length}</td>
      <td><span class="pay-pill">${icon(m.icon)}${esc(m.label)}</span></td>
      <td><span class="status ${s.status}">${s.status === 'completed' ? 'Paid' : 'Refunded'}</span></td>
      <td class="num"><b>${money(s.total)}</b></td>
    </tr>`;
  }

  // ================= SELL =================
  let products = [];
  let activeCat = 'All';
  const cart = { lines: [], discount: null }; // lines: [{id, qty}]
  let flashId = null;
  const productById = (id) => products.find((p) => p.id === id);
  const refreshProducts = () => { products = S.products().sort((a, b) => a.name.localeCompare(b.name)); };

  RENDER.sell = function () {
    refreshProducts();
    // drop cart lines for products that were deleted meanwhile
    cart.lines = cart.lines.filter((l) => productById(l.id));
    renderChips();
    renderGrid();
    renderCart();
    if (!isTouch()) $('#sell-search').focus();
  };

  function renderChips() {
    const cats = S.categories();
    if (activeCat !== 'All' && !cats.includes(activeCat)) activeCat = 'All';
    const count = (c) => products.filter((p) => p.category === c).length;
    $('#cat-chips').innerHTML = [['All', products.length], ...cats.map((c) => [c, count(c)])]
      .map(([c, n]) => `<button class="chip ${c === activeCat ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}<span>${n}</span></button>`).join('');
  }

  function gridItems() {
    const q = $('#sell-search').value.trim().toLowerCase();
    if (q) return products.filter((p) => p.name.toLowerCase().includes(q) || p.barcode.includes(q) || p.category.toLowerCase().includes(q));
    return products.filter((p) => activeCat === 'All' || p.category === activeCat);
  }

  function renderGrid() {
    const inCart = new Map(cart.lines.map((l) => [l.id, l.qty]));
    const list = gridItems();
    $('#product-grid').innerHTML = list.map((p) => {
      const out = p.stock <= 0, low = !out && p.stock <= p.low;
      const q = inCart.get(p.id);
      return `<button class="tile ${out ? 'out' : ''} ${q ? 'in-cart' : ''}" data-id="${p.id}">
        ${q ? `<span class="tile-badge">${p.unit === 'pcs' ? q : '✓'}</span>` : ''}
        <span class="tile-icon">${esc(p.icon)}</span>
        <span class="tile-name">${esc(p.name)}</span>
        <span class="tile-foot">
          <span class="tile-price">${money(p.price)}${p.unit !== 'pcs' ? `<small>/${p.unit}</small>` : ''}</span>
          <span class="tile-stock ${out ? 'out' : low ? 'low' : ''}">${out ? 'Out of stock' : `${qtyText(p.stock, p.unit === 'pcs' ? 'pcs' : p.unit)}${p.unit === 'pcs' ? ' left' : ''}`}</span>
        </span>
      </button>`;
    }).join('') || `<div class="empty-state">${icon('search')}<p>No products found</p><small>Try another name or barcode</small></div>`;
  }

  function cartLines() { return cart.lines.map((l) => ({ ...l, p: productById(l.id) })).filter((l) => l.p); }
  function cartTotals() {
    const lines = cartLines().map((l) => ({ total: Math.round(l.p.price * l.qty) }));
    const sub = lines.reduce((s, l) => s + l.total, 0);
    let disc = 0;
    if (cart.discount) disc = cart.discount.type === 'pct' ? Math.round((sub * cart.discount.value) / 100) : cart.discount.value;
    return S.computeTotals(lines, disc, settings.taxRate);
  }

  function addToCart(id, qty, mode = 'add') {
    const p = productById(id);
    if (!p) return;
    let l = cart.lines.find((x) => x.id === id);
    if (!l) { l = { id, qty: 0 }; cart.lines.push(l); }
    l.qty = r3(mode === 'set' ? qty : l.qty + qty);
    if (l.qty <= 0) cart.lines = cart.lines.filter((x) => x !== l);
    else if (p.stock < l.qty && mode === 'add' && (p.stock - (l.qty - qty)) >= 0) toast(`Only ${qtyText(p.stock, p.unit === 'pcs' ? 'pcs' : p.unit)} of ${p.name} in stock`, 'warn');
    flashId = id;
    renderCart();
    renderGrid();
  }

  function onTile(id) {
    const p = productById(id);
    if (!p) return;
    if (p.unit === 'pcs') addToCart(id, 1);
    else openQty(p);
  }

  function renderCart() {
    const lines = cartLines();
    $('#order-lines').innerHTML = lines.length ? lines.map((l) => `
      <div class="line ${l.id === flashId ? 'flash' : ''}" data-id="${l.id}">
        <span class="line-icon">${esc(l.p.icon)}</span>
        <div class="line-main">
          <div class="line-name">${esc(l.p.name)}</div>
          <div class="line-sub">${money(l.p.price)}${l.p.unit !== 'pcs' ? ` / ${l.p.unit}` : ''}</div>
        </div>
        <div class="stepper">
          ${l.p.unit === 'pcs'
            ? `<button data-act="dec" aria-label="Decrease">${icon('minus')}</button><span>${l.qty}</span><button data-act="inc" aria-label="Increase">${icon('plus')}</button>`
            : `<button class="weight" data-act="weight">${qtyText(l.qty, l.p.unit)}</button>`}
        </div>
        <div class="line-total">${money(Math.round(l.p.price * l.qty))}</div>
        <button class="line-remove" data-act="remove" aria-label="Remove">${icon('x')}</button>
      </div>`).join('')
      : `<div class="empty-state">${icon('bag')}<p>No items yet</p><small>Tap a product or scan a barcode to start</small></div>`;
    if (flashId) $(`.line[data-id="${flashId}"]`)?.scrollIntoView({ block: 'nearest' });
    flashId = null;

    const t = cartTotals();
    const n = lines.length;
    $('#order-meta').textContent = n ? plural(n, 'item') : 'Empty';
    $('#o-subtotal').textContent = money(t.subtotal);
    $('#o-discount-row').classList.toggle('hidden', !t.discount);
    $('#o-discount-label').textContent = cart.discount?.type === 'pct' ? `Discount (${cart.discount.value}%)` : 'Discount';
    $('#o-discount').textContent = `−${money(t.discount)}`;
    $('#o-tax-row').classList.toggle('hidden', !(settings.taxRate > 0));
    $('#o-tax-label').textContent = `${settings.taxLabel} (${settings.taxRate}%)`;
    $('#o-tax').textContent = money(t.tax);
    $('#o-total').textContent = money(t.total);
    $('#pay-amount').textContent = money(t.total);
    $('#btn-pay').disabled = !n;
    $('#btn-hold').disabled = !n;
    $('#btn-clear').disabled = !n;
    $('#btn-discount span').textContent = cart.discount ? 'Edit discount' : 'Add discount';
    $('#btn-discount').disabled = !n;
    $('#fab-count').textContent = plural(lines.reduce((a, l) => a + (l.p.unit === 'pcs' ? l.qty : 1), 0), 'item');
    $('#fab-total').textContent = money(t.total);
    $('#cart-fab').classList.toggle('has-items', n > 0);
    const held = S.held().length;
    $('#held-count').textContent = held || '';
    $('#btn-held').classList.toggle('hidden', !C.features.holdOrders);
    $('#btn-hold').classList.toggle('hidden', !C.features.holdOrders);
  }

  function resetCart() { cart.lines = []; cart.discount = null; }

  // ---- weight / quantity dialog ----
  let qtyCtx = null;
  function openQty(p, existing) {
    qtyCtx = { p, mode: existing != null ? 'set' : 'add' };
    $('#qty-icon').textContent = p.icon;
    $('#qty-title').textContent = p.name;
    $('#qty-price').textContent = `${money(p.price)} per ${p.unit}`;
    $('#qty-unit').textContent = p.unit;
    $('#qty-input').value = existing ?? '';
    $('#qty-ok').textContent = existing != null ? 'Update' : 'Add to order';
    const quick = p.unit === 'pcs' ? [1, 2, 5, 10] : [0.25, 0.5, 1, 2];
    $('#qty-quick').innerHTML = quick.map((q) => `<button data-q="${q}">${q} ${p.unit}</button>`).join('');
    updateQtyPreview();
    openDlg('qty-dialog');
    $('#qty-input').focus();
    $('#qty-input').select();
  }
  function updateQtyPreview() {
    const q = parseFloat($('#qty-input').value) || 0;
    $('#qty-preview').textContent = money(Math.round(qtyCtx.p.price * q));
  }
  function confirmQty() {
    const q = r3(parseFloat($('#qty-input').value));
    if (!(q > 0)) { toast('Enter a quantity', 'err'); return; }
    if (qtyCtx.p.unit === 'pcs' && !Number.isInteger(q)) { toast('Use a whole number', 'err'); return; }
    closeDlg('qty-dialog');
    addToCart(qtyCtx.p.id, q, qtyCtx.mode);
    if (!isTouch()) $('#sell-search').focus();
  }

  // ---- discount dialog ----
  let discType = 'pct';
  function openDiscount() {
    const d = cart.discount;
    setDiscType(d ? d.type : 'pct');
    $('#disc-input').value = d ? (d.type === 'pct' ? d.value : d.value / 100) : '';
    $('#disc-remove').classList.toggle('hidden', !d);
    openDlg('discount-dialog');
    $('#disc-input').focus();
  }
  function setDiscType(t) {
    discType = t;
    $$('#disc-seg button').forEach((b) => b.classList.toggle('active', b.dataset.type === t));
    $('#disc-prefix').textContent = t === 'pct' ? '%' : settings.currency;
    $('#disc-quick').innerHTML = (t === 'pct' ? [5, 10, 15, 20] : (C.cashNotes || []).slice(0, 4).map((n) => n / 10))
      .map((v) => `<button data-v="${v}">${t === 'pct' ? `${v}%` : money(v * 100)}</button>`).join('');
  }
  function applyDiscount() {
    const v = parseFloat($('#disc-input').value);
    if (!v || v <= 0) cart.discount = null;
    else if (discType === 'pct') {
      if (v > 100) return toast('Percent cannot exceed 100', 'err');
      cart.discount = { type: 'pct', value: r3(v) };
    } else {
      const c = toCents(v);
      if (c > cartTotals().subtotal) return toast('Discount is more than the subtotal', 'err');
      cart.discount = { type: 'amt', value: c };
    }
    closeDlg('discount-dialog');
    renderCart();
  }

  // ---- payment ----
  let payMethod = 'cash';
  function openPay() {
    if (!cart.lines.length) return;
    const t = cartTotals();
    $('#pay-due').textContent = money(t.total);
    $('#pay-cur').textContent = settings.currency;
    payMethod = C.paymentMethods[0].id;
    $('#pay-received').value = '';
    const opts = [{ label: 'Exact', v: t.total }];
    for (const n of C.cashNotes || []) {
      const v = Math.ceil(t.total / (n * 100)) * n * 100;
      if (v > t.total && !opts.some((o) => o.v === v)) opts.push({ label: money(v), v });
    }
    $('#quick-cash').innerHTML = opts.slice(0, 5).map((o) => `<button data-v="${o.v}">${esc(o.label)}</button>`).join('');
    renderPayMethods();
    openDlg('pay-dialog');
    if (payMethod === 'cash' && !isTouch()) $('#pay-received').focus();
  }
  function renderPayMethods() {
    $('#pay-methods').innerHTML = C.paymentMethods.map((m) => `<button class="pm ${m.id === payMethod ? 'active' : ''}" data-m="${m.id}">${icon(m.icon)}<span>${esc(m.label)}</span></button>`).join('');
    const cash = payMethod === 'cash';
    $('#pay-cash').classList.toggle('hidden', !cash);
    $('#pay-other').classList.toggle('hidden', cash);
    const m = methodOf(payMethod);
    $('#pay-other').innerHTML = `${icon(m.icon)}<p>Take <b>${money(cartTotals().total)}</b> by ${esc(m.label)} on your terminal, then confirm below.</p>`;
    updateChange();
  }
  function updateChange() {
    const total = cartTotals().total;
    const raw = $('#pay-received').value;
    const el = $('#pay-change');
    const row = $('#pay-change-row');
    row.classList.remove('short', 'good');
    let ok = true;
    if (payMethod === 'cash' && raw !== '') {
      const rc = toCents(raw);
      if (!(rc >= total)) { el.textContent = `Short by ${money(total - (rc || 0))}`; row.classList.add('short'); ok = false; }
      else { el.textContent = money(rc - total); row.classList.add('good'); }
    } else el.textContent = payMethod === 'cash' ? 'Exact amount' : '—';
    $('#pay-confirm').disabled = !ok;
  }
  function confirmPay() {
    const t = cartTotals();
    const raw = $('#pay-received').value;
    try {
      const sale = S.createSale({
        items: cart.lines.map(({ id, qty }) => ({ id, qty })),
        discount: t.discount,
        method: payMethod,
        paid: payMethod === 'cash' && raw !== '' ? toCents(raw) : null,
        cashier: user.name,
      });
      closeDlg('pay-dialog');
      resetCart();
      $('#order-panel').classList.remove('open');
      RENDER.sell();
      showReceipt(sale, true);
    } catch (e) { toast(e.message, 'err'); }
  }

  // ---- held orders ----
  function holdOrder() {
    if (!cart.lines.length) return;
    S.holdOrder({ items: cart.lines.map(({ id, qty }) => ({ id, qty })), discount: cart.discount, cashier: user.name });
    resetCart();
    renderCart(); renderGrid();
    toast('Order put on hold');
  }
  function openHeld() {
    const list = S.held();
    $('#held-list').innerHTML = list.length ? list.reverse().map((h) => {
      const names = h.items.map((i) => productById(i.id)).filter(Boolean);
      const total = h.items.reduce((s, i) => { const p = productById(i.id); return s + (p ? Math.round(p.price * i.qty) : 0); }, 0);
      return `<div class="held-row">
        <div class="held-icons">${names.slice(0, 3).map((p) => `<span>${esc(p.icon)}</span>`).join('')}</div>
        <div class="held-main"><b>${plural(h.items.length, 'item')} · ${money(total)}</b><small>${esc(names.map((p) => p.name).join(', ')).slice(0, 80)}</small><small>Held at ${fmtTime(h.at)} by ${esc(h.cashier)}</small></div>
        <button class="btn primary sm" data-resume="${h.id}">Resume</button>
        <button class="icon-btn sm" data-drop="${h.id}" aria-label="Discard">${icon('trash')}</button>
      </div>`;
    }).join('') : `<div class="empty-state">${icon('pause')}<p>No held orders</p><small>Use “Hold” to park an order and serve the next customer</small></div>`;
    openDlg('held-dialog');
  }
  async function resumeHeld(id) {
    if (cart.lines.length && !(await confirmBox({ title: 'Replace current order?', message: 'The current order will be put on hold so you can resume it later.', ok: 'Swap orders' }))) return;
    if (cart.lines.length) S.holdOrder({ items: cart.lines.map(({ id: i, qty }) => ({ id: i, qty })), discount: cart.discount, cashier: user.name });
    const h = S.takeHeld(id);
    if (!h) return;
    cart.lines = h.items.filter((i) => productById(i.id));
    cart.discount = h.discount || null;
    closeDlg('held-dialog');
    renderCart(); renderGrid();
    toast('Order resumed');
  }

  // ================= RECEIPT =================
  let viewingSale = null;
  function barcodeSvg(n) {
    const s = String(n).padStart(10, '0');
    let x = 0, bars = '';
    for (const ch of `9${s}9`) {
      const d = +ch;
      [1 + (d % 2), 1, 2 + (d % 3), 1, 1 + ((d >> 1) % 2), 2].forEach((w, i) => { if (i % 2 === 0) bars += `<rect x="${x}" width="${w}" height="30"/>`; x += w; });
    }
    return `<svg viewBox="0 0 ${x} 30" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
  }
  function receiptHTML(s) {
    const st = settings, m = methodOf(s.method);
    return `
      <div class="rc-head">
        <div class="rc-logo">${esc(st.logo)}</div>
        <strong>${esc(st.name)}</strong>
        ${st.address ? `<div>${esc(st.address)}</div>` : ''}
        ${st.phone ? `<div>Tel: ${esc(st.phone)}</div>` : ''}
      </div>
      <div class="rc-meta">
        <div><span>Receipt</span><span>#${s.id}</span></div>
        <div><span>Date</span><span>${new Date(s.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })} ${fmtTime(s.date)}</span></div>
        <div><span>Cashier</span><span>${esc(s.cashier)}</span></div>
      </div>
      <div class="rc-items">
        ${s.items.map((it) => `<div class="rc-item"><div>${esc(it.name)}</div><div class="rc-calc"><span>${qtyText(it.qty, it.unit)} × ${num(it.price)}</span><span>${num(it.total)}</span></div></div>`).join('')}
      </div>
      <div class="rc-totals">
        <div><span>Subtotal</span><span>${num(s.subtotal)}</span></div>
        ${s.discount ? `<div><span>Discount</span><span>−${num(s.discount)}</span></div>` : ''}
        ${s.tax ? `<div><span>${esc(st.taxLabel)}</span><span>${num(s.tax)}</span></div>` : ''}
        <div class="rc-grand"><span>TOTAL</span><span>${money(s.total)}</span></div>
        <div><span>Paid · ${esc(m.label)}</span><span>${num(s.paid)}</span></div>
        ${s.method === 'cash' ? `<div><span>Change</span><span>${num(s.change)}</span></div>` : ''}
      </div>
      ${s.status === 'refunded' ? '<div class="rc-refunded">REFUNDED</div>' : ''}
      ${st.receiptFooter ? `<div class="rc-foot">${esc(st.receiptFooter)}</div>` : ''}
      <div class="rc-barcode">${barcodeSvg(s.id)}</div>`;
  }
  function showReceipt(s, fresh = false) {
    viewingSale = s;
    $('#receipt').innerHTML = receiptHTML(s);
    $('#rc-success').classList.toggle('hidden', !fresh);
    $('#rc-success-sub').innerHTML = s.method === 'cash' && s.change
      ? `Give change: <b>${money(s.change)}</b>`
      : `${money(s.total)} paid by ${esc(methodOf(s.method).label)}`;
    $('#rc-new').textContent = fresh ? 'New sale' : 'Close';
    $('#rc-refund').classList.toggle('hidden', fresh || !C.features.refunds || !isAdmin() || s.status !== 'completed');
    openDlg('receipt-dialog');
    $('#rc-new').focus();
  }
  async function refundViewing() {
    const s = viewingSale;
    if (!(await confirmBox({ title: `Refund receipt #${s.id}?`, message: `${money(s.total)} will be marked as refunded and the items returned to stock.`, ok: 'Refund', danger: true }))) return;
    try {
      const updated = S.refundSale(s.id);
      toast(`Receipt #${s.id} refunded`);
      showReceipt(updated);
      RENDER[current]();
    } catch (e) { toast(e.message, 'err'); }
  }

  // ================= ORDERS =================
  let ordersRange = 'today';
  const RANGES = {
    today: () => [dayKey(), dayKey()],
    yesterday: () => [dayKey(addDays(-1)), dayKey(addDays(-1))],
    '7d': () => [dayKey(addDays(-6)), dayKey()],
    '30d': () => [dayKey(addDays(-29)), dayKey()],
  };
  function filteredOrders() {
    const [f, t] = RANGES[ordersRange]();
    const q = $('#orders-search').value.trim().toLowerCase().replace(/^#/, '');
    let list = S.sales(f, t);
    if (q) list = list.filter((s) => String(s.id).includes(q) || s.cashier.toLowerCase().includes(q) || s.items.some((i) => i.name.toLowerCase().includes(q)));
    return { list, f, t };
  }
  RENDER.orders = function () {
    $$('#orders-range button').forEach((b) => b.classList.toggle('active', b.dataset.range === ordersRange));
    const { list, f, t } = filteredOrders();
    const sum = S.summary(f, t);
    const stat = (label, value, sub = '') => `<div class="stat"><span>${label}</span><strong>${value}</strong>${sub ? `<small>${sub}</small>` : ''}</div>`;
    $('#orders-stats').innerHTML =
      stat('Revenue', money(sum.revenue)) +
      stat('Orders', sum.orders) +
      stat('Average order', money(sum.avg)) +
      stat('Refunds', money(sum.refunds.total), plural(sum.refunds.count, 'refund'));
    const shown = list.slice(0, 400);
    $('#orders-body').innerHTML = shown.map(orderRow).join('') +
      (list.length > shown.length ? `<tr><td colspan="7" class="empty-small">Showing the latest ${shown.length} of ${list.length} orders. Narrow the search to see more.</td></tr>` : '') ||
      `<tr><td colspan="7"><div class="empty-state">${icon('orders')}<p>No orders found</p><small>${ordersRange === 'today' ? 'Make a sale on the Sell screen and it will show up here' : 'Try a different date range'}</small></div></td></tr>`;
  };
  function exportOrders() {
    const { list, f, t } = filteredOrders();
    const rows = [['Receipt', 'Date', 'Time', 'Cashier', 'Items', 'Subtotal', 'Discount', 'Tax', 'Total', 'Payment', 'Status']];
    for (const s of list) rows.push([s.id, s.date.slice(0, 10), s.date.slice(11, 16), s.cashier, s.items.map((i) => `${i.name} x${i.qty}`).join('; '), num(s.subtotal), num(s.discount), num(s.tax), num(s.total), methodOf(s.method).label, s.status]);
    download(`orders_${f}_to_${t}.csv`, csv(rows), 'text/csv');
  }

  // ================= PRODUCTS =================
  let prodLowOnly = false;
  let prodCat = 'All';
  RENDER.products = function () {
    refreshProducts();
    const cats = S.categories();
    if (prodCat !== 'All' && !cats.includes(prodCat)) prodCat = 'All';
    $('#prod-cat').innerHTML = ['All', ...cats].map((c) => `<option value="${esc(c)}" ${c === prodCat ? 'selected' : ''}>${c === 'All' ? 'All categories' : esc(c)}</option>`).join('');
    $('#prod-low').classList.toggle('active', prodLowOnly);
    const q = $('#prod-search').value.trim().toLowerCase();
    const list = products.filter((p) => (!q || p.name.toLowerCase().includes(q) || p.barcode.includes(q)) && (prodCat === 'All' || p.category === prodCat) && (!prodLowOnly || p.stock <= p.low));

    const value = products.reduce((s, p) => s + Math.max(0, p.stock) * p.cost, 0);
    const lowN = products.filter((p) => p.stock > 0 && p.stock <= p.low).length;
    const outN = products.filter((p) => p.stock <= 0).length;
    const stat = (label, v, cls = '') => `<div class="stat ${cls}"><span>${label}</span><strong>${v}</strong></div>`;
    $('#prod-stats').innerHTML = stat('Products', products.length) + stat('Stock value (cost)', compact(value)) + stat('Low stock', lowN, lowN ? 'warn' : '') + stat('Out of stock', outN, outN ? 'bad' : '');

    $('#prod-body').innerHTML = list.map((p) => {
      const out = p.stock <= 0, low = !out && p.stock <= p.low;
      const margin = p.price ? Math.round(((p.price - p.cost) / p.price) * 100) : 0;
      return `<tr>
        <td><div class="prod-cell"><span class="prod-icon">${esc(p.icon)}</span><div><b>${esc(p.name)}</b><small>${esc(p.barcode) || '<span class="muted">No barcode</span>'}</small></div></div></td>
        <td class="hide-mobile"><span class="cat-pill">${esc(p.category)}</span></td>
        <td class="num"><b>${money(p.price)}</b>${p.unit !== 'pcs' ? `<small class="muted">/${p.unit}</small>` : ''}</td>
        <td class="num hide-mobile muted">${money(p.cost)}</td>
        <td class="num hide-mobile">${margin}%</td>
        <td><span class="stock-badge ${out ? 'out' : low ? 'low' : 'ok'}">${qtyText(p.stock, p.unit === 'pcs' ? 'pcs' : p.unit)}${p.unit === 'pcs' ? ' pcs' : ''}</span></td>
        <td class="row-actions">
          <button class="icon-btn sm" data-act="stock" data-id="${p.id}" title="Receive stock" aria-label="Receive stock">${icon('restock')}</button>
          <button class="icon-btn sm" data-act="edit" data-id="${p.id}" title="Edit" aria-label="Edit">${icon('edit')}</button>
          <button class="icon-btn sm danger" data-act="del" data-id="${p.id}" title="Delete" aria-label="Delete">${icon('trash')}</button>
        </td>
      </tr>`;
    }).join('') || `<tr><td colspan="7"><div class="empty-state">${icon('products')}<p>No products match</p></div></td></tr>`;
  };

  const EMOJIS = ['📦', '🍎', '🍌', '🥕', '🥔', '🧅', '🍅', '🥛', '🧀', '🥚', '🍞', '🥐', '🍚', '🥤', '☕', '🍫', '🍪', '🧴', '🧼', '💊'];
  let editingId = null;
  function openProduct(p = null) {
    const f = $('#product-form');
    const E = f.elements;
    f.reset();
    editingId = p ? p.id : null;
    $('#pd-title').textContent = p ? 'Edit product' : 'Add product';
    $('#pd-msg').textContent = '';
    $('#cat-list').innerHTML = S.categories().map((c) => `<option value="${esc(c)}">`).join('');
    $('#pd-icons').innerHTML = EMOJIS.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('');
    E.icon.value = p ? p.icon : '📦';
    if (p) {
      E.name.value = p.name; E.category.value = p.category; E.barcode.value = p.barcode; E.unit.value = p.unit;
      E.price.value = (p.price / 100).toFixed(2); E.cost.value = (p.cost / 100).toFixed(2);
      E.stock.value = p.stock; E.low.value = p.low;
    } else if (prodCat !== 'All') E.category.value = prodCat;
    updateMargin();
    openDlg('product-dialog');
    E.name.focus();
  }
  function updateMargin() {
    const E = $('#product-form').elements;
    const price = toCents(E.price.value), cost = toCents(E.cost.value);
    $('#pd-margin').textContent = price > 0 && cost >= 0 ? `Profit per ${E.unit.value === 'pcs' ? 'piece' : E.unit.value}: ${money(price - cost)} (${Math.round(((price - cost) / price) * 100)}% margin)` : '';
  }
  function saveProduct(e) {
    e.preventDefault();
    const E = $('#product-form').elements;
    try {
      const p = S.saveProduct({
        id: editingId, name: E.name.value, icon: E.icon.value, category: E.category.value, barcode: E.barcode.value,
        unit: E.unit.value, price: toCents(E.price.value), cost: toCents(E.cost.value) || 0,
        stock: parseFloat(E.stock.value) || 0, low: parseFloat(E.low.value) || 0,
      });
      closeDlg('product-dialog');
      toast(editingId ? `Updated ${p.name}` : `Added ${p.name}`);
      RENDER[current]();
    } catch (err) { $('#pd-msg').textContent = err.message; }
  }
  async function deleteProduct(id) {
    const p = productById(id) || S.products().find((x) => x.id === id);
    if (!p || !(await confirmBox({ title: `Delete ${p.name}?`, message: 'It will be removed from the catalog. Past receipts still show it.', ok: 'Delete', danger: true }))) return;
    S.deleteProduct(id);
    toast(`Deleted ${p.name}`);
    RENDER[current]();
  }
  let stockId = null;
  function openStock(id) {
    const p = S.products().find((x) => x.id === id);
    if (!p) return;
    stockId = id;
    $('#st-icon').textContent = p.icon;
    $('#st-title').textContent = p.name;
    $('#st-current').textContent = `Currently ${qtyText(p.stock, p.unit === 'pcs' ? 'pcs' : p.unit)}${p.unit === 'pcs' ? ' pcs' : ''} in stock`;
    $('#st-unit').textContent = p.unit;
    $('#st-input').value = '';
    $('#st-msg').textContent = '';
    $('#st-quick').innerHTML = [6, 12, 24, 50].map((q) => `<button type="button" data-q="${q}">+${q}</button>`).join('');
    openDlg('stock-dialog');
    $('#st-input').focus();
  }
  function saveStock(e) {
    e.preventDefault();
    try {
      const p = S.adjustStock(stockId, parseFloat($('#st-input').value));
      closeDlg('stock-dialog');
      toast(`${p.name}: now ${qtyText(p.stock, p.unit === 'pcs' ? 'pcs' : p.unit)} in stock`);
      RENDER[current]();
    } catch (err) { $('#st-msg').textContent = err.message; }
  }
  function exportProducts() {
    const rows = [['Name', 'Category', 'Barcode', 'Unit', 'Price', 'Cost', 'Stock', 'Low stock alert']];
    for (const p of S.products()) rows.push([p.name, p.category, p.barcode, p.unit, num(p.price), num(p.cost), p.stock, p.low]);
    download('products.csv', csv(rows), 'text/csv');
  }

  // ================= SETTINGS =================
  const SWATCHES = ['#15803d', '#0f766e', '#0369a1', '#2563eb', '#4f46e5', '#7c3aed', '#be185d', '#b91c1c', '#b45309', '#334155'];
  RENDER.settings = function () {
    const st = settings;
    const B = $('#business-form').elements;
    for (const k of ['name', 'tagline', 'logo', 'phone', 'address']) B[k].value = st[k] ?? '';
    const F = $('#sales-form').elements;
    for (const k of ['currency', 'taxRate', 'taxLabel', 'receiptFooter']) F[k].value = st[k] ?? '';
    $('#swatches').innerHTML = SWATCHES.map((c) => `<button class="swatch ${c.toLowerCase() === (st.accent || '').toLowerCase() ? 'active' : ''}" data-color="${c}" style="--c:${c}" aria-label="Colour ${c}"></button>`).join('') +
      `<label class="swatch custom" title="Custom colour" style="--c:${esc(st.accent)}"><input type="color" id="accent-input" value="${esc(st.accent)}"></label>`;
    $$('#theme-seg button').forEach((b) => b.classList.toggle('active', b.dataset.themeSet === st.theme));
    $('#preset-card').classList.toggle('hidden', !C.features.businessSwitcher);
    $('#presets').innerHTML = S.presets().map((p) => `
      <button class="preset ${p.key === st.preset ? 'active' : ''}" data-preset="${p.key}" style="--c:${p.accent}">
        <span class="preset-logo">${esc(p.logo)}</span>
        <span class="preset-text"><b>${esc(p.label)}</b><small>${esc(p.description)} · ${p.count} products</small></span>
        <span class="preset-state">${p.key === st.preset ? 'Current' : 'Load'}</span>
      </button>`).join('');
  };
  function saveSettingsFrom(form, keys) {
    const E = form.elements;
    const patch = {};
    for (const k of keys) patch[k] = E[k].value;
    try {
      S.saveSettings(patch);
      applyBranding();
      RENDER.settings();
      toast('Settings saved');
    } catch (e) { toast(e.message, 'err'); }
  }
  function setAccent(c) { S.saveSettings({ accent: c }); applyBranding(); RENDER.settings(); }
  function setTheme(t) { S.saveSettings({ theme: t }); applyBranding(); if (current === 'settings') RENDER.settings(); if (current === 'dashboard') RENDER.dashboard(); }
  async function loadPreset(key) {
    if (key === settings.preset) return;
    const p = S.presets().find((x) => x.key === key);
    if (!(await confirmBox({ title: `Switch to the ${p.label} demo?`, message: 'Products, sales and branding will be replaced with the sample data for this business type.', ok: `Load ${p.label}` }))) return;
    S.reset(key);
    afterDataChange(`${p.label} demo loaded`);
  }
  function afterDataChange(msg) {
    resetCart();
    activeCat = 'All'; prodCat = 'All';
    applyBranding();
    route();
    toast(msg);
  }
  async function resetDemo() {
    if (!(await confirmBox({ title: 'Reset demo data?', message: 'All your changes will be lost and the sample data will be restored.', ok: 'Reset', danger: true }))) return;
    S.reset(settings.preset);
    afterDataChange('Demo data restored');
  }

  // ================= wiring =================
  function wire() {
    $$('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));

    // lock screen
    $('#lock-users').addEventListener('click', (e) => {
      const b = e.target.closest('.lock-user');
      if (!b) return;
      pinUser = +b.dataset.i; pin = '';
      renderLock();
    });
    $('#keypad').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pressKey(b.dataset.key); });
    $('#btn-lock').addEventListener('click', showLock);
    $('#btn-lock-m').addEventListener('click', showLock);

    // dialogs: close buttons and backdrop clicks
    document.addEventListener('click', (e) => { const c = e.target.closest('[data-close]'); if (c) c.closest('dialog').close(); });
    $$('dialog').forEach((d) => d.addEventListener('mousedown', (e) => { if (e.target === d) d.close(); }));

    // top bar
    $('#btn-theme').addEventListener('click', () => setTheme(settings.theme === 'dark' ? 'light' : 'dark'));
    $('#btn-fullscreen').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.().catch(() => toast('Full screen is not available here', 'warn'));
    });
    $('#demo-banner').classList.toggle('hidden', !C.features.demoBanner);
    $('#banner-reset').addEventListener('click', resetDemo);
    window.addEventListener('hashchange', route);

    // dashboard
    $('#dash-range').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { dashRange = +b.dataset.range; RENDER.dashboard(); } });
    $('#low-stock').addEventListener('click', (e) => { const b = e.target.closest('[data-restock]'); if (b) openStock(+b.dataset.restock); });
    const openSaleRow = (e) => { const tr = e.target.closest('tr[data-sale]'); if (tr) showReceipt(S.sale(+tr.dataset.sale)); };
    $('#recent-orders').addEventListener('click', openSaleRow);
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (current === 'dashboard') RENDER.dashboard(); }, 200); });

    // sell: search & catalog
    const search = $('#sell-search');
    search.addEventListener('input', renderGrid);
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { search.value = ''; renderGrid(); }
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const q = search.value.trim();
      if (!q) return;
      const exact = products.find((p) => p.barcode && p.barcode === q);
      const list = exact ? [exact] : gridItems();
      if (list.length === 1) { search.value = ''; onTile(list[0].id); renderGrid(); }
      else if (!list.length) toast(`Nothing matches “${q}”`, 'err');
      else toast(`${list.length} matches. Tap one to add it.`, 'warn');
    });
    $('#cat-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { activeCat = b.dataset.cat; search.value = ''; renderChips(); renderGrid(); } });
    $('#product-grid').addEventListener('click', (e) => { const b = e.target.closest('.tile'); if (b) onTile(+b.dataset.id); });

    // sell: order lines
    $('#order-lines').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = +b.closest('.line').dataset.id;
      const l = cart.lines.find((x) => x.id === id);
      if (b.dataset.act === 'inc') addToCart(id, 1);
      if (b.dataset.act === 'dec') addToCart(id, -1);
      if (b.dataset.act === 'remove') { cart.lines = cart.lines.filter((x) => x.id !== id); renderCart(); renderGrid(); }
      if (b.dataset.act === 'weight') openQty(productById(id), l.qty);
    });
    $('#btn-discount').addEventListener('click', openDiscount);
    $('#btn-hold').addEventListener('click', holdOrder);
    $('#btn-held').addEventListener('click', openHeld);
    $('#btn-clear').addEventListener('click', async () => {
      if (await confirmBox({ title: 'Clear this order?', message: 'All items will be removed from the current order.', ok: 'Clear order', danger: true })) { resetCart(); renderCart(); renderGrid(); }
    });
    $('#btn-pay').addEventListener('click', openPay);
    $('#cart-fab').addEventListener('click', () => $('#order-panel').classList.add('open'));
    $('#btn-order-close').addEventListener('click', () => $('#order-panel').classList.remove('open'));
    $('#order-scrim').addEventListener('click', () => $('#order-panel').classList.remove('open'));

    // quantity dialog
    $('#qty-input').addEventListener('input', updateQtyPreview);
    $('#qty-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); confirmQty(); } });
    $('#qty-quick').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) { $('#qty-input').value = b.dataset.q; updateQtyPreview(); } });
    $('#qty-ok').addEventListener('click', confirmQty);

    // discount dialog
    $('#disc-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) { setDiscType(b.dataset.type); $('#disc-input').focus(); } });
    $('#disc-quick').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { $('#disc-input').value = b.dataset.v; applyDiscount(); } });
    $('#disc-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyDiscount(); } });
    $('#disc-apply').addEventListener('click', applyDiscount);
    $('#disc-remove').addEventListener('click', () => { cart.discount = null; closeDlg('discount-dialog'); renderCart(); });

    // payment dialog
    $('#pay-methods').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { payMethod = b.dataset.m; renderPayMethods(); } });
    $('#pay-received').addEventListener('input', updateChange);
    $('#pay-received').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!$('#pay-confirm').disabled) confirmPay(); } });
    $('#quick-cash').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { $('#pay-received').value = (+b.dataset.v / 100).toFixed(2); updateChange(); } });
    $('#pay-confirm').addEventListener('click', confirmPay);

    // receipt dialog
    $('#rc-print').addEventListener('click', () => window.print());
    $('#rc-new').addEventListener('click', () => closeDlg('receipt-dialog'));
    $('#rc-refund').addEventListener('click', refundViewing);
    $('#receipt-dialog').addEventListener('close', () => { if (current === 'sell' && !isTouch()) $('#sell-search').focus(); });

    // held dialog
    $('#held-list').addEventListener('click', (e) => {
      const r = e.target.closest('[data-resume]');
      const d = e.target.closest('[data-drop]');
      if (r) resumeHeld(+r.dataset.resume);
      if (d) { S.takeHeld(+d.dataset.drop); openHeld(); renderCart(); toast('Held order discarded'); }
    });

    // orders
    $('#orders-range').addEventListener('click', (e) => { const b = e.target.closest('[data-range]'); if (b) { ordersRange = b.dataset.range; RENDER.orders(); } });
    $('#orders-search').addEventListener('input', RENDER.orders);
    $('#orders-body').addEventListener('click', openSaleRow);
    $('#btn-export-orders').addEventListener('click', exportOrders);

    // products
    $('#prod-search').addEventListener('input', RENDER.products);
    $('#prod-cat').addEventListener('change', (e) => { prodCat = e.target.value; RENDER.products(); });
    $('#prod-low').addEventListener('click', () => { prodLowOnly = !prodLowOnly; RENDER.products(); });
    $('#btn-add-product').addEventListener('click', () => openProduct());
    $('#btn-export-products').addEventListener('click', exportProducts);
    $('#prod-body').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = +b.dataset.id;
      if (b.dataset.act === 'edit') openProduct(productById(id));
      if (b.dataset.act === 'del') deleteProduct(id);
      if (b.dataset.act === 'stock') openStock(id);
    });
    const pf = $('#product-form');
    pf.addEventListener('submit', saveProduct);
    pf.addEventListener('input', (e) => { if (['price', 'cost'].includes(e.target.name)) updateMargin(); });
    pf.elements.unit.addEventListener('change', updateMargin);
    pf.elements.barcode.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pf.elements.unit.focus(); } }); // scanners send Enter
    $('#pd-icons').addEventListener('click', (e) => { const b = e.target.closest('[data-emoji]'); if (b) pf.elements.icon.value = b.dataset.emoji; });
    $('#stock-form').addEventListener('submit', saveStock);
    $('#st-quick').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) $('#st-input').value = b.dataset.q; });

    // settings
    $('#business-form').addEventListener('submit', (e) => { e.preventDefault(); saveSettingsFrom(e.target, ['name', 'tagline', 'logo', 'phone', 'address']); });
    $('#sales-form').addEventListener('submit', (e) => { e.preventDefault(); saveSettingsFrom(e.target, ['currency', 'taxRate', 'taxLabel', 'receiptFooter']); });
    $('#swatches').addEventListener('click', (e) => { const b = e.target.closest('[data-color]'); if (b) setAccent(b.dataset.color); });
    $('#swatches').addEventListener('change', (e) => { if (e.target.id === 'accent-input') setAccent(e.target.value); });
    $('#theme-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-theme-set]'); if (b) setTheme(b.dataset.themeSet); });
    $('#presets').addEventListener('click', (e) => { const b = e.target.closest('[data-preset]'); if (b) loadPreset(b.dataset.preset); });
    $('#btn-export-data').addEventListener('click', () => download(`pos-backup-${dayKey()}.json`, S.exportData(), 'application/json'));
    $('#import-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try { S.importData(await file.text()); afterDataChange('Backup restored'); } catch (err) { toast(err.message, 'err'); }
    });
    $('#btn-reset-data').addEventListener('click', resetDemo);

    // keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (!$('#lock').classList.contains('hidden')) {
        if (/^\d$/.test(e.key)) pressKey(e.key);
        else if (e.key === 'Backspace') pressKey('del');
        else if (e.key === 'Escape') pressKey('clr');
        return;
      }
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'F2') { e.preventDefault(); if (current !== 'sell') location.hash = '#sell'; else $('#sell-search').focus(); }
      if (e.key === 'F9' && current === 'sell') { e.preventDefault(); openPay(); }
    });

    // clock
    const tick = () => { $('#clock').textContent = new Date().toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
    tick();
    setInterval(tick, 20000);
  }

  // ================= start =================
  S.init();
  applyBranding();
  wire();
  if (!C.features.login) login(0);
  else {
    const saved = session.get('pos-user');
    if (saved !== null && C.users[+saved]) login(+saved);
    else showLock();
  }
})();
