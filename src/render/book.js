// "El libro de nuestra historia": PDF cuadrado de 20 x 20 cm (tamaño
// estándar de fotolibro), 16 páginas más las de fotos que elijan (2 por página).
//   print=false -> versión pantalla (200 x 200 mm)
//   print=true  -> versión imprenta: 3 mm de sangrado por lado (206 x 206 mm),
//                  fondos hasta el borde de corte y textos dentro de la zona segura.

import { baseCSS, star, starField, esc, withEmoji, PALETTE } from './theme.js';
import { copy, formatters, shortNames } from './copy.js';

export const TRIM_MM = 200;
export const BLEED_MM = 3;
const SAFE_MM = 16; // margen de texto desde el corte

function css(print) {
  const bleed = print ? BLEED_MM : 0;
  const size = TRIM_MM + bleed * 2;
  const pad = bleed + SAFE_MM;
  return `
@page{size:${size}mm ${size}mm;margin:0}
body{width:${size}mm}
.pg{position:relative;width:${size}mm;height:${size}mm;overflow:hidden;page-break-after:always;break-after:page;padding:${pad}mm;display:flex;flex-direction:column}
.pg:last-child{page-break-after:auto;break-after:auto}
.night{background:radial-gradient(120% 90% at 50% 20%,#2E2E6B 0%,var(--midnight) 60%,#12122F 100%);color:var(--cream)}
.cream{background:var(--cream);color:var(--ink)}
.velvet{background:radial-gradient(110% 80% at 50% 30%,#A52541 0%,var(--crimson) 45%,var(--crimson2) 100%);color:var(--cream)}
.velvet .kicker{color:var(--gold2)}
.dawn{background:linear-gradient(160deg,var(--blush) 0%,var(--lilac) 60%,var(--sky) 100%);color:var(--ink)}
.center{align-items:center;justify-content:center;text-align:center}
.kicker{font-family:var(--sans);font-weight:500;font-size:7.5pt;letter-spacing:.38em;text-transform:uppercase}
.night .kicker{color:var(--gold2)}
.cream .kicker,.dawn .kicker{color:var(--indigo)}
.h{font-family:var(--serif);font-style:italic;font-weight:500;font-size:26pt;line-height:1.1;margin-top:4mm}
.script{font-family:var(--script);line-height:1.05}
.display{font-family:var(--display);line-height:.95}
.serif{font-family:var(--serif)}
.it{font-style:italic}
.sans{font-family:var(--sans)}
.body{font-family:var(--serif);font-size:14pt;line-height:1.45}
.small{font-family:var(--sans);font-size:8pt;letter-spacing:.06em;line-height:1.6}
.rule{width:30mm;height:.35mm;background:linear-gradient(90deg,transparent,var(--gold),transparent);margin:6mm auto}
.grow{flex:1}
.folio{position:absolute;bottom:${bleed + 8}mm;left:0;right:0;text-align:center;font-family:var(--sans);font-size:6.5pt;letter-spacing:.3em;opacity:.55}
.big{font-family:var(--serif);font-weight:300;font-variant-numeric:lining-nums;font-size:64pt;line-height:.9}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:8mm;margin-top:10mm}
.stat .v{font-family:var(--serif);font-weight:300;font-variant-numeric:lining-nums;font-size:36pt;line-height:1}
.stat .l{font-family:var(--sans);font-size:7.5pt;letter-spacing:.14em;text-transform:uppercase;margin-top:2mm;opacity:.75}
.bar{display:flex;height:3.2mm;border-radius:2mm;overflow:hidden;background:rgba(64,64,127,.12)}
.emoji-col{display:flex;justify-content:space-around;margin-top:10mm}
.emoji-col .e{font-size:30pt;line-height:1.3}
.letter{font-family:var(--serif);font-style:italic;font-size:15pt;line-height:1.55}
`;
}

function hoursChart(hist, color) {
  const max = Math.max(1, ...hist);
  const w = 160;
  const h = 60;
  const bw = w / 24;
  const bars = hist
    .map((v, i) => `<rect x="${(i * bw + 0.6).toFixed(2)}" y="${(h - (v / max) * h).toFixed(2)}" width="${(bw - 1.2).toFixed(2)}" height="${((v / max) * h).toFixed(2)}" rx="0.8" fill="${color}" opacity="${v === max ? 1 : 0.55}"/>`)
    .join('');
  const labels = [0, 6, 12, 18, 23]
    .map((i) => `<text x="${(i * bw + bw / 2).toFixed(2)}" y="${h + 6}" font-size="3.2" text-anchor="middle" font-family="Montserrat" fill="currentColor" opacity=".6">${i}h</text>`)
    .join('');
  return `<svg viewBox="0 0 ${w} ${h + 8}" style="width:100%;margin-top:10mm;color:inherit">${bars}${labels}</svg>`;
}

function monthlyChart(monthly, color, lang, yearUnknown) {
  const entries = Object.entries(monthly);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  const w = 160;
  const h = 70;
  const bw = w / Math.max(entries.length, 1);
  const bars = entries
    .map(([, v], i) => `<rect x="${(i * bw + bw * 0.12).toFixed(2)}" y="${(h - (v / max) * h).toFixed(2)}" width="${(bw * 0.76).toFixed(2)}" height="${((v / max) * h).toFixed(2)}" rx="0.6" fill="${color}"/>`)
    .join('');
  const labels = yearUnknown ? '' : entries
    .map(([k], i) => ((k.endsWith('-01') && i >= 1) || (i === 0 && !entries.slice(1, 4).some(([x]) => x.endsWith('-01'))) ? `<text x="${(i * bw).toFixed(2)}" y="${h + 6}" font-size="3.4" font-family="Montserrat" fill="currentColor" opacity=".65">${k.slice(0, 4)}</text>` : ''))
    .join('');
  return `<svg viewBox="0 0 ${w} ${h + 8}" style="width:100%;margin-top:10mm;color:inherit">${bars}${labels}</svg>`;
}

// Un barra por día (con los días sin mensajes en cero), para chats de pocas semanas.
function dailyChart(daily, color, f) {
  const keys = Object.keys(daily).sort();
  const all = [];
  for (let d = new Date(`${keys[0]}T12:00:00Z`), end = new Date(`${keys[keys.length - 1]}T12:00:00Z`); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10);
    all.push([k, daily[k] || 0]);
  }
  const max = Math.max(1, ...all.map(([, v]) => v));
  const w = 160;
  const h = 70;
  const bw = w / all.length;
  const bars = all
    .map(([, v], i) => `<rect x="${(i * bw + bw * 0.14).toFixed(2)}" y="${(h - (v / max) * h).toFixed(2)}" width="${(bw * 0.72).toFixed(2)}" height="${((v / max) * h).toFixed(2)}" rx="${Math.min(0.8, bw * 0.2).toFixed(2)}" fill="${color}" opacity="${v === max ? 1 : 0.6}"/>`)
    .join('');
  const label = (k, x, anchor) => `<text x="${x}" y="${h + 6}" font-size="3.4" text-anchor="${anchor}" font-family="Montserrat" fill="currentColor" opacity=".65">${esc(f.date(k, { day: 'numeric', month: 'short' }))}</text>`;
  const labels = label(all[0][0], 0, 'start') + (all.length > 1 ? label(all[all.length - 1][0], w, 'end') : '');
  return `<svg viewBox="0 0 ${w} ${h + 8}" style="width:100%;margin-top:10mm;color:inherit;overflow:visible">${bars}${labels}</svg>`;
}

/**
 * stats: computeStats(); opts: { lang, relationship, fontBase, names, print, letter, photos }
 * photos: hasta 20 fotos como data URL (se quedan en el celular; nunca se suben).
 * Devuelve un documento HTML completo listo para imprimir a PDF.
 */
export function renderBook(stats, opts = {}) {
  const lang = opts.lang || 'es';
  const rel = opts.relationship || 'pareja';
  const print = !!opts.print;
  const t = copy(lang);
  const f = formatters(lang, { yearUnknown: stats.yearUnknown });
  const names = shortNames(stats.participants, opts.names);
  const n = (p) => esc(names[p] || p);
  const people = stats.participants;
  const size = TRIM_MM + (print ? BLEED_MM * 2 : 0);
  // El cielo de estrellas se dibuja en "mm" (1 unidad = 1 mm).
  const sky = (seed, count = 70, color = PALETTE.goldLight) => starField(size, size, count, seed, color, 0.2);
  // Número de página automático (las páginas de fotos cambian cuántas hay).
  const folio = () => `<div class="folio">${pages.length + 1}</div>`;
  const pages = [];
  const together = people.length === 2 ? `${n(people[0])} <span class="script" style="color:var(--gold);font-size:1.5em;line-height:0;vertical-align:-.12em">&amp;</span> ${n(people[1])}` : people.map(n).join(' · ');

  // 1. Portada
  pages.push(`<section class="pg night center">${sky(101, 120)}
    <div style="position:relative">
      <div class="kicker">Love Wrapped by MAVA</div>
      <div style="margin:12mm 0 6mm">${star(46, PALETTE.gold)}</div>
      <div class="script" style="font-size:44pt">${esc(t.bookTitle)}</div>
      <div class="display" style="font-size:24pt;margin-top:10mm">${together}</div>
      <div class="rule"></div>
      <div class="small" style="color:var(--lilac)">${esc(f.date(stats.period.firstDate))} — ${esc(f.date(stats.period.lastDate))}</div>
    </div></section>`);

  // 2. Introducción
  pages.push(`<section class="pg cream center">${sky(102, 14, PALETTE.gold)}
    <div style="max-width:120mm;position:relative">
      ${star(18, PALETTE.gold)}
      <p class="body" style="margin-top:8mm;font-size:16pt">${esc(t.bookIntro(f.num(stats.totals.messages), f.years(stats.period.spanDays), f.date(stats.period.firstDate)))}</p>
    </div>${folio()}</section>`);

  // 3. Primer mensaje
  const fm = stats.firstMessage || {};
  pages.push(`<section class="pg dawn center">
    <div class="kicker">${esc(t.firstTitle)}</div>
    <div class="serif" style="font-size:80pt;font-weight:300;color:var(--gold);line-height:.7;height:18mm;margin-top:10mm">“</div>
    <div class="serif it" style="font-size:24pt;font-weight:500;line-height:1.25;max-width:140mm">${withEmoji(fm.text || '')}</div>
    <div class="script" style="font-size:26pt;color:var(--indigo);margin-top:8mm">${n(fm.author)}</div>
    <div class="rule"></div>
    <div class="small">${esc(t.firstWhen(f.date(fm.date), f.time(fm.time)))}</div>${folio()}</section>`);

  // 4. En números
  const writers = [...people].sort((a, b) => stats.totals.perPerson[b] - stats.totals.perPerson[a]);
  const colors = [PALETTE.indigo, PALETTE.gold, PALETTE.periwinkle, '#C98BB0'];
  pages.push(`<section class="pg cream">
    <div class="kicker">${esc(t.inNumbers)}</div>
    <div class="h">${esc(t.numbersHeading)}</div>
    <div class="grid2">
      <div class="stat"><div class="v">${f.num(stats.totals.messages)}</div><div class="l">${esc(t.totalMessages)}</div></div>
      <div class="stat"><div class="v">${f.num(stats.period.activeDays)}</div><div class="l">${esc(t.daysTalking)}</div></div>
      <div class="stat"><div class="v">${f.num(Math.round(stats.totals.averagePerActiveDay))}</div><div class="l">${esc(t.perDay)}</div></div>
      <div class="stat"><div class="v">${f.num(stats.laughs.total)}</div><div class="l">${esc(t.laughs)}</div></div>
    </div>
    <div class="grow"></div>
    <div class="kicker" style="margin-bottom:4mm">${esc(t.whoWrites)}</div>
    <div class="bar">${people.map((p, i) => `<div style="width:${(stats.totals.perPerson[p] / stats.totals.messages) * 100}%;background:${colors[i % 4]}"></div>`).join('')}</div>
    <div style="display:flex;justify-content:space-between;margin-top:3mm" class="small">${people.map((p) => `<span>${n(p)} · ${f.num(stats.totals.perPerson[p])}</span>`).join('')}</div>
    <div style="height:8mm"></div>${folio()}</section>`);

  // 5. Te amo
  const love = stats.love.perPerson;
  pages.push(`<section class="pg velvet center">${sky(105, 40)}
    <div style="position:relative">
      <div class="h" style="color:var(--lilac)">${esc(t.loveTitle(rel))}</div>
      <div class="big" style="font-size:96pt;margin-top:8mm">${f.num(stats.love.total)}</div>
      <div class="script" style="font-size:32pt;color:var(--gold2)">${esc(t.times)}</div>
      <div style="display:flex;gap:18mm;justify-content:center;margin-top:12mm">${people.map((p) => `<div><div class="num" style="font-size:24pt">${f.num(love[p])}</div><div class="small" style="opacity:.75">${n(p)}</div></div>`).join('')}</div>
    </div>${folio()}</section>`);

  // 6. Nuestras horas
  pages.push(`<section class="pg dawn">
    <div class="kicker">${esc(t.hoursTitle)}</div>
    <div class="h">${esc(t.hoursNote(f.hour(stats.peakHour.hour)))}</div>
    <div class="grow"></div>
    ${hoursChart(stats.peakHour.histogram, PALETTE.indigo)}
    <div style="height:10mm"></div>${folio()}</section>`);

  // 7. Mes a mes (o día a día si el chat dura pocas semanas: un mes solo sería un bloque plano)
  const byDay = stats.daily && Object.keys(stats.daily).length > 1;
  pages.push(`<section class="pg cream">
    <div class="kicker">${esc(byDay ? t.daysTitle : t.yearsTitle)}</div>
    <div class="h">${esc(byDay ? t.daysNote : t.yearsNote)}</div>
    <div class="grow"></div>
    ${byDay ? dailyChart(stats.daily, PALETTE.periwinkle, f) : monthlyChart(stats.monthly, PALETTE.periwinkle, lang, stats.yearUnknown)}
    <div style="height:10mm"></div>${folio()}</section>`);

  // 8. Día récord y racha
  pages.push(`<section class="pg night center">${sky(108)}
    <div style="position:relative">
      <div class="kicker">${esc(t.recordTitle)}</div>
      <div class="serif" style="font-size:28pt;font-weight:400;font-variant-numeric:lining-nums;margin-top:6mm">${esc(f.date(stats.recordDay.date))}</div>
      <div class="serif it" style="font-size:15pt;margin-top:3mm;color:var(--lilac)">${esc(t.recordNote(f.num(stats.recordDay.count)))}</div>
      <div style="margin:14mm 0">${star(22, PALETTE.gold)}</div>
      <div class="kicker">${esc(t.streakTitle)}</div>
      <div class="big" style="margin-top:4mm">${f.num(stats.longestStreak.days)}</div>
      <div class="kicker" style="margin-top:2mm;color:var(--gold2)">${esc(t.streakDays)}</div>
      <div class="serif it" style="font-size:15pt;margin-top:3mm;color:var(--lilac)">${esc(t.streakRange(f.date(stats.longestStreak.start), f.date(stats.longestStreak.end)))}</div>
    </div>${folio()}</section>`);

  // 9. Mañanas y respuestas
  const ms = stats.morningStarter;
  const rt = stats.responseTime;
  pages.push(`<section class="pg cream">
    <div class="kicker">${esc(t.ritualsTitle)}</div>
    ${ms.top ? `<div class="h">${esc(t.morning(names[ms.top]))}</div>
    <div class="small" style="margin-top:3mm">${people.map((p) => `${n(p)}: ${f.num(ms.perPerson[p])}`).join(' · ')}</div>` : ''}
    <div class="grow"></div>
    <div class="kicker">${esc(t.replyTitle)}</div>
    <div class="grid2" style="margin-top:5mm">${people.slice(0, 4).map((p) => `<div class="stat"><div class="l" style="margin:0 0 2mm">${n(p)} ${esc(t.replyTypical)}</div><div class="v">${esc(f.duration(rt.perPerson[p].medianMinutes))}</div></div>`).join('')}</div>
    <div style="height:8mm"></div>${folio()}</section>`);

  // 10. Emojis
  pages.push(`<section class="pg dawn center">
    <div class="kicker">${esc(t.emojisTitle)}</div>
    <div style="display:flex;justify-content:center;gap:16mm;margin-top:12mm">${people.slice(0, 4).map((p) => {
      const top = stats.emojis.perPerson[p]?.top || [];
      return `<div style="display:flex;flex-direction:column;align-items:center">
        <div class="script" style="font-size:22pt;color:var(--indigo)">${n(p)}</div>
        <div class="emoji" style="font-size:44pt;line-height:1.25;margin-top:3mm">${top[0] ? esc(top[0].emoji) : ''}</div>
        <div class="serif it" style="font-size:12pt;opacity:.75">${top[0] ? '×' + f.num(top[0].count) : ''}</div>
        <div class="emoji" style="font-size:18pt;margin-top:5mm;letter-spacing:2mm">${top.slice(1, 4).map((e) => esc(e.emoji)).join('')}</div>
      </div>`;
    }).join('')}</div>
    ${folio()}</section>`);

  // 11. Bromas internas (solo las que escribieron o eligió la IA). Si no hay,
  // sus emojis más usados: "lo que no cabe en palabras".
  const picks = stats.insideJokes.picks || [];
  const noJokes = () => {
    const all = [];
    for (const p of stats.participants) for (const e of stats.emojis.perPerson[p]?.top || []) if (!all.includes(e.emoji)) all.push(e.emoji);
    return `<div class="emoji" style="font-size:40pt;letter-spacing:4mm;line-height:1.4">${all.slice(0, 6).map(esc).join('')}</div>`;
  };
  const hasJoke = picks.some((p) => /\s/.test(p.text.trim()));
  pages.push(`<section class="pg night center">${sky(111)}
    <div style="position:relative">
      <div class="kicker">${esc(!picks.length ? t.emojisWordsTitle : hasJoke ? t.jokesTitle : t.jokesTitleWords)}</div>
      <div class="serif it" style="font-size:13pt;margin-top:3mm;color:var(--lilac)">${esc(!picks.length ? t.emojiNote : hasJoke ? t.jokesNote : t.jokesNoteWords)}</div>
      <div style="margin-top:12mm">${picks.map((p) => `<div class="serif it" style="font-size:${picks.length > 1 ? 30 : 40}pt;font-weight:500;line-height:1.3">“${withEmoji(p.text)}”</div>`).join('') || noJokes()}</div>
    </div>${folio()}</section>`);

  // 12. Fotos, notas de voz y risas
  const m = stats.media;
  pages.push(`<section class="pg cream">
    <div class="kicker">${esc(t.mediaTitle)}</div>
    <div class="grid2" style="margin-top:12mm">
      <div class="stat"><div class="v">${f.num(m.photo.total)}</div><div class="l">${esc(t.photos)}</div></div>
      <div class="stat"><div class="v">${f.num(m.audio.total)}</div><div class="l">${esc(t.voice)}</div></div>
      <div class="stat"><div class="v">${f.num(m.sticker.total)}</div><div class="l">${esc(t.stickers)}</div></div>
      <div class="stat"><div class="v">${f.num(stats.laughs.total)}</div><div class="l">${esc(t.laughs)}</div></div>
    </div>
    <div class="grow"></div>
    ${m.photo.top ? `<div class="serif it" style="font-size:16pt">${esc(t.mostPhotos(names[m.photo.top]))}</div>` : ''}
    ${stats.voiceTime ? `<div class="serif it" style="font-size:16pt;margin-top:2mm">${esc(t.voiceTimeBook(f.talk(stats.voiceTime.seconds)))}${stats.voiceTime.top && !stats.voiceTime.tie ? ` · ${esc(t.talksMore(names[stats.voiceTime.top]))}` : ''}</div>`
      : m.audio.top ? `<div class="serif it" style="font-size:16pt;margin-top:2mm">${esc(t.mostVoice(names[m.audio.top]))}</div>` : ''}
    <div style="height:8mm"></div>${folio()}</section>`);

  // 13. Termómetro
  const lt = stats.loveTemperature.score;
  const dl = stats.dramaLevel.score;
  const row = (on) => Array.from({ length: 10 }, (_, i) => star(15, i < on ? PALETTE.gold : PALETTE.indigo, i < on ? 1 : 0.25)).join('<span style="display:inline-block;width:1.5mm"></span>');
  pages.push(`<section class="pg dawn center">
    <div class="kicker">${esc(t.thermoTitle)}</div>
    <div class="h" style="margin-top:10mm">${esc(t.loveTemp)}</div>
    <div class="big" style="color:var(--indigo)">${lt}<span style="font-size:.4em;opacity:.6">/10</span></div>
    <div style="margin-top:3mm">${row(lt)}</div>
    <div class="h" style="margin-top:12mm">${esc(t.drama)}</div>
    <div class="num" style="font-size:44pt;color:var(--indigo)">${dl}<span style="font-size:.45em;opacity:.6">/10</span></div>
    <div class="small" style="margin-top:2mm">${esc(t.dramaNote(dl))}</div>
    ${folio()}</section>`);

  // Nuestras fotos: polaroids, 2 por página (si son impares, la primera va sola y grande).
  const photos = (opts.photos || []).filter((p) => typeof p === 'string' && p.startsWith('data:image/')).slice(0, 20);
  if (photos.length) {
    const groups = [];
    let rest = photos;
    if (rest.length % 2) {
      groups.push(rest.slice(0, 1));
      rest = rest.slice(1);
    }
    for (let i = 0; i < rest.length; i += 2) groups.push(rest.slice(i, i + 2));
    // Las medidas van también en data-* para que el dibujo del PDF pinte la foto
    // directamente (Safari en iPhone no dibuja fotos dentro de la página).
    const pol = (src, { w, left, top, rot, tape }) => {
      const p = +(w * 0.055).toFixed(1);
      const pb = +(w * 0.17).toFixed(1);
      const s = +(w - 2 * p).toFixed(2);
      const cx = left + w / 2;
      const cy = top + (p + s + pb) / 2;
      return `<div style="position:absolute;left:${left}mm;top:${top}mm;width:${w}mm;padding:${p}mm ${p}mm ${pb}mm;background:#fff;transform:rotate(${rot}deg);box-shadow:0 2.5mm 6mm rgba(28,28,69,.18),0 .4mm 1.2mm rgba(28,28,69,.12)">
        <img src="${src}" alt="" data-photo data-x="${left + p}" data-y="${top + p}" data-s="${s}" data-cx="${cx}" data-cy="${cy}" data-rot="${rot}" style="display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#EDE7F3">
        <div style="position:absolute;left:50%;top:-3mm;width:${(w * 0.3).toFixed(1)}mm;height:7mm;margin-left:-${(w * 0.15).toFixed(1)}mm;background:${tape};transform:rotate(${rot > 0 ? -5 : 4}deg)"></div>
      </div>`;
    };
    const tapes = ['rgba(142,27,53,.80)', 'rgba(201,168,92,.82)'];
    // Coordenadas en mm sobre la página de 200 mm (con sangrado se corre 3 mm).
    const off = print ? BLEED_MM : 0;
    groups.forEach((g, gi) => {
      const head = gi === 0 ? `<div class="kicker">${esc(t.ourPhotos)}</div>` : '';
      const shots =
        g.length === 1
          ? pol(g[0], { w: 128, left: 36 + off, top: (gi === 0 ? 30 : 24) + off, rot: -1.5, tape: tapes[0] })
          : pol(g[0], { w: 86, left: 14 + off, top: (gi === 0 ? 26 : 18) + off, rot: -3.2, tape: tapes[gi % 2] }) +
            pol(g[1], { w: 86, left: 100 + off, top: 84 + off, rot: 2.6, tape: tapes[(gi + 1) % 2] });
      pages.push(`<section class="pg cream">${head}${shots}${folio()}</section>`);
    });
  }

  // 14. Carta (la escribe la IA en la Fase 4)
  pages.push(`<section class="pg cream">
    <div class="kicker">${esc(t.letterTitle)}</div>
    <div class="script" style="font-size:30pt;color:var(--indigo);margin-top:8mm">${esc(t.letterTitle)}</div>
    <div class="letter" style="margin-top:8mm">${esc(opts.letter || t.letterSample).split(/\n\n+/).map((p) => `<p style="margin-bottom:4mm">${p}</p>`).join('')}</div>
    ${folio()}</section>`);

  // 15. Feliz Navidad
  pages.push(`<section class="pg night center">${sky(115, 140)}
    <div style="position:relative">
      ${star(40, PALETTE.gold)}
      <div class="script" style="font-size:42pt;color:var(--gold2);margin-top:8mm">${esc(t.merry(rel))}</div>
      <div class="serif it" style="font-size:16pt;margin-top:6mm;color:var(--lilac)">${esc(t.endLine)}</div>
    </div>${folio()}</section>`);

  // 16. Contraportada
  pages.push(`<section class="pg cream center">
    <div class="small" style="opacity:.7">${esc(t.madeWith)}</div>
    <div class="display" style="font-size:22pt;margin-top:3mm;color:var(--indigo)">Love Wrapped <span class="sans" style="font-size:8pt;letter-spacing:.3em">BY MAVA</span></div>
    <div style="margin:6mm 0">${star(16, PALETTE.gold)}</div>
    <div class="small" style="opacity:.6;max-width:100mm">${esc(t.privacy)}</div>
  </section>`);

  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(t.bookTitle)}</title>
<style>${baseCSS(opts.fontBase || '../assets/fonts')}${css(print)}</style></head><body>${pages.join('\n')}</body></html>`;
}
