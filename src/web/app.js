// La página: landing → subir chat → ajustes → historias (vista previa) → pago → descargas.
// El chat se lee aquí, en el navegador. Al servidor solo van correo, código e idioma.

import { analyzeFile } from '../core/index.js?v=1796434867';
import { renderSlides } from '../render/slides.js?v=1796434867';
import { pickStone, jewelFor } from '../render/stones.js?v=1796434867';
import { renderBook, TRIM_MM, BLEED_MM } from '../render/book.js?v=1796434867';
import { MAX_PHOTOS, addPhotos, clearPhotos, loadPhotos, removePhoto, toDataUrls } from './photos.js?v=1796434867';
import { shortNames, formatters, copy } from '../render/copy.js?v=1796434867';
import { UI } from './i18n.js?v=1796434867';
import { FREE_SLIDES, PRICE, DEMO_PAYMENTS } from './config.js?v=1796434867';
import { createOrder, confirmOrder, checkCode, mountBoldButton, pickPhrases, recoverOrder } from './pay.js?v=1796434867';

const $ = (s) => document.querySelector(s);
const FONT_BASE = new URL('../../assets/fonts', import.meta.url).href;
const STORE = 'lw-session-v1'; // se guarda SOLO en este celular, para volver del pago
const STORE_DAYS = 7;

const state = {
  lang: (localStorage.getItem('lw-lang') || (navigator.language || 'es')).startsWith('en') ? 'en' : 'es',
  stats: null,
  rel: 'pareja',
  names: {},
  jokes: null, // lo que escribió la persona. Nunca palabras sugeridas por conteo.
  paid: false,
  orderId: null,
  index: 0,
};
const t = () => UI[state.lang];

// ---------- idioma ----------
// Fotos del libro: ¿ya se mostraron? (se declaran aquí arriba porque applyLang las usa)
let photosShown = false;
let photoUrls = [];

function applyLang() {
  document.documentElement.lang = state.lang;
  for (const el of document.querySelectorAll('[data-t]')) {
    const v = t()[el.dataset.t];
    if (typeof v === 'string') el.textContent = v;
  }
  // Textos con enlaces (fijos, escritos por nosotros, nunca datos del usuario).
  for (const el of document.querySelectorAll('[data-th]')) el.innerHTML = t()[el.dataset.th] || '';
  $('#lang').textContent = t().langName;
  if (photosShown) showPhotos();
  $('#how').innerHTML = t().how.map(([a, b]) => `<li><b>${a}</b><span class="muted">${b}</span></li>`).join('');
  $('#get').innerHTML = t().get.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('');
  if (state.stats) {
    buildSetup();
    if ($('#story').classList.contains('on')) showStory(state.index);
    showAmount();
  }
}
$('#lang').onclick = () => {
  state.lang = state.lang === 'es' ? 'en' : 'es';
  localStorage.setItem('lw-lang', state.lang);
  save();
  applyLang();
};

// ---------- navegación ----------
function go(id) {
  for (const v of document.querySelectorAll('.view')) v.classList.toggle('on', v.id === id);
  if (id !== 'story') stopTimer();
  window.scrollTo(0, 0);
}
for (const b of document.querySelectorAll('.go-upload')) b.onclick = () => go('upload');
for (const b of document.querySelectorAll('.go-pay')) b.onclick = () => openPay();

// ---------- guardar en el celular (sin el chat: solo las estadísticas) ----------
function save() {
  if (!state.stats) return;
  const data = { v: 1, at: Date.now(), lang: state.lang, stats: state.stats, rel: state.rel, names: state.names, jokes: state.jokes, dates: state.dates, paid: state.paid, orderId: state.orderId, phraseAsked: state.phraseAsked };
  try {
    localStorage.setItem(STORE, JSON.stringify(data));
  } catch {
    /* sin espacio: no pasa nada */
  }
}
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!d || Date.now() - d.at > STORE_DAYS * 864e5) return false;
    Object.assign(state, { stats: d.stats, rel: d.rel, names: d.names, jokes: d.jokes, dates: d.dates || {}, paid: d.paid, orderId: d.orderId, phraseAsked: !!d.phraseAsked });
    return true;
  } catch {
    return false;
  }
}

// ---------- subir ----------
const fileInput = $('#file');
const drop = $('#drop');
fileInput.onchange = () => fileInput.files[0] && handleFile(fileInput.files[0]);
drop.ondragover = (e) => (e.preventDefault(), drop.classList.add('over'));
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
};

async function handleFile(file) {
  const st = $('#uploadStatus');
  st.className = 'status';
  st.innerHTML = `<span class="spinner"></span>${t().reading}`;
  const r = await analyzeFile(file);
  fileInput.value = '';
  if (!r.ok) {
    st.className = 'status error';
    st.textContent = r.message[state.lang];
    return;
  }
  st.textContent = '';
  // Del chat solo se quedan las estadísticas; el texto completo se descarta aquí.
  // Si es el mismo chat que ya habían pagado, se conserva todo (no se pierde la compra).
  const key = (s) => (s?.participants || []).slice().sort().join('|');
  const same = state.paid && state.stats && key(state.stats) === key(r.stats);
  state.stats = r.stats;
  if (same) {
    save();
    buildSetup();
    go('story');
    showStory(0);
    return;
  }
  // Otro chat: las fotos de antes no son de esta historia.
  clearPhotos();
  photosShown = false;
  $('#thumbs').innerHTML = '';
  state.rel = r.stats.participants.length > 2 ? 'grupo' : 'pareja';
  state.names = {};
  state.jokes = null;
  state.dates = {};
  state.phraseAsked = false;
  state.paid = false;
  state.orderId = null;
  save();
  buildSetup();
  go('setup');
}

// ---------- ajustes ----------
function buildSetup() {
  const s = state.stats;
  // Hay notas de voz pero el zip no traía los audios: se sugiere exportar con archivos.
  // Solo para chats de iPhone: en Android exportar con archivos recorta el chat a los últimos ~10.000 mensajes.
  $('#voiceTip').hidden = !(s.media?.audio?.total > 0 && !s.voiceTime && s.platform === 'ios');
  $('#rel').innerHTML = Object.entries(t().rel)
    .map(([k, v]) => `<button type="button" data-rel="${k}" aria-pressed="${k === state.rel}">${v}</button>`)
    .join('');
  for (const b of $('#rel').querySelectorAll('button')) {
    b.onclick = () => {
      state.rel = b.dataset.rel;
      save();
      buildSetup();
    };
  }
  const short = shortNames(s.participants, state.names);
  $('#names').innerHTML = s.participants
    .map((p, i) => `<label><span>${escapeHtml(p)}</span><input type="text" data-p="${i}" value="${escapeHtml(short[p])}" maxlength="24"></label>`)
    .join('');
  for (const inp of $('#names').querySelectorAll('input')) {
    inp.oninput = () => {
      const p = s.participants[+inp.dataset.p];
      if (inp.value.trim()) state.names[p] = inp.value.trim();
      else delete state.names[p];
      save();
    };
  }
  // Fechas especiales (opcional, solo día y mes): con ellas se escoge su piedra.
  // El aniversario solo se pregunta a parejas.
  state.dates ||= {};
  const months = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 1).toLocaleDateString(state.lang === 'en' ? 'en-US' : 'es-CO', { month: 'long' }));
  const fill = (dSel, mSel, dk, mk) => {
    $(dSel).innerHTML = `<option value="">${t().day}</option>` + Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${state.dates[dk] === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('');
    $(mSel).innerHTML = `<option value="">${t().month}</option>` + months.map((m, i) => `<option value="${i + 1}"${state.dates[mk] === i + 1 ? ' selected' : ''}>${m}</option>`).join('');
    $(dSel).onchange = () => ((state.dates[dk] = +$(dSel).value || null), save());
    $(mSel).onchange = () => ((state.dates[mk] = +$(mSel).value || null), save());
  };
  fill('#birthD', '#birthM', 'bd', 'bm');
  fill('#annivD', '#annivM', 'ad', 'am');
  $('#annivRow').hidden = state.rel !== 'pareja';
  // Empieza vacío: no se sugieren palabras (contar palabras no reconoce una broma
  // y puede sacar marcas o nombres de otras personas).
  const jokes = state.jokes || [];
  $('#jokes').innerHTML = Array.from({ length: 2 }, (_, i) => `<input type="text" data-j="${i}" value="${escapeHtml(jokes[i] || '')}" maxlength="60" placeholder="${escapeHtml(i ? t().jokesPlaceholder2 : t().jokesPlaceholder)}" style="margin-bottom:8px">`).join('');
  for (const inp of $('#jokes').querySelectorAll('input')) {
    inp.oninput = () => {
      state.jokes = [...$('#jokes').querySelectorAll('input')].map((x) => x.value.trim()).filter(Boolean);
      save();
    };
  }
}
$('#toStory').onclick = () => {
  state.index = 0;
  go('story');
  showStory(0);
};

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/** Estadísticas con los ajustes de la persona (bromas editadas). */
function statsForRender() {
  const s = state.stats;
  // La historia "Solo nosotros entendemos" solo usa lo que escribieron o lo que eligió la IA.
  return { ...s, insideJokes: { ...s.insideJokes, picks: (state.jokes || []).map((text) => ({ text })) } };
}
function slides({ animate }) {
  return renderSlides(statsForRender(), {
    lang: state.lang,
    relationship: state.rel,
    fontBase: FONT_BASE,
    names: state.names,
    year: 2026,
    animate,
    stone: stoneNow(),
  });
}
/** La piedra: aniversario (pareja) > cumpleaños de su persona favorita > mes en que empezaron. */
function stoneNow() {
  const st = pickStone({ rel: state.rel, dates: state.dates || {}, firstDate: state.stats?.firstMessage?.date });
  if (!st) return null;
  // Foto real de MAVA: cadena o anillo (familia: siempre cadena; los demás varían por chat).
  const seed = (state.stats?.participants || []).join('|');
  const j = jewelFor(state.rel, st.month, seed);
  return { ...st, kind: j.kind, photo: new URL(`../../${j.path}`, import.meta.url).href };
}

// ---------- reproductor ----------
let timer = null;
let current = [];
const DURATION = 7000;

function stopTimer() {
  clearTimeout(timer);
  timer = null;
}
function fit() {
  const iframe = $('#frame iframe');
  if (iframe) iframe.style.transform = `scale(${$('#player').clientWidth / 1080})`;
}
window.addEventListener('resize', fit);

function showStory(i) {
  current = slides({ animate: true });
  const n = current.length;
  state.index = Math.max(0, Math.min(i, n - 1));
  const locked = !state.paid && state.index >= FREE_SLIDES;
  $('#bars').innerHTML = current
    .map((_, k) => `<i class="${k < state.index ? 'done' : k === state.index ? 'now' : ''}" style="--dur:${DURATION}ms"><b></b></i>`)
    .join('');
  const frame = $('#frame');
  frame.classList.toggle('blur', locked);
  frame.innerHTML = '';
  const iframe = document.createElement('iframe');
  // Sin "sandbox": la slide necesita cargar las tipografías del mismo sitio.
  // Su contenido lo generamos nosotros y todo texto del chat va escapado.
  iframe.setAttribute('title', current[state.index].id);
  iframe.srcdoc = current[state.index].html;
  frame.appendChild(iframe);
  fit();
  $('#locked').hidden = !locked;
  $('#lockedText').textContent = t().lockedText(Math.max(0, n - FREE_SLIDES));
  $('#unlockBar').hidden = state.paid;
  $('#downloads').hidden = !state.paid;
  if (state.paid && !photosShown) {
    photosShown = true;
    showPhotos();
  }
  stopTimer();
  if (!locked && state.index < n - 1) timer = setTimeout(() => showStory(state.index + 1), DURATION);
  if (locked) $('#bars').querySelector('.now')?.classList.replace('now', 'done');
}
$('#prev').onclick = () => showStory(state.index - 1);
$('#next').onclick = () => showStory(state.index + 1);

// ---------- pago ----------
let appliedCode = null;

function showAmount(c = appliedCode) {
  const full = `$${PRICE.cop.toLocaleString('es-CO')}`;
  if (c && c.valid) {
    $('#amount').innerHTML = c.amount === 0 ? `<s>${full}</s>$0` : `<s>${full}</s>$${c.amount.toLocaleString('es-CO')} <small>COP</small>`;
    $('#payBtn').textContent = c.amount === 0 ? t().payGift : t().payButton;
  } else {
    $('#amount').innerHTML = `${full} <small>COP</small>`;
    $('#payBtn').textContent = t().payButton;
  }
}
function openPay() {
  if (state.paid) return showStory(0);
  appliedCode = null;
  $('#boldBox').innerHTML = '';
  $('#payForm').hidden = false;
  $('#payStatus').textContent = '';
  $('#code').value = '';
  $('#testBadge').hidden = !DEMO_PAYMENTS;
  showAmount();
  go('pay');
}
// Pagar, o usar un código (p. ej. el que MAVA le da a quien compró una joya).
$('#payBtn').onclick = () => startPay(null);
$('#codeBtn').onclick = async () => {
  const code = $('#code').value.trim().toUpperCase();
  const st = $('#payStatus');
  if (!code) {
    $('#code').focus();
    return;
  }
  if (!formReady()) return;
  $('#codeBtn').disabled = true;
  st.className = 'status';
  st.innerHTML = '<span class="spinner"></span>';
  try {
    const c = await checkCode(code);
    if (!c.valid) {
      // ¿Ya lo usó con este mismo correo? Entonces se recupera su compra.
      const r = await recoverOrder({ email: $('#email').value.trim(), code });
      if (r?.orderId) return recovered(r.orderId);
      st.className = 'status error';
      st.textContent = t().codeBad;
      return;
    }
    appliedCode = { ...c, code };
    showAmount();
    st.textContent = t().codeOk(c.percent);
    await startPay(code);
  } catch {
    st.className = 'status error';
    st.textContent = t().genericError;
  } finally {
    $('#codeBtn').disabled = false;
  }
};
$('#code').onkeydown = (e) => e.key === 'Enter' && $('#codeBtn').click();

// Recuperar una compra (se borró lo guardado en el celular): solo con el correo.
$('#recoverBtn').onclick = async () => {
  const email = $('#email').value.trim();
  const st = $('#payStatus');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    st.className = 'status error';
    st.textContent = t().invalidEmail;
    $('#email').focus();
    return;
  }
  $('#recoverBtn').disabled = true;
  st.className = 'status';
  st.innerHTML = '<span class="spinner"></span>';
  try {
    const r = await recoverOrder({ email });
    if (r?.orderId) return recovered(r.orderId);
    st.className = 'status error';
    st.textContent = t().recoverNone;
  } catch {
    st.className = 'status error';
    st.textContent = t().genericError;
  } finally {
    $('#recoverBtn').disabled = false;
  }
};
function recovered(orderId) {
  const st = $('#payStatus');
  st.className = 'status';
  st.textContent = t().recoverOk;
  onPaid(orderId);
}

/** Correo válido y casilla de aceptación marcada. */
function formReady() {
  const email = $('#email').value.trim();
  const st = $('#payStatus');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    st.className = 'status error';
    st.textContent = t().invalidEmail;
    $('#email').focus();
    return false;
  }
  if (!$('#consent').checked) {
    st.className = 'status error';
    st.textContent = t().consentNeeded;
    $('#consent').focus();
    return false;
  }
  return true;
}

async function startPay(code) {
  const email = $('#email').value.trim();
  const st = $('#payStatus');
  if (!formReady()) return;
  $('#payBtn').disabled = true;
  if (!code) {
    st.className = 'status';
    st.innerHTML = '<span class="spinner"></span>';
  }
  try {
    const order = await createOrder({ email, code, lang: state.lang });
    state.orderId = order.orderId;
    save();
    st.textContent = '';
    if (order.free) {
      onPaid(order.orderId);
      return;
    }
    $('#testBadge').hidden = !order.testMode;
    $('#payForm').hidden = true;
    const back = new URL(location.href);
    back.search = '';
    back.hash = '';
    mountBoldButton($('#boldBox'), order, { redirectUrl: back.href, lang: state.lang });
    watchPayment(order.orderId);
  } catch (e) {
    st.className = 'status error';
    st.textContent = e.code === 'invalid_code' ? t().codeBad : t().genericError;
  } finally {
    $('#payBtn').disabled = false;
  }
}

/** Pago confirmado: se desbloquea todo. */
function onPaid(orderId) {
  state.paid = true;
  state.orderId = orderId;
  save();
  go('story');
  showStory(FREE_SLIDES);
  choosePhrase();
}

/**
 * Si dejaron vacío "lo que es solo de ustedes", la IA escoge su frase (una sola vez).
 * Solo viajan los nombres y como máximo 30 mensajes cortos que más repiten.
 */
async function choosePhrase() {
  const s = state.stats;
  if (!state.paid || !state.orderId || !s || state.jokes?.length || state.phraseAsked) return;
  const snippets = (s.insideJokes?.repeatedMessages || []).slice(0, 30).map((m) => ({ text: String(m.text).slice(0, 120), count: m.count }));
  if (!snippets.length) return;
  state.phraseAsked = true;
  save();
  try {
    const nm = shortNames(s.participants, state.names);
    const r = await pickPhrases({ orderId: state.orderId, lang: state.lang, rel: state.rel, people: s.participants.map((p) => nm[p]), snippets });
    if (!state.jokes?.length && r.jokes?.length) {
      state.jokes = r.jokes;
      save();
    }
  } catch {
    /* sin frase: esa historia simplemente no aparece */
  }
}

/**
 * Mientras la persona paga en la ventana de Bold, se le pregunta al servidor
 * cada pocos segundos si ya quedó pagado (hasta 20 minutos).
 */
let watching = null;
function watchPayment(orderId) {
  const started = Date.now();
  const id = Symbol();
  watching = id;
  const tick = async () => {
    if (watching !== id || state.paid || Date.now() - started > 20 * 60e3) return;
    try {
      const r = await confirmOrder(orderId);
      if (watching !== id) return;
      if (r.status === 'paid') {
        watching = null;
        paidNow(orderId);
        return;
      }
    } catch {
      /* se reintenta */
    }
    setTimeout(tick, 4000);
  };
  setTimeout(tick, 6000);
}

function paidNow(orderId) {
  if (state.paid) return;
  document.querySelectorAll('iframe[src*="bold.co"]').forEach((f) => f.closest('div[style]')?.remove?.());
  onPaid(orderId);
}

/**
 * Si quedó un pedido sin confirmar (p. ej. pagó en otra pestaña o en la app del
 * banco y Bold no la devolvió), se revisa al volver a esta pestaña o al abrir la
 * página otra vez, y si ya está pagado sigue directo a sus historias.
 */
let checkingPending = false;
async function checkPending() {
  if (state.paid || !state.orderId || !state.stats || checkingPending) return;
  checkingPending = true;
  try {
    const r = await confirmOrder(state.orderId);
    if (r.status === 'paid') paidNow(state.orderId);
  } catch {
    /* sin conexión: se intenta la próxima vez */
  } finally {
    checkingPending = false;
  }
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checkPending());
addEventListener('pageshow', () => checkPending());
addEventListener('focus', () => checkPending());

/** Al volver de Bold: ?bold-order-id=…&bold-tx-status=… */
async function handleReturn(params) {
  const orderId = params.get('bold-order-id');
  history.replaceState(null, '', location.pathname);
  if (!restore() || !state.stats) {
    go('pay');
    $('#payForm').hidden = true;
    $('#payStatus').className = 'status error';
    $('#payStatus').textContent = t().lostSession;
    return;
  }
  applyLang();
  go('pay');
  $('#payForm').hidden = true;
  const st = $('#payStatus');
  st.className = 'status';
  st.innerHTML = `<span class="spinner"></span>${t().checking}`;
  // El estado de la URL no es definitivo: se le pregunta al servidor (que le pregunta a Bold).
  for (let i = 0; i < 8; i++) {
    let r;
    try {
      r = await confirmOrder(orderId);
    } catch {
      r = { status: 'unknown' };
    }
    if (r.status === 'paid') {
      paidNow(orderId);
      return;
    }
    if (r.status === 'rejected') break;
    await new Promise((res) => setTimeout(res, 2500 + i * 1500));
  }
  const rejected = /reject|fail|declin/i.test(params.get('bold-tx-status') || '');
  st.className = 'status error';
  st.innerHTML = `${rejected ? t().rejected : t().pending}<br><button class="btn small" type="button" id="retryPay">${t().retry}</button>`;
  $('#retryPay').onclick = () => openPay();
}

// ---------- descargas (todo se genera aquí, en el celular) ----------
function busy(on, msg = '') {
  for (const b of $('#downloads').querySelectorAll('button')) b.disabled = on;
  $('#dlStatus').innerHTML = on ? `<span class="spinner"></span>${msg}` : msg;
}
const fileBase = () => (state.lang === 'en' ? 'love-wrapped' : 'love-wrapped');

// ---------- fotos para el libro (solo en este navegador) ----------
const thumbHtml = (p, url) =>
  `<div class="thumb" data-at="${p.at}"><img src="${url}" alt="" decoding="async"><button type="button" data-id="${escapeHtml(p.id)}" aria-label="${escapeHtml(t().photosRemove)}">×</button></div>`;
function wireThumb(el) {
  el.querySelector('button').onclick = async (e) => {
    await removePhoto(e.currentTarget.dataset.id);
    showPhotos();
  };
}
function photoControls(n, msg = '') {
  $('#photosAddText').textContent = n ? t().photosMore(n, MAX_PHOTOS) : t().photosAdd;
  $('#photosAdd').hidden = n >= MAX_PHOTOS;
  $('#photoInput').disabled = n >= MAX_PHOTOS;
  $('#photosStatus').className = 'status';
  $('#photosStatus').textContent = msg || (n ? t().photosCount(n, MAX_PHOTOS) : '');
}
async function showPhotos(msg = '') {
  const photos = await loadPhotos();
  photoUrls.forEach((u) => URL.revokeObjectURL(u));
  // La miniatura (pequeña) si existe; las fotos guardadas antes no la tienen.
  photoUrls = photos.map((p) => URL.createObjectURL(p.thumb || p.blob));
  $('#thumbs').innerHTML = photos.map((p, i) => thumbHtml(p, photoUrls[i])).join('');
  $('#thumbs').querySelectorAll('.thumb').forEach(wireThumb);
  photoControls(photos.length, msg);
}
$('#photoInput').onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  const st = $('#photosStatus');
  $('#photoInput').disabled = true;
  // Avance visible desde el primer momento; si una foto tarda, se dice en qué paso va
  // (así, si algo se traba en un celular, se sabe dónde).
  let done = 0;
  let total = files.length;
  let stage = '';
  let since = Date.now();
  const paint = () => {
    const slow = Date.now() - since > 8000 && stage ? ` (${t().photosStage[stage] || stage})` : '';
    st.className = 'status';
    st.innerHTML = `<span class="spinner"></span>${t().photosProgress(Math.min(done + 1, total), total)}${slow}`;
  };
  paint();
  const tick = setInterval(paint, 1000);
  try {
    const before = (await loadPhotos()).length;
    // Cada foto aparece apenas está lista (solo se agrega la nueva, no se redibujan todas).
    const r = await addPhotos(
      files,
      before,
      (photo, n, tot) => {
        done = n;
        total = tot;
        since = Date.now();
        stage = '';
        if (photo) {
          const url = URL.createObjectURL(photo.thumb || photo.blob);
          photoUrls.push(url);
          const holder = document.createElement('div');
          holder.innerHTML = thumbHtml(photo, url);
          const el = holder.firstElementChild;
          wireThumb(el);
          // En orden de selección aunque se procesen de a 2.
          const after = [...$('#thumbs').children].find((x) => +x.dataset.at > photo.at);
          $('#thumbs').insertBefore(el, after || null);
        }
        if (n < tot) paint();
      },
      (_, stg) => {
        if (stg !== stage) since = Date.now();
        stage = stg;
      },
    );
    clearInterval(tick);
    const notes = [];
    if (r.skipped) notes.push(t().photosSkipped(r.skipped));
    if (r.full) notes.push(t().photosFull(MAX_PHOTOS));
    photoControls($('#thumbs').children.length, notes.join(' '));
  } catch (err) {
    clearInterval(tick);
    console.error(err);
    await showPhotos(t().genericError);
  }
};


// ---------- guardar: historias + libro, y libro para imprenta ----------
// Se prepara todo primero (puede tardar) y luego se guarda con un toque nuevo:
// el iPhone solo deja compartir/guardar si el toque es reciente. Así se guardan
// las historias todas de una vez en Fotos, no una por una.
let ready = null; // { stories: [File], book: File|null, print: File|null }

function canShareFiles(files) {
  try {
    return !!(navigator.canShare && navigator.canShare({ files }));
  } catch {
    return false;
  }
}

async function buildStories(onStep) {
  const { slideToPng } = await import('./raster.js?v=1796434867');
  const list = slides({ animate: false });
  const files = [];
  for (let i = 0; i < list.length; i++) {
    onStep(t().preparingStory(i + 1, list.length));
    const png = await slideToPng(list[i].html, { baseUrl: location.href });
    files.push(new File([png], `${fileBase()}-${String(i + 1).padStart(2, '0')}.png`, { type: 'image/png' }));
  }
  return files;
}

async function buildBook(print, onStep) {
  const [{ bookToJpegs }, { jpegsToPdf }] = await Promise.all([import('./raster.js?v=1796434867'), import('./pdf.js?v=1796434867')]);
  const photos = await toDataUrls(await loadPhotos()).catch(() => []);
  const html = renderBook(statsForRender(), { lang: state.lang, relationship: state.rel, fontBase: FONT_BASE, names: state.names, print, photos });
  const pageMm = TRIM_MM + (print ? BLEED_MM * 2 : 0);
  const jpegs = await bookToJpegs(html, {
    pageMm,
    dpi: print ? 300 : 150,
    quality: print ? 0.92 : 0.85,
    baseUrl: location.href,
    onProgress: (x, y) => onStep(t().preparingPage(x, y)),
  });
  onStep('…');
  const pdf = await jpegsToPdf(jpegs, { pageMm, bleedMm: print ? BLEED_MM : 0, title: 'Love Wrapped by MAVA' });
  const name = `${fileBase()}-${print ? (state.lang === 'en' ? 'print' : 'imprenta') : state.lang === 'en' ? 'book' : 'libro'}.pdf`;
  return new File([pdf], name, { type: 'application/pdf' });
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function share(files) {
  try {
    await navigator.share({ files });
    return true;
  } catch (e) {
    if (e.name === 'AbortError') return true; // la persona cerró el menú
    return false;
  }
}

/** Muestra los botones para guardar lo que ya está listo (en celular). */
function showReady() {
  const box = $('#dlReady');
  const items = [];
  if (ready.stories?.length) items.push(['stories', t().saveStories(ready.stories.length)]);
  if (ready.book) items.push(['book', t().saveBook]);
  if (ready.print) items.push(['print', t().savePrint]);
  box.innerHTML = `<p class="ready-title">${escapeHtml(t().readyTitle)}</p>` + items.map(([k, label]) => `<button class="btn gold" type="button" data-save="${k}">${escapeHtml(label)}</button>`).join('');
  box.hidden = false;
  box.querySelectorAll('[data-save]').forEach((b) => (b.onclick = async () => {
    const k = b.dataset.save;
    const files = k === 'stories' ? ready.stories : [ready[k]];
    const ok = await share(files);
    if (!ok) files.forEach((f) => download(f, f.name)); // si el celular no deja compartir
    b.classList.remove('gold');
    b.textContent = `✓ ${b.textContent.replace(/^✓ /, '')}`;
  }));
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function prepareAndSave(kind) {
  if (!state.paid) return;
  $('#dlReady').hidden = true;
  try {
    ready = { stories: null, book: null, print: null };
    const step = (msg) => busy(true, msg);
    if (kind === 'all') {
      ready.stories = await buildStories(step);
      ready.book = await buildBook(false, step);
    } else {
      ready.print = await buildBook(true, step);
    }
    busy(false);
    const files = [...(ready.stories || []), ready.book, ready.print].filter(Boolean);
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && canShareFiles(files)) {
      showReady(); // celular: un toque para las historias y otro para el PDF
    } else if (files.length > 1) {
      // Computador: un solo .zip con todo.
      const { makeZip } = await import('./zipwrite.js?v=1796434867');
      download(await makeZip(files), `${fileBase()}.zip`);
      $('#dlStatus').textContent = t().savedZip;
    } else {
      download(files[0], files[0].name);
    }
  } catch (e) {
    console.error(e);
    busy(false, t().genericError);
  }
}
$('#dlAll').onclick = () => prepareAndSave('all');
$('#dlPrint').onclick = () => prepareAndSave('print');
$('#again').onclick = () => {
  localStorage.removeItem(STORE);
  clearPhotos();
  photosShown = false;
  ready = null;
  $('#dlReady').hidden = true;
  Object.assign(state, { stats: null, paid: false, orderId: null, jokes: null, dates: {}, names: {}, phraseAsked: false });
  go('upload');
};

// ---------- dentro de Instagram / Facebook / TikTok ----------
// Su navegador interno pierde el chat al salir a WhatsApp o al banco, y no deja
// guardar bien en Fotos. Se sugiere (sin obligar) abrir en Safari o Chrome.
function inAppBrowser() {
  const ua = navigator.userAgent || '';
  if (!/Instagram|FBAN|FBAV|FB_IAB|FBIOS|musical_ly|BytedanceWebview|TikTok/i.test(ua)) return null;
  return /iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Android/i.test(ua) ? 'android' : 'other';
}
function showInAppBanner() {
  const kind = inAppBrowser();
  if (!kind || sessionStorage.getItem('lw-inapp-ok')) return;
  const here = location.href.replace(/^https?:\/\//, '');
  $('#inappText').innerHTML = t().inAppText(kind);
  const open = $('#inappOpen');
  if (kind === 'ios') {
    open.href = `x-safari-https://${here}`;
    open.textContent = t().inAppSafari;
  } else if (kind === 'android') {
    open.href = `intent://${here}#Intent;scheme=https;package=com.android.chrome;end`;
    open.textContent = t().inAppChrome;
  } else open.hidden = true;
  $('#inapp').hidden = false;
  $('#inappClose').onclick = () => {
    sessionStorage.setItem('lw-inapp-ok', '1');
    $('#inapp').hidden = true;
  };
}
showInAppBanner();

// ---------- inicio ----------
applyLang();
const params = new URLSearchParams(location.search);
if (params.has('bold-order-id')) {
  handleReturn(params);
} else if (restore() && state.stats) {
  // Volvió a la página: se ofrece seguir donde iba.
  applyLang();
  if (state.paid) {
    go('story');
    showStory(0);
    choosePhrase();
  } else {
    checkPending();
  }
}
