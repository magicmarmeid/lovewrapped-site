// Piedras del mes (lista aprobada por MAVA: todas transparentes, ninguna opaca).
// Para la historia y la página de la joya: se muestra UNA sola piedra.

export const STONES = [
  { es: 'Granate', en: 'Garnet', color: ['#E0607A', '#8E1B35', '#4A0A18'] },
  { es: 'Amatista', en: 'Amethyst', color: ['#D7B8F5', '#8A4FC8', '#3F1C6B'] },
  { es: 'Aguamarina', en: 'Aquamarine', color: ['#E2F6FF', '#8FD3EE', '#3E8DB0'] },
  { es: 'Diamante', en: 'Diamond', color: ['#FFFFFF', '#E6ECF5', '#A9B4C6'] },
  { es: 'Esmeralda', en: 'Emerald', color: ['#8BF0B9', '#119A57', '#04462A'] },
  { es: 'Alejandrita', en: 'Alexandrite', color: ['#7FE0C8', '#2E8C8A', '#7A2E6B'] }, // de verde azulado a morado rojizo
  { es: 'Rubí', en: 'Ruby', color: ['#FF7A8F', '#C8102E', '#5E0616'] },
  { es: 'Peridoto', en: 'Peridot', color: ['#E6FF9A', '#9CCB2C', '#4D6B0C'] },
  { es: 'Zafiro', en: 'Sapphire', color: ['#9DB4FF', '#1F3FB0', '#0B1A5C'] },
  { es: 'Turmalina rosada', en: 'Pink tourmaline', color: ['#FFD0E4', '#F07AAE', '#A8336B'] },
  { es: 'Topacio', en: 'Topaz', color: ['#FFE7A8', '#F0B43A', '#9A5D0A'] },
  { es: 'Tanzanita', en: 'Tanzanite', color: ['#B7A8FF', '#4A39B0', '#22175E'] },
];

const okMonth = (m) => Number.isInteger(m) && m >= 1 && m <= 12;

/**
 * Escoge la piedra:
 *  1) pareja con aniversario → la del aniversario
 *  2) fecha de nacimiento de su persona favorita
 *  3) el mes en que empezaron a hablar (lo sabe el chat)
 * dates: { bm, am } (meses 1-12, o null). firstDate: 'AAAA-MM-DD'.
 * Devuelve { month, stone, reason: 'anniv'|'birth'|'start' } o null.
 */
export function pickStone({ rel, dates = {}, firstDate } = {}) {
  let month = null;
  let reason = null;
  if (rel === 'pareja' && okMonth(dates.am)) [month, reason] = [dates.am, 'anniv'];
  else if (okMonth(dates.bm)) [month, reason] = [dates.bm, 'birth'];
  else {
    const m = /^\d{4}-(\d{2})/.exec(firstDate || '');
    if (m && okMonth(+m[1])) [month, reason] = [+m[1], 'start'];
  }
  return month ? { month, stone: STONES[month - 1], reason } : null;
}

/**
 * Qué joya mostrar (fotos de MAVA en assets/joyas/):
 *  - familia (hermanas, mamá…) → siempre cadena (oro amarillo u oro blanco);
 *  - pareja, amistad, grupo → cualquiera de las 5 del mes (3 anillos, 2 cadenas).
 * seed (los nombres) hace que cada chat tenga su propia joya, y siempre la misma.
 * Devuelve { kind: 'cadena'|'anillo', path } relativo a la raíz del sitio.
 */
export function jewelFor(rel, month, seed = '') {
  const mm = String(month).padStart(2, '0');
  const cadenas = ['amarillo', 'blanco'].map((c) => ({ kind: 'cadena', path: `assets/joyas/cadenas/${mm}-${c}.jpg` }));
  const anillos = [1, 2, 3].map((n) => ({ kind: 'anillo', path: `assets/joyas/anillos/${mm}-${n}.jpg` }));
  const pool = rel === 'familia' ? cadenas : [anillos[0], cadenas[0], anillos[1], cadenas[1], anillos[2]];
  let h = 2166136261; // FNV-1a
  for (const ch of String(seed)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return pool[(h >>> 0) % pool.length];
}

/** Dibujo de la piedra (talla brillante vista desde arriba). size: '420px' o '60mm'. */
export function gemSvg(stone, size, id = 'g') {
  const [light, mid, dark] = stone.color;
  const P = (r, a0, n = 8) => Array.from({ length: n }, (_, i) => {
    const a = ((i * 360) / n + a0) * (Math.PI / 180);
    return [+(r * Math.cos(a)).toFixed(2), +(r * Math.sin(a)).toFixed(2)];
  });
  const table = P(46, 22.5);
  const star = P(70, 0);
  const girdle = P(96, 22.5, 16);
  const pts = (a) => a.map((p) => p.join(',')).join(' ');
  const lines = [
    ...table.map((p, i) => `M${p} L${star[i]} L${table[(i + 1) % 8]}`),
    ...star.map((p, i) => `M${p} L${girdle[(2 * i + 15) % 16]} M${p} L${girdle[2 * i]}`),
  ].join(' ');
  return `<svg width="${size}" height="${size}" viewBox="-104 -104 208 208" aria-hidden="true" style="display:block;margin:0 auto;overflow:visible">
<defs>
<radialGradient id="${id}a" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
<linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="${mid}" stop-opacity=".2"/><stop offset="1" stop-color="${dark}" stop-opacity=".45"/></linearGradient>
</defs>
<circle r="98" fill="${dark}" opacity=".18" cy="8"/>
<polygon points="${pts(girdle)}" fill="url(#${id}a)" stroke="${dark}" stroke-width="1.2"/>
<polygon points="${pts(table)}" fill="url(#${id}b)"/>
<path d="${lines}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.1"/>
<polygon points="${pts(table)}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.3"/>
<polygon points="${table[5]} ${table[6]} ${star[6]}" fill="#fff" opacity=".45"/>
<polygon points="${star[4]} ${table[4]} ${girdle[8]}" fill="#fff" opacity=".22"/>
<path transform="translate(-40 -52) scale(13)" fill="#fff" d="M0,-1 C0.08,-0.2 0.2,-0.08 1,0 C0.2,0.08 0.08,0.2 0,1 C-0.08,0.2 -0.2,0.08 -1,0 C-0.2,-0.08 -0.08,-0.2 0,-1Z"/>
</svg>`;
}
