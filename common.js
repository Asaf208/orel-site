// ===== הגדרה: כתובת השרת מ-Apps Script. הערך 'DEMO' מפעיל מצב דמו מקומי בדפדפן =====
const API = 'https://script.google.com/macros/s/AKfycbxyAfufZixQSNJb2E4lHKluFaidPWUYtOLdPeojYnUjvZy13U8_JtQSKlI13t25MY2v/exec';
const DEMO = API === 'DEMO';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STATUS_LABEL = { new: 'ממתינה לתשלום', paid: 'שולמה', delivered: 'נמסרה', cancelled: 'בוטלה' };
const SHOP = { menu: [], deliveryFee: 10, business: null, maxPunches: 10 };

// ===== אחסון עם הגנה: אם localStorage לא זמין, האתר ממשיך לעבוד =====
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

// ===== מצב כהה/בהיר =====
function applyTheme(t) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
}
applyTheme(store.get('theme'));
function toggleTheme() {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const cur = document.documentElement.dataset.theme || (dark ? 'dark' : 'light');
  const next = cur === 'dark' ? 'light' : 'dark';
  store.set('theme', next);
  applyTheme(next);
}

// ===== סל =====
function getCart() { try { return JSON.parse(store.get('cart')) || {}; } catch (e) { return {}; } }
function setCart(c) { store.set('cart', JSON.stringify(c)); }
function cartCount(c) { return Object.values(c).reduce((a, b) => a + b, 0); }
function cartLines(c) {
  return Object.entries(c).map(([id, qty]) => {
    const m = SHOP.menu.find(x => x.id === id);
    return m ? { id, qty, m, line: m.price * qty } : null;
  }).filter(Boolean);
}
function cartSubtotal(c) { return cartLines(c).reduce((s, l) => s + l.line, 0); }
function changeQty(id, d) {
  const c = getCart();
  c[id] = Math.max(0, (c[id] || 0) + d);
  if (!c[id]) delete c[id];
  setCart(c);
  renderHeader(window.PAGE || '');
  renderBar();
  if (typeof onCartChanged === 'function') onCartChanged();
}

// ===== תקשורת =====
async function apiGet(params) {
  if (DEMO) return demoCall(params, null);
  const r = await fetch(API + '?' + new URLSearchParams(params));
  return r.json();
}
async function apiPost(body) {
  if (DEMO) return demoCall({}, body);
  // בלי כותרות מיוחדות, כדי שהבקשה תישלח בלי בעיות CORS
  const r = await fetch(API, { method: 'POST', body: JSON.stringify(body) });
  return r.json();
}

// ===== הודעות וכפתורים =====
function show(id, text, ok) {
  const el = $(id);
  if (!el) return;
  el.className = 'msg ' + (ok ? 'ok' : 'err');
  el.textContent = text;
}
function showList(id, items) {
  const el = $(id);
  if (!el) return;
  el.className = 'msg err';
  el.innerHTML = `<ul>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
}
// מונע לחיצה כפולה: הכפתור מושבת ומציג טקסט זמני עד לסיום הפעולה
async function withBusy(btn, busyLabel, fn) {
  if (btn.disabled) return;
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = busyLabel;
  try { return await fn(); }
  finally { btn.disabled = false; btn.textContent = old; }
}

// ===== ולידציה =====
function validEmail(v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v || '').trim()); }
function validContact(v) {
  v = String(v || '').trim();
  if (v.includes('@')) return validEmail(v);
  return v.replace(/[^0-9]/g, '').length >= 9 && /^[0-9+\-\s()]+$/.test(v);
}

// ===== תצוגה =====
function hueOf(id) { return 330 + ([...id].reduce((a, c) => a + c.charCodeAt(0), 0) * 37 % 60); }
function productMedia(m) {
  return m.img
    ? `<img src="${esc(m.img)}" alt="${esc(m.name)}" loading="lazy">`
    : `<span aria-hidden="true">${esc(m.icon || '🍰')}</span>`;
}
// mode: 'show' = תצוגת תפריט בלבד, 'order' = עם כפתורי כמות
function productCard(m, qty, mode) {
  const allergens = m.allergens && m.allergens.length
    ? `<p class="small">אלרגנים: ${m.allergens.map(esc).join(', ')}</p>` : '';
  const tags = (m.tags || []).map(t => `<span class="badge">${esc(t)}</span>`).join('');
  const foot = mode === 'order'
    ? `<div class="qty">
         <button class="ghost" onclick="changeQty('${m.id}',-1)" aria-label="הפחתה: ${esc(m.name)}">−</button>
         <span aria-live="polite">${qty || 0}</span>
         <button onclick="changeQty('${m.id}',1)" aria-label="הוספה: ${esc(m.name)}">+</button>
       </div>`
    : `<a class="btn small-btn" href="shop.html">להזמנה</a>`;
  return `<article class="dish">
    <div class="dish-top${m.img ? ' has-img' : ''}" style="--h:${hueOf(m.id)}">${productMedia(m)}</div>
    <div class="dish-body">
      <h3>${esc(m.name)}</h3>
      <p class="small">${esc(m.desc || '')}</p>
      ${allergens}
      <div class="tags">${tags}</div>
      <div class="dish-foot"><b>${m.variable ? 'לפי בקשה' : m.price + ' ₪'}</b>${foot}</div>
    </div>
  </article>`;
}

// ===== כותרת, פס סל ופוטר (מוזרקים לכל עמוד) =====
function renderHeader(active) {
  const h = $('hdr');
  if (!h) return;
  const n = cartCount(getCart());
  const links = [
    ['index.html', 'דף הבית', 'home'],
    ['menu.html', 'תפריט קינוחים', 'menu'],
    ['shop.html', 'הזמנה', 'shop'],
    ['cart.html', 'הסל (' + n + ')', 'cart'],
    ['account.html', 'אזור אישי', 'account']
  ];
  h.innerHTML = `<div class="topbar">
      <a class="brand" href="index.html"><img class="logo" src="img/logo.jpg" alt=""><span class="brand-text"><span class="brand-name">OREL PROTEIN DESSERTS</span><span class="brand-sub">קינוחי בריאות</span></span></a>
      <nav class="nav" aria-label="ניווט">${links.map(([u, t, k]) =>
        `<a href="${u}" class="${active === k ? 'on' : ''}">${t}</a>`).join('')}</nav>
      <button id="themeBtn" type="button" aria-label="החלפת מצב כהה/בהיר" title="מצב כהה/בהיר">🌓</button>
    </div>`;
  $('themeBtn').onclick = toggleTheme;
}
function renderBar() {
  const bar = $('bar');
  if (!bar) return;
  const c = getCart();
  const n = cartCount(c);
  if (!n) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
  bar.classList.remove('hidden');
  bar.innerHTML = `<span>${n} פריטים · ${cartSubtotal(c)} ₪ לפני משלוח</span>
    <div class="bar-btns">
      <a class="btn ghost" href="cart.html">עבור לסל</a>
      <a class="btn" href="checkout.html">שלם עכשיו</a>
    </div>`;
}
function renderFooter() {
  const f = $('ftr');
  if (!f) return;
  const b = SHOP.business || {};
  f.innerHTML = `<div class="biz">
      <b>${esc(b.name || 'קינוחי בריאות')}</b><br>
      ${esc(b.legalName || '')} · ${esc(b.id || '')}<br>
      טלפון: ${esc(b.phone || '')} · אימייל: ${esc(b.email || '')}<br>
      כתובת: ${esc(b.address || '')}
    </div>
    <details><summary>משלוחים ואיסוף עצמי</summary>
      <p>אפשר לבחור איסוף עצמי או משלוח בעמוד התשלום. עלות המשלוח מוצגת לפני אישור ההזמנה. אזורי המשלוח והזמנים ייקבעו על ידי העסק.</p></details>
    <details><summary>ביטול והחזרים</summary>
      <p>הזמנה ניתנת לביטול לפני שהחלה הכנתה, בפנייה לעסק. מוצר טרי שנמסר אינו ניתן להחזרה, אלא במקרה של פגם. מדיניות זו תותאם לחוק הגנת הצרכן לפני פרסום.</p></details>
    <details><summary>תנאי שימוש</summary>
      <p>ההזמנה מחייבת לאחר אישור התשלום על ידי העסק. מחירי המוצרים כוללים מע"מ. העסק רשאי לעדכן תפריט ומחירים, ללא השפעה על הזמנות שכבר אושרו.</p></details>
    <details><summary>פרטיות</summary>
      <p>אנו שומרים שם, אימייל, טלפון, כתובת משלוח והיסטוריית הזמנות, כדי לבצע את ההזמנות ולנהל את הכרטיסייה. הפרטים לא נמכרים לצדדים שלישיים. לבקשת עיון או מחיקה פנו לעסק.</p></details>
    <p class="small">הטקסטים בתחתית העמוד הם טיוטה כללית. יש לאשר אותם מול יועץ משפטי לפני פרסום.</p>`;
}

// ===== אתחול משותף לכל עמוד =====
async function boot(page) {
  window.PAGE = page;
  if (DEMO) {
    const d = $('demoBar');
    if (d) { d.classList.remove('hidden'); d.textContent = 'מצב דמו: הנתונים נשמרים בדפדפן הזה בלבד. הסיסמה לניהול: 1234. בדמו הקוד לכניסה מוצג על המסך.'; }
  } else if (API.startsWith('PASTE')) {
    document.body.insertAdjacentHTML('afterbegin', '<div class="msg err">חסרה כתובת שרת בקובץ common.js</div>');
  }
  renderHeader(page);
  renderFooter();
  renderBar();
  try {
    const r = await apiGet({ action: 'menu' });
    SHOP.menu = r.menu || [];
    SHOP.deliveryFee = r.deliveryFee || 0;
    SHOP.business = r.business || null;
  } catch (e) { SHOP.menu = []; }
  renderHeader(page);
  renderFooter();
  renderBar();
}

// ===== קישור תשלום בביט =====
async function requestPayment(orderId, target) {
  const r = await apiPost({ action: 'payment_link', orderId });
  if (!r.ok) return show(target, r.error, false);
  let html = `<p>סכום לתשלום: <b>${esc(r.amount)} ₪</b> · אסמכתא: <span class="coupon-code">${esc(r.ref)}</span></p>`;
  if (r.url) html += `<p><a class="btn full" href="${esc(r.url)}" target="_blank" rel="noopener">תשלום בביט</a></p>`;
  else if (r.instructions) html += `<p class="small">${esc(r.instructions)}</p>`;
  $(target).innerHTML = `<div class="coupon-box">${html}</div>`;
}

// =====================================================================
// ===== מצב דמו: שרת מדומה בדפדפן. פעיל רק כש-API === 'DEMO' =========
// =====================================================================
const DEMO_MENU = [
  { id: 'd1', name: 'בראוניז', icon: '🍫', img: 'img/brownie-nutella.jpg', desc: 'לא מכיל גלוטן', tags: ['ללא גלוטן'], price: 40, allergens: ['ביצה'] },
  { id: 'd2', name: 'עוגיות נוטלה', icon: '🍪', img: 'img/cookies-chocolate.jpg', desc: 'לא מכיל גלוטן', tags: ['ללא גלוטן'], price: 50, allergens: ['ביצה'] },
  { id: 'd3', name: 'כדורי שוקולד', icon: '🥥', img: 'img/chocolate-balls.jpg', desc: 'אפשרות ללא גלוטן. לגבי הציפוי אפשר לבחור ציפוי שבבי קוקוס, סוכריות או מעורב.', tags: ['אפשרות ללא גלוטן'], price: 60, allergens: ['[לאשר מול המתכון]'] },
  { id: 'd4', name: 'מאפינס', icon: '🧁', img: 'img/muffins.jpg', desc: 'מאפינס במגוון ממרחים ותוספות. מומלץ לפנות אלינו לגבי האופציות. לא מכיל גלוטן', tags: ['ללא גלוטן'], price: 60, allergens: ['שקדים', 'ביצה'] },
  { id: 'd5', name: 'מארז טעימות', icon: '🎁', img: 'img/tasting-box.jpg', desc: 'מארז מעורב מקינוחי התפריט לפי בקשתכם. המחיר נקבע לאחר אישור העסק. יש לפרט בהערות אילו קינוחים תרצו', tags: [], price: 0, variable: true, allergens: ['[לאשר מול המתכון]'] }
];
const DEMO_PW = '1234';
const DEMO_BUSINESS = { name: 'OREL PROTEIN DESSERTS', legalName: '[שם משפטי של העסק]', id: '[מספר עוסק / ח.פ]', phone: '0587787271', email: '[אימייל ליצירת קשר]', address: '[כתובת העסק, אם יש]' };
const DAY = 24 * 60 * 60 * 1000;

function dbLoad() {
  let db;
  try { db = JSON.parse(store.get('punch-demo-v1')); } catch (e) { db = null; }
  db = db || { orders: [], cards: {} };
  db.logins = db.logins || {}; db.sessions = db.sessions || {};
  return db;
}
function dbSave(db) { store.set('punch-demo-v1', JSON.stringify(db)); }
function normC(s) { s = String(s || '').trim().toLowerCase(); return s.includes('@') ? s : s.replace(/[^0-9]/g, ''); }
function refresh(card) {
  if (card && card.couponStatus === 'active' && card.couponExpires && Date.now() > card.couponExpires) {
    card.couponStatus = 'expired'; card.cardStatus = 'active'; card.punches = 0;
  }
}
function view(card, pending) {
  const hasC = !!card && card.cardStatus === 'reward' && card.couponStatus === 'active';
  return {
    punches: card ? card.punches : 0, maxPunches: 10,
    cardStatus: card ? card.cardStatus : 'active',
    coupon: hasC ? { code: card.couponCode, expiresAt: card.couponExpires } : null,
    couponPending: !!card && card.couponStatus === 'reserved', pendingOrders: pending || 0
  };
}
function demoJoin(db, b) {
  const name = String(b.name || '').trim(), contact = normC(b.contact);
  if (!name || !contact) return { ok: false, error: 'נא למלא שם ואימייל או טלפון' };
  let card = db.cards[contact];
  if (card) { refresh(card); return Object.assign({ ok: true, joined: false, member: true }, view(card)); }
  card = { name, punches: 0, cardStatus: 'active', couponCode: '', couponStatus: '', couponExpires: '', couponOrderId: '' };
  db.cards[contact] = card;
  return Object.assign({ ok: true, joined: true, member: true }, view(card));
}
function demoOrder(db, b) {
  const name = String(b.name || '').trim(), contact = normC(b.contact);
  if (!name || !contact) return { ok: false, error: 'נא למלא שם ואימייל או טלפון' };
  if (!Array.isArray(b.items) || !b.items.length) return { ok: false, error: 'הסל ריק' };
  let subtotal = 0; let hasVar = false; const parts = [];
  for (const it of b.items) {
    const m = DEMO_MENU.find(x => x.id === it.id);
    const q = Math.floor(Number(it.qty));
    if (!m || !(q >= 1 && q <= 20)) return { ok: false, error: 'פריט לא חוקי בהזמנה' };
    if (m.variable) hasVar = true; subtotal += m.price * q; parts.push(m.name + ' x' + q);
  }
  const fulfillment = b.fulfillment === 'delivery' ? 'delivery' : 'pickup';
  const address = String(b.address || '').trim();
  if (fulfillment === 'delivery' && address.length < 5) return { ok: false, error: 'נא להזין כתובת למשלוח בקרית מלאכי' };
  const pickupCity = String(b.pickupCity || '').trim();
  if (fulfillment === 'pickup' && !['קרית מלאכי', 'נתניה'].includes(pickupCity)) return { ok: false, error: 'נא לבחור מקום איסוף: קרית מלאכי או נתניה' };
  let card = db.cards[contact];
  if (card) refresh(card);
  const typed = String(b.couponCode || '').trim().toUpperCase();
  let discount = 0, couponCode = '';
  if (typed) {
    if (!card || card.cardStatus !== 'reward' || card.couponStatus !== 'active' || String(card.couponCode).toUpperCase() !== typed) {
      const reserved = !!card && card.couponStatus === 'reserved';
      return { ok: false, error: reserved ? 'הקופון משויך להזמנה פתוחה אחרת' : 'קוד הקופון לא תקף או שכבר נוצל' };
    }
    discount = Math.round(subtotal * 30) / 100; couponCode = card.couponCode;
  }
  const fee = fulfillment === 'delivery' ? SHOP.deliveryFee : 0;
  const total = Math.round((subtotal - discount + fee) * 100) / 100;
  if (hasVar && !String(b.notes || '').trim()) return { ok: false, error: 'במארז טעימות יש לפרט בהערות אילו קינוחים תרצו' };
  const orderId = 'O' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
  db.orders.push({ orderId, createdAt: new Date().toISOString(), name, contact,
    items: parts.join(', ') + (fee ? ' + משלוח' : '') + (hasVar ? ' [מחיר ייקבע]' : ''), subtotal, discount, total, couponCode, status: 'new', punched: false,
    fulfillment, address: fulfillment === 'delivery' ? address : 'איסוף מ' + pickupCity, notes: String(b.notes || '').trim() });
  if (!card) {
    card = { name, punches: 0, cardStatus: 'active', couponCode: '', couponStatus: '', couponExpires: '', couponOrderId: '' };
    db.cards[contact] = card;
  }
  if (couponCode) { card.couponStatus = 'reserved'; card.couponOrderId = orderId; }
  return { ok: true, orderId, subtotal, discount, total };
}
function demoSetStatus(db, b) {
  const o = db.orders.find(x => x.orderId === b.orderId);
  if (!o) return { ok: false, error: 'הזמנה לא נמצאה' };
  const card = db.cards[normC(o.contact)];
  const cur = o.status, nx = b.status;
  if (cur === 'new' && nx === 'paid' && String(o.items).indexOf('[מחיר ייקבע]') >= 0) return { ok: false, error: 'יש לקבוע מחיר למארז לפני סימון כשולמה' };
  if (cur === 'new' && nx === 'paid') {
    if (!card) return { ok: false, error: 'כרטיסייה לא נמצאה' };
    refresh(card);
    if (o.couponCode) {
      if (card.couponStatus === 'reserved' && card.couponOrderId === o.orderId) {
        card.couponStatus = 'used'; card.couponOrderId = ''; card.punches = 0; card.cardStatus = 'active';
      }
    } else if (card.cardStatus === 'active') {
      card.punches = Number(card.punches) + 1; o.punched = true;
      if (card.punches >= 10) {
        card.cardStatus = 'reward';
        card.couponCode = 'SWEET-' + Math.random().toString(36).slice(2, 8).toUpperCase();
        card.couponStatus = 'active'; card.couponExpires = Date.now() + 60 * DAY; card.couponOrderId = '';
      }
    }
  } else if (cur === 'new' && nx === 'cancelled') {
    if (card && o.couponCode && card.couponStatus === 'reserved' && card.couponOrderId === o.orderId) {
      card.couponStatus = 'active'; card.couponOrderId = '';
    }
  } else if (cur === 'paid' && nx === 'delivered') {
    // רק עדכון סטטוס
  } else {
    return { ok: false, error: 'מעבר סטטוס לא חוקי' };
  }
  o.status = nx;
  return { ok: true };
}
function demoSetPrice(db, b) {
  const o = db.orders.find(x => x.orderId === b.orderId);
  if (!o) return { ok: false, error: 'הזמנה לא נמצאה' };
  const amount = Math.round(Number(b.total) * 100) / 100;
  if (!(amount > 0)) return { ok: false, error: 'נא להזין מחיר גדול מ-0' };
  o.total = amount;
  o.items = String(o.items).replace(' [מחיר ייקבע]', '');
  return { ok: true };
}
function demoPaymentLink(db, b) {
  const o = db.orders.find(x => x.orderId === b.orderId);
  if (!o) return { ok: false, error: 'הזמנה לא נמצאה' };
  if (o.status !== 'new') return { ok: false, error: 'ההזמנה כבר לא ממתינה לתשלום' };
  if (String(o.items).indexOf('[מחיר ייקבע]') >= 0) return { ok: false, error: 'מחיר המארז עדיין לא נקבע. העסק יעדכן בקרוב' };
  return { ok: true, amount: o.total, ref: o.orderId,
    instructions: 'מצב דמו: בפועל הלקוח יועבר לביט עם הסכום ' + o.total + ' ₪ ועם האסמכתא ' + o.orderId + '. בדמו אין מעבר אמיתי לביט.' };
}
function demoLoginRequest(db, b) {
  const contact = normC(b.contact);
  if (!validEmail(contact)) return { ok: false, error: 'נא להזין כתובת אימייל. הכניסה לאזור האישי מתבצעת באימייל בלבד' };
  const msg = { ok: true, message: 'אם קיימת כרטיסייה לכתובת הזו, נשלח אליה קוד כניסה במייל.' };
  if (db.cards[contact]) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    db.logins[contact] = { code, expires: Date.now() + 10 * 60 * 1000, attempts: 0 };
    msg.demoCode = code;
  }
  return msg;
}
function demoLoginVerify(db, b) {
  const contact = normC(b.contact), code = String(b.code || '').trim();
  const l = db.logins[contact];
  if (!l || !l.code) return { ok: false, error: 'הקוד לא תקף. בקשו קוד חדש' };
  if (l.attempts >= 5) return { ok: false, error: 'יותר מדי ניסיונות. בקשו קוד חדש' };
  if (Date.now() > l.expires) return { ok: false, error: 'הקוד פג תוקף. בקשו קוד חדש' };
  if (l.code !== code) { l.attempts++; return { ok: false, error: 'קוד שגוי' }; }
  delete db.logins[contact];
  const token = 'T' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  db.sessions[token] = { contact, expires: Date.now() + 7 * DAY };
  return { ok: true, token };
}
function demoAccount(db, b) {
  const s = db.sessions[b.token];
  if (!s || Date.now() > s.expires) return { ok: false, error: 'פג תוקף ההתחברות. התחברו שוב', expired: true };
  const card = db.cards[s.contact];
  if (card) refresh(card);
  const orders = db.orders.filter(o => o.contact === s.contact).slice().reverse()
    .map(o => ({ orderId: o.orderId, createdAt: o.createdAt, items: o.items, total: o.total, discount: o.discount, status: o.status }));
  const pending = orders.filter(o => o.status === 'new').length;
  return Object.assign({ ok: true, name: card ? card.name : '', member: !!card, pendingOrders: pending }, view(card, pending), { orders });
}
function demoCall(params, body) {
  const db = dbLoad();
  const act = body ? body.action : params.action;
  const adminOK = !!body && body.password === DEMO_PW;
  let res;
  if (act === 'menu') res = { ok: true, menu: DEMO_MENU, maxPunches: 10, couponPercent: 30, couponDays: 60, deliveryFee: 10, business: DEMO_BUSINESS };
  else if (act === 'join') res = demoJoin(db, body);
  else if (act === 'order') res = demoOrder(db, body);
  else if (act === 'order_status') {
    const o = db.orders.find(x => x.orderId === body.orderId);
    res = o ? { ok: true, orderId: o.orderId, status: o.status, total: o.total, pendingPrice: String(o.items).indexOf('[מחיר ייקבע]') >= 0 } : { ok: false, error: 'הזמנה לא נמצאה' };
  }
  else if (act === 'payment_link') res = demoPaymentLink(db, body);
  else if (act === 'login_request') res = demoLoginRequest(db, body);
  else if (act === 'login_verify') res = demoLoginVerify(db, body);
  else if (act === 'account') res = demoAccount(db, body);
  else if (act === 'logout') { delete db.sessions[body.token]; res = { ok: true }; }
  else if (act === 'admin_orders') res = adminOK
    ? { ok: true, orders: db.orders.slice().reverse().map(o => ({ orderId: o.orderId, name: o.name, contact: o.contact,
        items: o.items, total: o.total, status: o.status, couponCode: o.couponCode })) }
    : { ok: false, error: 'סיסמה שגויה' };
  else if (act === 'admin_set_price') res = adminOK ? demoSetPrice(db, body) : { ok: false, error: 'סיסמה שגויה' };
  else if (act === 'admin_set_status') res = adminOK ? demoSetStatus(db, body) : { ok: false, error: 'סיסמה שגויה' };
  else res = { ok: false, error: 'פעולה לא מוכרת' };
  dbSave(db);
  return res;
}
