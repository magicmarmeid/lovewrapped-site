// Estilo visual "Noche de estrellas": la marca MAVA en versión navideña.
// La estrella de cuatro puntas del logo MAVA es la estrella de Navidad.

export const PALETTE = {
  midnight: '#1C1C45', // noche (más profundo que el índigo de la marca)
  indigo: '#40407F', // marca
  periwinkle: '#8B97EF', // marca (logo)
  lilac: '#E2D5F5', // marca
  sky: '#DCEFFE', // marca
  blush: '#FFE3F2', // marca
  cream: '#FFF9F3', // marca
  gold: '#C9A55F', // acento navideño: dorado champaña
  crimson: '#8E1B35', // acento navideño: carmesí terciopelo (con moderación)
  crimsonDeep: '#560E20',
  goldLight: '#EBD7A8',
  ink: '#2A2550',
};

/** CSS base con las tipografías. fontBase: carpeta donde están los .ttf */
export function baseCSS(fontBase) {
  const f = (name, file, extra = '') =>
    `@font-face{font-family:'${name}';src:url('${fontBase}/${file}') format('truetype');font-display:block;${extra}}`;
  return `
${f('Cormorant', 'Cormorant.ttf', 'font-weight:300 700;')}
${f('Cormorant', 'Cormorant-Italic.ttf', 'font-weight:300 700;font-style:italic;')}
${f('Montserrat', 'Montserrat.ttf', 'font-weight:100 900;')}
${f('Italiana', 'Italiana.ttf')}
${f('Pinyon', 'PinyonScript.ttf')}
:root{
  --midnight:${PALETTE.midnight};--indigo:${PALETTE.indigo};--peri:${PALETTE.periwinkle};
  --lilac:${PALETTE.lilac};--sky:${PALETTE.sky};--blush:${PALETTE.blush};--cream:${PALETTE.cream};
  --gold:${PALETTE.gold};--gold2:${PALETTE.goldLight};--ink:${PALETTE.ink};--crimson:${PALETTE.crimson};--crimson2:${PALETTE.crimsonDeep};
  --serif:'Cormorant',Georgia,serif;--sans:'Montserrat',-apple-system,sans-serif;
  --display:'Italiana','Cormorant',serif;--script:'Pinyon','Snell Roundhand',cursive;
}
*{box-sizing:border-box;margin:0;padding:0}
html,body{-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.num{font-family:'Cormorant',Georgia,serif;font-weight:300;font-variant-numeric:lining-nums;font-feature-settings:'lnum' 1;line-height:.9;letter-spacing:-.01em}
.emoji{font-family:'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif;font-style:normal}
`;
}

/** Estrella de cuatro puntas (la del logo MAVA). */
export function star(size, color = PALETTE.gold, opacity = 1) {
  return `<svg width="${size}" height="${size}" viewBox="-1 -1 2 2" style="display:inline-block;opacity:${opacity}" aria-hidden="true"><path fill="${color}" d="M0,-1 C0.08,-0.2 0.2,-0.08 1,0 C0.2,0.08 0.08,0.2 0,1 C-0.08,0.2 -0.2,0.08 -1,0 C-0.2,-0.08 -0.08,-0.2 0,-1Z"/></svg>`;
}

/** Cielo de estrellas determinista (mismo resultado siempre). */
export function starField(w, h, count, seed = 1, color = PALETTE.goldLight, scale = 1) {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let dots = '';
  for (let i = 0; i < count; i++) {
    const x = (rnd() * w).toFixed(1);
    const y = (rnd() * h).toFixed(1);
    const r = rnd();
    // Las estrellas grandes no caen en la columna central, donde va el texto.
    const inText = x > w * 0.16 && x < w * 0.84 && y > h * 0.14 && y < h * 0.86;
    if (r > 0.93 && !inText) {
      const s = (6 + rnd() * 10) * scale;
      dots += `<path transform="translate(${x} ${y}) scale(${s.toFixed(1)})" fill="${color}" opacity="${(0.5 + rnd() * 0.5).toFixed(2)}" d="M0,-1 C0.08,-0.2 0.2,-0.08 1,0 C0.2,0.08 0.08,0.2 0,1 C-0.08,0.2 -0.2,0.08 -1,0 C-0.2,-0.08 -0.08,-0.2 0,-1Z"/>`;
    } else {
      dots += `<circle cx="${x}" cy="${y}" r="${((0.8 + r * 1.8) * scale).toFixed(2)}" fill="${color}" opacity="${(0.25 + rnd() * 0.55).toFixed(2)}"/>`;
    }
  }
  return `<svg class="sky" width="100%" height="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;pointer-events:none" aria-hidden="true">${dots}</svg>`;
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Envuelve los emojis en <span class="emoji"> para que se vean a color. */
export function withEmoji(text) {
  const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
  let out = '';
  for (const { segment } of seg.segment(String(text ?? ''))) {
    out += /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(segment)
      ? `<span class="emoji">${esc(segment)}</span>`
      : esc(segment);
  }
  return out;
}
