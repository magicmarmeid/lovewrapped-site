// Pago: el navegador le pide la orden al servidor (Supabase), que calcula el
// precio y la firma de integridad con la llave secreta de Bold (que nunca
// llega al navegador). Luego se muestra el botón de Bold.
// Al servidor solo viajan: correo, código, idioma. Nunca el chat.

import { SUPABASE_URL, SUPABASE_ANON_KEY, DEMO_PAYMENTS, PRICE } from './config.js?v=1796482368';

const BOLD_LIBRARY = 'https://checkout.bold.co/library/boldPaymentButton.js';

async function call(fn, body) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { code: data.error });
  return data;
}

/** Revisa un código sin crear la orden: { valid, percent, amount } */
export async function checkCode(code) {
  if (DEMO_PAYMENTS) {
    const c = code.trim().toUpperCase();
    if (c === 'REGALO100') return { valid: true, percent: 100, amount: 0 };
    if (c === 'CARO10') return { valid: true, percent: 10, amount: Math.round((PRICE.cop * 0.9) / 100) * 100 };
    return { valid: false };
  }
  return call('create-order', { code, dryRun: true });
}

/**
 * Recupera una compra ya pagada con ese correo (y código, si lo da).
 * Devuelve { free: true, recovered: true, orderId } o null si no hay.
 */
export async function recoverOrder({ email, code }) {
  if (DEMO_PAYMENTS) return null;
  try {
    return await call('create-order', { email, code: code || undefined, recover: true });
  } catch (e) {
    if (e.code === 'not_found') return null;
    throw e;
  }
}

/**
 * Crea la orden. Devuelve:
 *   { free: true, orderId }                         (código de regalo 100%)
 *   { orderId, amount, currency, signature, apiKey, description, testMode }
 */
export async function createOrder({ email, code, lang }) {
  if (DEMO_PAYMENTS) {
    const c = await checkCode(code || '');
    const orderId = `LW-DEMO-${Date.now().toString(36)}`;
    if (c.valid && c.percent >= 100) return { free: true, orderId };
    return { demo: true, orderId, amount: c.valid ? c.amount : PRICE.cop, currency: 'COP', testMode: true };
  }
  return call('create-order', { email, code, lang });
}

/** Pregunta al servidor si la orden ya está pagada: { status: 'paid'|'pending'|'rejected'|'unknown' } */
export async function confirmOrder(orderId) {
  if (DEMO_PAYMENTS) return { status: orderId.startsWith('LW-DEMO-') ? 'paid' : 'unknown' };
  return call('confirm-order', { orderId });
}

/** Muestra el botón de Bold dentro de `container`. */
export function mountBoldButton(container, order, { redirectUrl, lang }) {
  container.innerHTML = '';
  if (order.demo) {
    // Simulación local: vuelve como si Bold hubiera aprobado.
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = lang === 'en' ? 'Simulate approved payment (local test)' : 'Simular pago aprobado (prueba local)';
    b.onclick = () => {
      const u = new URL(redirectUrl);
      u.searchParams.set('bold-order-id', order.orderId);
      u.searchParams.set('bold-tx-status', 'approved');
      location.href = u.href;
    };
    container.appendChild(b);
    return;
  }
  const s = document.createElement('script');
  s.setAttribute('data-bold-button', 'dark-L');
  s.setAttribute('data-api-key', order.apiKey);
  s.setAttribute('data-order-id', order.orderId);
  s.setAttribute('data-currency', order.currency);
  s.setAttribute('data-amount', String(order.amount));
  s.setAttribute('data-integrity-signature', order.signature);
  // Bold solo acepta direcciones de regreso con https (la página publicada).
  if (redirectUrl.startsWith('https://')) s.setAttribute('data-redirection-url', redirectUrl);
  s.setAttribute('data-description', order.description);
  // El pago se abre en una ventana encima de la página (no se sale de ella),
  // y la página se entera sola del pago preguntándole al servidor.
  s.setAttribute('data-render-mode', 'embedded');
  container.appendChild(s);
  // La librería busca los botones al cargar: se carga (o recarga) después.
  document.querySelectorAll(`script[src^="${BOLD_LIBRARY}"]`).forEach((x) => x.remove());
  const lib = document.createElement('script');
  lib.src = `${BOLD_LIBRARY}?t=${Date.now()}`;
  document.head.appendChild(lib);
}

/**
 * Si no escribieron "lo que es solo de ustedes", la IA escoge hasta 2 frases.
 * Solo viajan los nombres y como máximo 30 mensajes cortos. Devuelve { jokes }.
 */
export async function pickPhrases(payload) {
  if (DEMO_PAYMENTS) return { jokes: [] };
  return call('write-letter', { ...payload, mode: 'phrases' });
}
