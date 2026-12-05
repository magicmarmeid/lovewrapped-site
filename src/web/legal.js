// Páginas legales (privacidad y términos): datos del responsable en UN solo lugar,
// el precio desde la configuración y el cambio de idioma.
import { PRICE } from './config.js?v=1796482368';

// ⚠️ COMPLETAR antes de publicar. Mientras falte algo, se ve resaltado en la página.
export const OWNER = {
  name: 'MAVA JEWELRY', //   nombre completo o razón social (p. ej. "MAVA S.A.S." o tu nombre)
  id: 'C.C. 1019077457', //     NIT o cédula
  address: 'Calle 6 # 6-10, Zipaquirá, Cundinamarca, Colombia', // dirección y ciudad, p. ej. "Calle 00 # 00-00, Bogotá, Colombia"
  email: 'hi@mavajewelry.co', //  correo para privacidad y soporte
  phone: '+57 350 529 4638', //  teléfono o WhatsApp de contacto
};
export const LEGAL_UPDATED = { es: '3 de diciembre de 2026', en: 'December 3, 2026' };

const MISSING = { es: 'POR COMPLETAR', en: 'TO BE COMPLETED' };

function fill(lang) {
  for (const el of document.querySelectorAll('[data-owner]')) {
    const v = OWNER[el.dataset.owner];
    el.textContent = v || `[${MISSING[lang]}]`;
    el.classList.toggle('todo', !v);
    if (el.dataset.owner === 'email' && v && el.tagName === 'A') el.href = `mailto:${v}`;
  }
  const cop = `$${PRICE.cop.toLocaleString('es-CO')} COP`;
  for (const el of document.querySelectorAll('[data-price]')) el.textContent = cop;
  for (const el of document.querySelectorAll('[data-updated]')) el.textContent = LEGAL_UPDATED[lang];
}

export function setupLegalPage(titles) {
  const btn = document.getElementById('lang');
  const set = (l) => {
    document.documentElement.lang = l;
    btn.textContent = l === 'es' ? 'English' : 'Español';
    document.title = titles[l];
    fill(l);
  };
  let lang = (localStorage.getItem('lw-lang') || navigator.language || 'es').startsWith('en') ? 'en' : 'es';
  set(lang);
  btn.onclick = () => {
    lang = lang === 'es' ? 'en' : 'es';
    localStorage.setItem('lw-lang', lang);
    set(lang);
  };
}
