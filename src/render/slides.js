// Las historias verticales (hasta 19) 9:16 (1080 x 1920) para historias de Instagram.
// Cada slide es un documento HTML independiente; luego se convierte a PNG.
// Zona segura: Instagram tapa ~220 px arriba y ~260 px abajo.

import { baseCSS, star, starField, esc, withEmoji, PALETTE } from './theme.js?v=1796482368';
import { copy, formatters, shortNames } from './copy.js?v=1796482368';
import { gemSvg } from './stones.js?v=1796482368';

const W = 1080;
const H = 1920;

const CSS = `
body{width:${W}px;height:${H}px;overflow:hidden}
.slide{position:relative;width:${W}px;height:${H}px;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:260px 96px 300px}
.night{background:radial-gradient(120% 80% at 50% 25%,#2E2E6B 0%,var(--midnight) 55%,#12122F 100%);color:var(--cream)}
.cream{background:linear-gradient(180deg,var(--cream) 0%,#FBEFE6 100%);color:var(--ink)}
.dawn{background:linear-gradient(180deg,var(--blush) 0%,var(--lilac) 55%,var(--sky) 100%);color:var(--ink)}
.velvet{background:radial-gradient(110% 75% at 50% 30%,#A52541 0%,var(--crimson) 45%,var(--crimson2) 100%);color:var(--cream)}
.velvet .kicker{color:var(--gold2)}.velvet .brand{color:var(--cream)}
.dusk{background:linear-gradient(180deg,var(--peri) 0%,var(--indigo) 50%,var(--midnight) 100%);color:var(--cream)}
.kicker{font-family:var(--sans);font-weight:500;font-size:26px;letter-spacing:.42em;text-transform:uppercase}
.night .kicker,.dusk .kicker{color:var(--gold2)}
.cream .kicker,.dawn .kicker{color:var(--indigo)}
.script{font-family:var(--script);font-weight:400;line-height:1.05}
.display{font-family:var(--display);font-weight:400;line-height:.95;letter-spacing:.01em}
.serif{font-family:var(--serif)}
.it{font-style:italic}
.sans{font-family:var(--sans)}
.gold{color:var(--gold)}
.goldl{color:var(--gold2)}
.rule{width:180px;height:2px;background:linear-gradient(90deg,transparent,var(--gold),transparent);margin:44px auto}
.brand{position:absolute;right:64px;bottom:200px;display:flex;align-items:baseline;gap:10px;opacity:.85}
.brand .lw{font-family:var(--display);font-size:30px;letter-spacing:.04em}
.brand .by{font-family:var(--sans);font-size:15px;letter-spacing:.28em;text-transform:uppercase}
.night .brand,.dusk .brand{color:var(--cream)}
.cream .brand,.dawn .brand{color:var(--indigo)}
.split{width:100%;margin-top:70px}
.split .bar{display:flex;height:22px;border-radius:11px;overflow:hidden;background:rgba(255,255,255,.15)}
.split .names{display:flex;justify-content:space-between;margin-top:22px;font-family:var(--sans);font-size:30px;font-weight:500}
.split .names b{font-family:var(--serif);font-weight:400;font-variant-numeric:lining-nums;font-size:58px;display:block;margin-top:6px}
.block{margin:0 0 10px}
.emoji-row{display:flex;justify-content:center;gap:110px;margin-top:40px}
.emoji-row .e{font-size:170px;line-height:1.1}
.emoji-row .who{font-family:var(--sans);font-weight:500;font-size:28px;letter-spacing:.2em;text-transform:uppercase;margin-top:14px}
.emoji-row .n{font-family:var(--serif);font-style:italic;font-size:40px;opacity:.8}
.stars10{display:flex;gap:14px;justify-content:center;margin-top:26px}
`;

// Modo animado (para verlas en la página): textos que suben, números que
// cuentan, estrellas que titilan, polaroids que caen, la onda que suena y los
// "jaja" que flotan. Las imágenes que se descargan salen quietas (sin esto).
const ANIM_CSS = `
.anim .rise{animation:rise .9s cubic-bezier(.2,.7,.2,1) both}
@keyframes rise{from{opacity:0;translate:0 46px}to{opacity:1;translate:0 0}}
.anim .pol{animation:drop .85s cubic-bezier(.2,.8,.3,1.15) both}
@keyframes drop{from{opacity:0;translate:0 -300px;scale:1.18}to{opacity:1;translate:0 0;scale:1}}
.anim .ja{animation:fadein 1.4s ease both,float 5s ease-in-out infinite alternate}
@keyframes fadein{from{opacity:0}}
@keyframes float{from{translate:0 0}to{translate:0 -34px}}
.anim .wave rect{transform-box:fill-box;transform-origin:center;animation:eq .9s ease-in-out infinite alternate}
@keyframes eq{from{scale:1 .3}to{scale:1 1}}
.anim .sky circle,.anim .sky path{animation:tw 2.6s ease-in-out infinite alternate}
@keyframes tw{from{opacity:.15}}
@media (prefers-reduced-motion:reduce){.anim *{animation:none!important}}
`;
const ANIM_JS = `<script>(function(){
var r=document.querySelector('.content');if(!r)return;
var items=[].slice.call(r.children);
if(items.length===1&&items[0].children.length>1)items=[].slice.call(items[0].children);
items.forEach(function(el,i){el.classList.add('rise');el.style.animationDelay=(0.15+i*0.16)+'s';});
[].slice.call(document.querySelectorAll('.pol')).forEach(function(el,i){el.style.animationDelay=(0.7+i*0.32)+'s';});
[].slice.call(document.querySelectorAll('.wave rect')).forEach(function(el,i){el.style.animationDelay=(-(i*0.13)%0.9)+'s';el.style.animationDuration=(0.6+(i*7%5)/10)+'s';});
[].slice.call(document.querySelectorAll('.ja')).forEach(function(el,i){el.style.animationDelay=(i*0.12)+'s,'+(-(i%5))+'s';});
[].slice.call(document.querySelectorAll('.sky circle,.sky path')).forEach(function(el,i){el.style.animationDelay=(-(i*0.37)%2.6)+'s';});
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
[].slice.call(document.querySelectorAll('.num,.split b')).forEach(function(el){
  var txt=el.textContent.trim();if(reduce||!/^\\d[\\d.,\\s\\u00a0]*$/.test(txt))return;
  var target=+txt.replace(/\\D/g,'');if(target<10)return;
  var sep=(txt.match(/[.,\\s\\u00a0]/)||[''])[0];
  var fmt=function(n){return String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g,sep);};
  el.textContent=fmt(0);var t0=null,dur=1700,wait=550;
  function step(t){if(t0===null)t0=t;var k=Math.min(1,Math.max(0,(t-t0-wait)/dur));k=1-Math.pow(1-k,3);
    el.textContent=fmt(Math.round(target*k));if(k<1)requestAnimationFrame(step);}
  requestAnimationFrame(step);});
})();</script>`;

function page(cls, body, { fontBase, seed = 1, sky = true, animate = false, over = '' }) {
  const stars = sky && (cls === 'night' || cls === 'dusk' || cls === 'velvet') ? starField(W, H, cls === 'velvet' ? 70 : 140, seed) : '';
  const lightSky = sky && (cls === 'cream' || cls === 'dawn') ? starField(W, H, 26, seed, PALETTE.gold) : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${baseCSS(fontBase)}${CSS}${animate ? ANIM_CSS : ''}</style></head>
<body><div class="slide ${cls}${animate ? ' anim' : ''}">${stars}${lightSky}<div class="content" style="position:relative;width:100%">${body}</div>${over}
<div class="brand"><span class="lw">Love Wrapped</span><span class="by">by MAVA</span></div></div>${animate ? ANIM_JS : ''}</body></html>`;
}

function fitQuote(text) {
  let t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length > 150) t = t.slice(0, 147).replace(/\s+\S*$/, '') + '…';
  const size = t.length < 30 ? 104 : t.length < 60 ? 88 : t.length < 100 ? 72 : 60;
  return { t, size };
}

/**
 * stats: resultado de computeStats
 * opts: { lang, relationship, fontBase, names (sobrescribir nombres), year, stone (pickStone) }
 * Devuelve [{ id, html }] (hasta 17: las que no tienen datos se omiten)
 */
export function renderSlides(stats, opts = {}) {
  const lang = opts.lang || 'es';
  const rel = opts.relationship || 'pareja';
  const t = copy(lang);
  const f = formatters(lang, { yearUnknown: stats.yearUnknown });
  const names = shortNames(stats.participants, opts.names);
  const n = (p) => esc(names[p] || p);
  const ctx = { fontBase: opts.fontBase || '../assets/fonts', animate: !!opts.animate };
  const people = stats.participants;
  const year = opts.year || new Date().getFullYear();
  const slides = [];

  // 1. Portada
  const together = people.length === 2 ? `${n(people[0])} <span class="script gold" style="font-size:1.5em;line-height:0;vertical-align:-.12em;padding:0 .1em">&amp;</span> ${n(people[1])}` : people.map(n).join(', ');
  slides.push({
    id: '1-portada',
    html: page('night', `
      <div class="kicker">${lang === 'en' ? 'Christmas' : 'Navidad'} ${year}</div>
      <div style="margin:70px 0 30px">${star(110, PALETTE.gold)}</div>
      <div class="script" style="font-size:170px">${esc(t.coverKicker(rel))}</div>
      <div class="display" style="font-size:${people.length === 2 ? 92 : 64}px;margin-top:40px">${together}</div>
      <div class="rule"></div>
      <div class="sans" style="font-size:34px;font-weight:400;letter-spacing:.06em;color:var(--lilac)">${esc(t.coverLine(f.years(stats.period.spanDays), f.num(stats.totals.messages)))}</div>
    `, { ...ctx, seed: 11 }),
  });

  // 2. Primer mensaje
  const fm = stats.firstMessage || {};
  const q = fitQuote(fm.text);
  slides.push({
    id: '2-primer-mensaje',
    html: page('cream', `
      <div class="kicker">${esc(t.firstTitle)}</div>
      <div class="serif gold" style="font-size:280px;line-height:.75;margin-top:70px;height:150px;font-weight:300">“</div>
      <div class="serif it" style="font-size:${q.size}px;line-height:1.2;font-weight:500;color:var(--ink)">${withEmoji(q.t)}</div>
      <div class="script" style="font-size:84px;color:var(--indigo);margin-top:50px">${n(fm.author)}</div>
      <div class="rule"></div>
      <div class="sans" style="font-size:30px;letter-spacing:.08em;color:var(--indigo)">${esc(t.firstWhen(f.date(fm.date), f.time(fm.time)))}</div>
    `, { ...ctx, seed: 22 }),
  });

  // 3. Te amo
  const love = stats.love.perPerson;
  const sorted = [...people].sort((a, b) => love[b] - love[a]);
  const diff = sorted.length > 1 ? love[sorted[0]] - love[sorted[1]] : 0;
  const total = Math.max(1, stats.love.total);
  const colors = [PALETTE.cream, PALETTE.gold, PALETTE.periwinkle, '#F2B8C6'];
  const bar = people.map((p, i) => `<div style="width:${(love[p] / total) * 100}%;background:${colors[i % 4]}"></div>`).join('');
  const nameRow = people.length === 2
    ? `<div class="names"><span style="text-align:left">${n(people[0])}<b style="color:${colors[0]}">${f.num(love[people[0]])}</b></span><span style="text-align:right">${n(people[1])}<b style="color:${colors[1]}">${f.num(love[people[1]])}</b></span></div>`
    : `<div class="names" style="flex-wrap:wrap;gap:16px 40px;justify-content:center">${people.map((p, i) => `<span>${n(p)}<b style="color:${colors[i % 4]}">${f.num(love[p])}</b></span>`).join('')}</div>`;
  slides.push({
    id: '3-te-amo',
    html: page('velvet', `
      <div class="serif it" style="font-size:78px;font-weight:500">${esc(t.loveTitle(rel))}</div>
      <div class="num" style="font-size:330px;color:var(--cream);margin-top:40px">${f.num(stats.love.total)}</div>
      <div class="script" style="font-size:110px;color:var(--gold2);margin-top:-10px">${esc(t.times)}</div>
      <div class="split"><div class="bar">${bar}</div>${nameRow}</div>
      <div class="sans" style="font-size:30px;margin-top:56px;letter-spacing:.06em">${esc(t.loveWinner(names[sorted[0]], diff))} ${star(26, PALETTE.gold)}</div>
    `, { ...ctx, seed: 33 }),
  });

  // ¿Quién escribe más? (lo de "En números" del libro)
  {
    const per = stats.totals.perPerson;
    const tot = Math.max(1, stats.totals.messages);
    const ws = [...people].sort((a, b) => per[b] - per[a]);
    const pct = Math.round((per[ws[0]] / tot) * 100);
    const tie = people.length === 2 && pct <= 52;
    const wc = [PALETTE.indigo, PALETTE.gold, PALETTE.periwinkle, PALETTE.crimson];
    const wbar = people.map((p, i) => `<div style="width:${(per[p] / tot) * 100}%;background:${wc[i % 4]}"></div>`).join('');
    const wrow = people.length === 2
      ? `<div class="names" style="color:var(--ink)"><span style="text-align:left">${n(people[0])}<b style="color:${wc[0]}">${f.num(per[people[0]])}</b></span><span style="text-align:right">${n(people[1])}<b style="color:#9A7A2E">${f.num(per[people[1]])}</b></span></div>`
      : `<div class="names" style="flex-wrap:wrap;gap:16px 40px;justify-content:center;color:var(--ink)">${people.map((p, i) => `<span>${n(p)}<b style="color:${i === 1 ? '#9A7A2E' : wc[i % 4]}">${f.num(per[p])}</b></span>`).join('')}</div>`;
    const avg = Math.round(stats.totals.averagePerActiveDay || 0);
    slides.push({
      id: 'quien-escribe',
      html: page('dawn', `
        <div class="kicker">${esc(t.inNumbers)}</div>
        <div class="serif it" style="font-size:84px;font-weight:500;margin-top:70px;line-height:1.1;color:var(--ink)">${esc(tie ? t.writesTie : t.writesMore(names[ws[0]]))}</div>
        <div class="num" style="font-size:300px;margin-top:30px;color:var(--indigo);line-height:1">${pct}<span style="font-size:.4em">%</span></div>
        <div class="script" style="font-size:92px;color:var(--indigo);margin-top:4px">${esc(t.ofMessages)}</div>
        <div class="split" style="margin-top:60px"><div class="bar" style="background:rgba(64,64,127,.15)">${wbar}</div>${wrow}</div>
        <div style="display:flex;justify-content:center;gap:110px;margin-top:90px;color:var(--ink)">
          <div><div class="num" style="font-size:110px;color:var(--indigo);line-height:1">${f.num(stats.period.activeDays)}</div><div class="sans" style="font-size:28px;letter-spacing:.06em;margin-top:12px">${esc(t.daysTalking)}</div></div>
          <div><div class="num" style="font-size:110px;color:var(--indigo);line-height:1">${f.num(avg)}</div><div class="sans" style="font-size:28px;letter-spacing:.06em;margin-top:12px;max-width:330px">${esc(t.perDay)}</div></div>
        </div>
      `, { ...ctx, seed: 37 }),
    });
  }

  // 4. Nuestra hora: el reloj de 24 horas, con la hora favorita en dorado.
  const hist = stats.peakHour.histogram || [];
  const hMax = Math.max(1, ...hist);
  const peak = stats.peakHour.hour;
  const hBars = hist.map((v, h) => {
    const bh = Math.max(6, (v / hMax) * 300);
    return `<rect x="${h * 36 + 4}" y="${320 - bh}" width="26" height="${bh.toFixed(0)}" rx="13" fill="${h === peak ? PALETTE.gold : PALETTE.lilac}" opacity="${h === peak ? 1 : 0.35}"/>`;
  }).join('');
  const hLabels = [0, 6, 12, 18].map((h) => `<span style="position:absolute;left:${(h * 36 + 17) / 8.64}%;transform:translateX(-50%)">${esc(f.hour(h))}</span>`).join('');
  slides.push({
    id: '4-nuestra-hora',
    html: page('night', `
      <div class="kicker">${esc(t.ourHour)}</div>
      <div class="num" style="font-size:230px;margin-top:80px;line-height:1.1">${esc(f.hour(peak))}</div>
      <div class="sans" style="font-size:30px;letter-spacing:.08em;color:var(--gold2);margin-top:24px">${esc(t.ourHourNote())}</div>
      <div style="margin:90px auto 0;width:864px">
        <svg width="864" height="320" viewBox="0 0 864 320">${hBars}</svg>
        <div class="sans" style="position:relative;height:40px;margin-top:18px;font-size:24px;letter-spacing:.06em;color:var(--lilac);opacity:.8">${hLabels}</div>
      </div>
      <div class="serif it" style="font-size:64px;margin-top:70px">${withEmoji(t.hourMood(peak))}</div>
    `, { ...ctx, seed: 41 }),
  });

  // 5. Buenos días: un amanecer.
  const ms = stats.morningStarter;
  if (ms.daysCounted >= 5 && ms.top) {
    const pct = Math.round((ms.perPerson[ms.top] / ms.daysCounted) * 10);
    const totalM = Math.max(1, people.reduce((a, p) => a + (ms.perPerson[p] || 0), 0));
    const sun = `<svg width="520" height="280" viewBox="-260 -260 520 280" aria-hidden="true">
      ${Array.from({ length: 11 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 10; return `<line x1="${(Math.cos(a) * 170).toFixed(1)}" y1="${(Math.sin(a) * 170).toFixed(1)}" x2="${(Math.cos(a) * 235).toFixed(1)}" y2="${(Math.sin(a) * 235).toFixed(1)}" stroke="${PALETTE.gold}" stroke-width="8" stroke-linecap="round" opacity=".75"/>`; }).join('')}
      <path d="M-140 0 A140 140 0 0 1 140 0 Z" fill="${PALETTE.gold}"/>
      <line x1="-260" y1="2" x2="260" y2="2" stroke="${PALETTE.indigo}" stroke-width="4" opacity=".35"/></svg>`;
    slides.push({
      id: '5-buenos-dias',
      html: page('dawn', `
        <div class="kicker">${esc(t.morningKicker)}</div>
        <div style="margin-top:70px">${sun}</div>
        ${ms.tie ? `<div class="serif it" style="font-size:84px;margin-top:60px;line-height:1.15">${esc(t.morningTie)}</div>` : `
        <div class="script" style="font-size:150px;color:var(--indigo);margin-top:50px">${n(ms.top)}</div>
        <div class="serif it" style="font-size:66px;margin-top:10px">${esc(t.morningFirst)}</div>
        <div class="sans" style="font-size:30px;letter-spacing:.08em;color:var(--indigo);margin-top:30px">${esc(t.morningNote(pct))}</div>`}
        <div class="split" style="margin-top:80px"><div class="bar" style="background:rgba(64,64,127,.12)">${people.map((p, i) => `<div style="width:${((ms.perPerson[p] || 0) / totalM) * 100}%;background:${[PALETTE.gold, PALETTE.indigo, PALETTE.periwinkle, PALETTE.crimson][i % 4]}"></div>`).join('')}</div>
          <div class="names" style="${people.length > 2 ? 'flex-wrap:wrap;gap:16px 40px;justify-content:center' : ''}">${people.map((p, i) => `<span style="text-align:${people.length === 2 ? (i ? 'right' : 'left') : 'center'}">${n(p)}<b style="color:${[PALETTE.gold, PALETTE.indigo, PALETTE.periwinkle, PALETTE.crimson][i % 4]}">${f.num(ms.perPerson[p] || 0)}</b></span>`).join('')}</div></div>
      `, { ...ctx, seed: 51 }),
    });
  }

  // 6. La racha más larga: un punto por cada día.
  const sk = stats.longestStreak;
  if (sk.days >= 2) {
    const shown = Math.min(sk.days, 144);
    const dots = Array.from({ length: shown }, () => `<span style="width:30px;height:30px;border-radius:50%;background:var(--gold);display:block"></span>`).join('');
    slides.push({
      id: '6-racha',
      html: page('cream', `
        <div class="kicker">${esc(t.streakTitle)}</div>
        <div class="num" style="font-size:300px;margin-top:70px;color:var(--indigo);line-height:1">${f.num(sk.days)}</div>
        <div class="script" style="font-size:110px;color:var(--gold);margin-top:6px">${esc(t.streakDays)}</div>
        <div class="sans" style="font-size:30px;letter-spacing:.08em;color:var(--indigo);margin-top:20px">${esc(t.streakNote)}</div>
        <div style="display:grid;grid-template-columns:repeat(12,30px);gap:18px;justify-content:center;margin:80px auto 0">${dots}</div>
        ${sk.days > shown ? `<div class="serif it" style="font-size:40px;margin-top:24px;opacity:.7">+${f.num(sk.days - shown)}</div>` : ''}
        <div class="serif it" style="font-size:44px;margin-top:60px;color:var(--ink)">${esc(t.streakRange(f.date(sk.start), f.date(sk.end)))}</div>
      `, { ...ctx, seed: 63 }),
    });
  }

  // 7. El día que más hablamos.
  const rd = stats.recordDay;
  if (rd.date && rd.count > 0) {
    const avg = stats.totals.averagePerActiveDay || 0;
    const times = avg > 0 ? Math.round(rd.count / avg) : 0;
    slides.push({
      id: '7-dia-record',
      html: page('dusk', `
        <div class="kicker">${esc(t.recordTitle)}</div>
        <div style="margin:80px 0 40px">${star(70, PALETTE.gold)}</div>
        <div class="serif it" style="font-size:96px;line-height:1.1;font-weight:500">${esc(f.date(rd.date))}</div>
        <div class="rule"></div>
        <div class="num" style="font-size:280px;line-height:1">${f.num(rd.count)}</div>
        <div class="script goldl" style="font-size:96px;margin-top:10px">${esc(t.recordMsgs)}</div>
        ${times >= 2 ? `<div class="sans" style="font-size:32px;letter-spacing:.06em;margin-top:60px;color:var(--lilac)">${esc(t.recordTimes(f.num(times)))}</div>` : ''}
      `, { ...ctx, seed: 77 }),
    });
  }

  // Mes a mes (o día a día si el chat dura hasta 3 meses): cuánto hablaron en el tiempo.
  {
    const byDay = stats.daily && Object.keys(stats.daily).length > 1;
    let series = [];
    if (byDay) {
      const keys = Object.keys(stats.daily).sort();
      for (let d = new Date(`${keys[0]}T12:00:00Z`), end = new Date(`${keys[keys.length - 1]}T12:00:00Z`); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
        const k = d.toISOString().slice(0, 10);
        series.push([k, stats.daily[k] || 0]);
      }
    } else series = Object.entries(stats.monthly || {});
    if (series.length >= 2) {
      const W = 864;
      const H = 640;
      const mx = Math.max(1, ...series.map(([, v]) => v));
      const best = series.findIndex(([, v]) => v === mx);
      const bw = W / series.length;
      const gap = Math.min(10, bw * 0.25);
      const bars = series.map(([, v], i) => {
        const h = Math.max(4, (v / mx) * H);
        return `<rect x="${(i * bw + gap / 2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${Math.max(2, bw - gap).toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(10, (bw - gap) / 2).toFixed(1)}" fill="${i === best ? PALETTE.gold : PALETTE.periwinkle}" opacity="${i === best ? 1 : 0.6}"/>`;
      }).join('');
      const lab = (k) => (byDay ? f.date(k, { day: 'numeric', month: 'short' }) : f.date(`${k}-01`, stats.yearUnknown ? { month: 'short' } : { month: 'short', year: 'numeric' }));
      const bestLabel = byDay ? '' : f.date(`${series[best][0]}-01`, stats.yearUnknown ? { month: 'long' } : { month: 'long', year: 'numeric' });
      slides.push({
        id: 'mes-a-mes',
        html: page('cream', `
          <div class="kicker">${esc(byDay ? t.daysTitle : t.yearsTitle)}</div>
          ${byDay
            ? `<div class="serif it" style="font-size:72px;font-weight:500;margin-top:90px;line-height:1.15;color:var(--ink)">${esc(t.daysNote)}</div>
               <div class="script" style="font-size:80px;color:#9A7A2E;margin-top:24px">${esc(t.daysSummary(f.num(series.length), f.num(stats.totals.messages)))}</div>`
            : `<div class="sans" style="font-size:30px;letter-spacing:.08em;color:var(--indigo);margin-top:90px">${esc(t.bestMonth)}</div>
               <div class="serif it" style="font-size:110px;font-weight:500;margin-top:20px;line-height:1.1;color:var(--ink)">${esc(bestLabel)}</div>
               <div class="script" style="font-size:80px;color:#9A7A2E;margin-top:10px">${esc(t.monthMsgs(f.num(mx)))}</div>`}
          <div style="margin:120px auto 0;width:${W}px">
            <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${bars}</svg>
            <div class="sans" style="display:flex;justify-content:space-between;font-size:26px;letter-spacing:.06em;color:var(--indigo);opacity:.75;margin-top:20px"><span>${esc(lab(series[0][0]))}</span><span>${esc(lab(series[series.length - 1][0]))}</span></div>
          </div>
        `, { ...ctx, seed: 81 }),
      });
    }
  }

  // 8. Quién responde más rápido: un cronómetro.
  const rt = stats.responseTime;
  const fast = rt?.fastest;
  if (fast && rt.perPerson[fast]?.samples >= 10) {
    const others = people.filter((p) => p !== fast && rt.perPerson[p]?.samples >= 10);
    const watch = `<svg width="230" height="260" viewBox="-115 -140 230 260" aria-hidden="true">
      <rect x="-22" y="-138" width="44" height="26" rx="8" fill="${PALETTE.gold}"/>
      <circle r="100" fill="none" stroke="${PALETTE.gold}" stroke-width="10"/>
      ${Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return `<line x1="${(Math.sin(a) * 78).toFixed(1)}" y1="${(-Math.cos(a) * 78).toFixed(1)}" x2="${(Math.sin(a) * 88).toFixed(1)}" y2="${(-Math.cos(a) * 88).toFixed(1)}" stroke="${PALETTE.lilac}" stroke-width="4" stroke-linecap="round"/>`; }).join('')}
      <line x1="0" y1="0" x2="48" y2="-48" stroke="${PALETTE.cream}" stroke-width="8" stroke-linecap="round"/>
      <circle r="9" fill="${PALETTE.cream}"/></svg>`;
    slides.push({
      id: '8-responde-rapido',
      html: page('night', `
        <div class="kicker">${esc(t.replyTitle)}</div>
        <div style="margin-top:70px">${watch}</div>
        <div class="script" style="font-size:150px;margin-top:40px">${n(fast)}</div>
        <div class="serif it" style="font-size:56px;margin-top:10px;color:var(--lilac)">${esc(t.replyTypical)}</div>
        <div class="num" style="font-size:200px;margin-top:20px;color:var(--gold2);line-height:1.05">${esc(f.duration(rt.perPerson[fast].medianMinutes))}</div>
        ${others.length ? `<div class="rule"></div>${others.slice(0, 3).map((p) => `<div class="sans" style="font-size:32px;letter-spacing:.04em;margin-top:12px;color:var(--lilac)">${esc(t.replyOther(names[p], f.duration(rt.perPerson[p].medianMinutes)))}</div>`).join('')}` : ''}
      `, { ...ctx, seed: 88 }),
    });
  }

  // 9. Esto es solo nuestro (palabras) / Solo nosotros entendemos (frases).
  const picks = stats.insideJokes.picks || [];
  if (picks.length) {
    const jokeSize = picks.length === 1 ? 150 : picks.length === 2 ? 112 : 92;
    // Una palabra suelta no es una broma: con solo palabras, "Esto es solo nuestro".
    const hasJoke = picks.some((p) => /\s/.test(p.text.trim()));
    slides.push({
      id: '9-solo-nuestro',
      html: page('cream', `
        <div class="kicker">${esc(t.jokes)}</div>
        <div class="script" style="font-size:130px;color:var(--indigo);margin-top:60px">${esc(hasJoke ? t.onlyUsTitle : t.onlyOursTitle)}</div>
        <div class="rule" style="margin:70px auto"></div>
        ${picks.map((p) => `<div class="serif it" style="font-size:${jokeSize}px;font-weight:500;line-height:1.2">“${withEmoji(p.text)}”</div>`).join('')}
        <div class="rule" style="margin:70px auto 0"></div>
      `, { ...ctx, seed: 55 }),
    });
  }

  // 10. Emoji favorito.
  const emojiPeople = people.slice(0, 3).filter((p) => stats.emojis.perPerson[p]?.favorite);
  if (emojiPeople.length) {
    slides.push({
      id: '10-emoji',
      html: page('dawn', `
        <div class="kicker">${esc(t.favEmoji)}</div>
        <div class="emoji-row" style="margin-top:90px;gap:${emojiPeople.length > 2 ? 60 : 120}px">${emojiPeople.map((p) => {
          const e = stats.emojis.perPerson[p];
          return `<div><div class="e emoji" style="font-size:${emojiPeople.length > 2 ? 170 : 230}px">${esc(e.favorite.emoji)}</div>
            <div class="who">${n(p)}</div>
            <div class="n">×${f.num(e.favorite.count)}</div>
            <div class="emoji" style="font-size:64px;margin-top:40px;letter-spacing:12px">${e.top.slice(1, 4).map((x) => esc(x.emoji)).join('')}</div></div>`;
        }).join('')}</div>
        <div class="serif it" style="font-size:52px;margin-top:100px;color:var(--indigo)">${esc(t.emojiNote)}</div>
      `, { ...ctx, seed: 101 }),
    });
  }
  // 6-8. Fotos, notas de voz y risas: una slide para cada una, con su idea visual.
  const top = (o) => {
    let b = null;
    for (const p of people) if (b === null || o[p] > o[b]) b = p;
    return b && o[b] > 0 ? b : null;
  };
  let rs = 9; // azar fijo para los adornos
  const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);

  // Fotos: polaroids apiladas
  if (stats.media.photo.total > 0) {
    const fills = [
      `radial-gradient(90% 90% at 50% 30%,#2E2E6B,var(--midnight))`,
      `linear-gradient(160deg,var(--blush),var(--lilac) 60%,var(--sky))`,
      `radial-gradient(90% 90% at 50% 30%,#A52541,var(--crimson2))`,
    ];
    const pol = (rot, x, y, fill, inner, caption) => `<div class="pol" style="position:absolute;left:50%;top:${y}px;width:560px;margin-left:${x - 280}px;transform:rotate(${rot}deg);background:#fff;padding:30px 30px 0;box-shadow:0 30px 60px rgba(28,28,69,.22),0 4px 10px rgba(28,28,69,.12)">
        <div style="height:520px;background:${fill};display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden">${inner}</div>
        <div style="height:150px;display:flex;align-items:center;justify-content:center">${caption}</div>
      </div>`;
    slides.push({
      id: '11-fotos',
      html: page('cream', `
        <div class="kicker">${esc(t.albumKicker)}</div>
        <div class="serif it" style="font-size:58px;font-weight:500;margin-top:40px;line-height:1.15">${esc(t.albumLine)}</div>
        <div style="position:relative;height:820px;margin-top:40px">
          ${pol(-9, -60, 40, fills[1], star(120, PALETTE.gold, 0.8), '')}
          ${pol(7, 70, 20, fills[2], star(90, PALETTE.goldLight, 0.9), '')}
          ${pol(-2, 0, 70, fills[0], `${starField(500, 520, 40, 5)}<div class="num" style="position:relative;font-size:200px;color:var(--cream)">${f.num(stats.media.photo.total)}</div>`, `<span class="script" style="font-size:86px;color:var(--ink)">${esc(t.photosWord)}</span>`)}
          <div style="position:absolute;left:50%;top:30px;margin-left:-90px;width:180px;height:56px;background:rgba(142,27,53,.82);transform:rotate(-4deg)"></div>
        </div>
        ${stats.media.photo.top ? `<div class="sans" style="font-size:34px;letter-spacing:.03em;margin-top:30px">${withEmoji(t.camera(names[stats.media.photo.top]))}</div>` : ''}
      `, { ...ctx, seed: 61 }),
    });
  }

  // Notas de voz: onda de sonido
  if (stats.media.audio.total > 0) {
    const vt = stats.voiceTime; // null si el chat no traía los audios
    let bars = '';
    const N = 34;
    for (let i = 0; i < N; i++) {
      const env = Math.sin((i / (N - 1)) * Math.PI);
      const h = 30 + env * (60 + rnd() * 190);
      bars += `<rect x="${i * 24}" y="${(300 - h) / 2}" width="12" height="${h.toFixed(0)}" rx="6" fill="${i < N * 0.62 ? PALETTE.gold : PALETTE.lilac}" opacity="${i < N * 0.62 ? 1 : 0.45}"/>`;
    }
    slides.push({
      id: '12-notas-de-voz',
      html: page('night', `
        <div class="kicker">${esc(t.voiceKicker)}</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:36px;margin-top:${vt ? 70 : 110}px">
          <div style="width:150px;height:150px;border-radius:50%;border:3px solid var(--gold);display:flex;align-items:center;justify-content:center;flex:none">
            <svg width="54" height="62" viewBox="0 0 54 62"><path d="M6 4 L50 31 L6 58 Z" fill="${PALETTE.gold}"/></svg>
          </div>
          <svg class="wave" width="${N * 24}" height="300" viewBox="0 0 ${N * 24} 300" style="max-width:640px">${bars}</svg>
        </div>
        ${vt ? `
        <div class="num" style="font-size:190px;margin-top:70px">${f.num(stats.media.audio.total)}</div>
        <div class="script goldl" style="font-size:84px;margin-top:-4px">${esc(t.voiceWord)}</div>
        <div style="width:120px;height:2px;background:var(--gold);opacity:.6;margin:46px auto 40px"></div>
        <div class="serif it" style="font-size:60px;line-height:1.15"><span class="num" style="font-style:normal;font-size:84px;color:var(--gold2)">${esc(f.talk(vt.seconds))}</span><br>${esc(t.voiceListening)}</div>
        ${vt.top && !vt.tie ? `<div class="sans" style="font-size:32px;letter-spacing:.03em;margin-top:56px;color:var(--lilac)">${withEmoji(t.micTime(names[vt.top], f.talk(vt.perPerson[vt.top])))}</div>` : ''}
        ${vt.longest ? `<div class="sans" style="font-size:28px;letter-spacing:.03em;margin-top:18px;color:var(--lilac);opacity:.8">${withEmoji(t.longestVoice(names[vt.longest.author], f.talk(vt.longest.seconds, { seconds: true })))}</div>` : ''}
        ` : `
        <div class="num" style="font-size:230px;margin-top:90px">${f.num(stats.media.audio.total)}</div>
        <div class="script goldl" style="font-size:96px;margin-top:-4px">${esc(t.voiceWord)}</div>
        ${stats.media.audio.top ? `<div class="sans" style="font-size:34px;letter-spacing:.03em;margin-top:60px;color:var(--lilac)">${withEmoji(t.mic(names[stats.media.audio.top]))}</div>` : ''}
        `}
      `, { ...ctx, seed: 71 }),
    });
  }

  // Risas: fondo lleno de "ja ja ja"
  if (stats.laughs.total > 0) {
    // Posiciones a mano: solo en los bordes, lejos del número, del texto y de la marca.
    const syl = t.laughSyllable;
    const cols = [PALETTE.indigo, PALETTE.gold, PALETTE.crimson, PALETTE.periwinkle];
    const SPOTS = [
      // [x, y, tamaño, repeticiones, giro, fuente]
      [70, 150, 70, 2, -8, 's'], [430, 90, 110, 1, 6, 'c'], [700, 210, 90, 3, -12, 's'],
      [150, 330, 140, 2, 10, 'c'], [620, 380, 60, 1, -4, 'c'], [860, 300, 120, 1, 14, 's'],
      [-40, 520, 90, 3, -16, 's'], [800, 500, 70, 2, 8, 'c'],
      [-30, 1380, 120, 2, 12, 'c'], [560, 1400, 80, 3, -10, 's'], [820, 1350, 150, 1, -6, 's'],
      [120, 1560, 70, 1, 4, 'c'], [380, 1600, 130, 2, -14, 's'],
      [60, 1780, 100, 3, 8, 'c'], [500, 1800, 70, 2, -6, 's'],
    ];
    const jas = SPOTS.map(([x, y, size, reps, rot, font], i) =>
      `<div class="ja" style="position:absolute;left:${x}px;top:${y}px;font-family:${font === 's' ? 'var(--script)' : 'var(--serif)'};font-style:italic;font-size:${size}px;line-height:1;color:${cols[i % 4]};opacity:${(0.22 + (i % 5) * 0.07).toFixed(2)};transform:rotate(${rot}deg);white-space:nowrap">${syl.repeat(reps)}</div>`,
    ).join('');
    const lw = top(stats.laughs.perPerson);
    slides.push({
      id: '13-risas',
      html: page('dawn', `
        <div style="position:fixed;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;z-index:0">${jas}</div>
        <div style="position:relative;z-index:1">
          <div class="kicker">${esc(t.laughKicker)}</div>
          <div style="margin:60px auto 0;width:720px;padding:70px 40px 64px;border-radius:360px;background:var(--cream);box-shadow:0 30px 80px rgba(64,64,127,.18)">
            <div class="num" style="font-size:220px;color:var(--crimson)">${f.num(stats.laughs.total)}</div>
            <div class="script" style="font-size:96px;color:var(--gold);margin-top:-6px">${esc(t.laughWord)}</div>
          </div>
          ${lw ? `<div class="sans" style="font-size:34px;letter-spacing:.03em;margin-top:70px">${withEmoji(t.laughWho(names[lw]))}</div>` : ''}
        </div>
      `, { ...ctx, seed: 81, sky: false }),
    });
  }

  // 14. El termómetro
  const lt = stats.loveTemperature.score;
  const dl = stats.dramaLevel.score;
  const stars10 = (k, on, off) => `<div class="stars10">${Array.from({ length: 10 }, (_, i) => star(k, i < on ? PALETTE.gold : off, i < on ? 1 : 0.35)).join('')}</div>`;
  slides.push({
    id: '14-termometro',
    html: page('dusk', `
      <div class="kicker">${esc(t.thermoTitle)}</div>
      <div style="margin-top:110px">
        <div class="serif it" style="font-size:64px">${esc(t.loveTemp)}</div>
        <div class="num" style="font-size:260px;margin-top:10px">${lt}<span style="font-size:.45em;opacity:.7">/10</span></div>
        ${stars10(52, lt, PALETTE.cream)}
      </div>
      <div class="rule" style="margin:100px auto"></div>
      <div>
        <div class="serif it" style="font-size:64px">${esc(t.drama)}</div>
        <div class="num" style="font-size:200px;margin-top:10px">${dl}<span style="font-size:.45em;opacity:.7">/10</span></div>
        <div class="sans" style="font-size:32px;letter-spacing:.08em;color:var(--gold2);margin-top:10px">${esc(t.dramaNote(dl))}</div>
      </div>
    `, { ...ctx, seed: 66 }),
  });

  // ¿Quién pidió más perdón? (versión juguetona de las peleas; solo si hay suficientes)
  const ap = stats.apologies;
  if (ap && ap.total >= 3) {
    const per = ap.perPerson || {};
    const winner = !ap.tie && ap.top;
    const row = people
      .slice()
      .sort((a, b) => (per[b] || 0) - (per[a] || 0))
      .slice(0, 4)
      .map((p) => `<div><div class="num" style="font-size:120px;color:var(--indigo);line-height:1">${f.num(per[p] || 0)}</div><div class="sans" style="font-size:30px;letter-spacing:.06em;margin-top:12px">${n(p)}</div></div>`)
      .join('');
    slides.push({
      id: 'perdon',
      html: page('dawn', `
        <div class="kicker">${esc(t.sorryKicker)}</div>
        <div class="serif it" style="font-size:96px;font-weight:500;margin-top:70px;line-height:1.1;color:var(--ink)">${esc(t.sorryTitle)}</div>
        ${winner
          ? `<div class="script" style="font-size:170px;color:var(--indigo);margin-top:60px;line-height:1">${n(winner)}</div>
             <div class="sans" style="font-size:32px;letter-spacing:.08em;margin-top:30px;color:var(--ink)">${esc(t.sorryTimes(f.num(per[winner] || 0)))}</div>`
          : `<div class="script" style="font-size:120px;color:var(--indigo);margin-top:60px;line-height:1.1">${esc(t.sorryTie)}</div>`}
        <div style="display:flex;justify-content:center;gap:110px;margin-top:100px;color:var(--ink)">${row}</div>
        <div class="rule" style="margin:90px auto 50px"></div>
        <div class="serif it" style="font-size:54px;color:var(--ink)">${withEmoji(t.sorryNote2(rel))}</div>
      `, { ...ctx, seed: 88 }),
    });
  }

  // 15. Cierre: Feliz Navidad.
  slides.push({
    id: '15-feliz-navidad',
    html: page('velvet', `
      <div class="kicker">${lang === 'en' ? 'Christmas' : 'Navidad'} ${year}</div>
      <div style="margin:90px 0 50px">${star(130, PALETTE.gold)}</div>
      <div class="script" style="font-size:150px;line-height:1.1">${esc(t.merry(rel))}</div>
      <div class="display" style="font-size:${people.length === 2 ? 76 : 56}px;margin-top:50px">${together}</div>
      <div class="rule" style="margin:80px auto"></div>
      <div class="serif it" style="font-size:66px">${esc(t.endLine)}</div>
    `, { ...ctx, seed: 116 }),
  });

  // 16. La joya: la piedra de su historia (aniversario, cumpleaños o el mes en que empezaron).
  const st = opts.stone;
  if (st) {
    const monthName = new Date(2026, st.month - 1, 1).toLocaleDateString(lang === 'en' ? 'en-US' : 'es-CO', { month: 'long' });
    const name = esc(st.stone[lang] || st.stone.es);
    const why = esc(t.stoneWhy[st.reason](monthName));
    const cta = `
        <div class="sans" style="font-size:26px;letter-spacing:.12em;text-transform:uppercase;color:var(--indigo);margin-top:18px">${why}</div>
        <div class="serif" style="font-size:42px;line-height:1.25;color:var(--ink);max-width:760px;margin:34px auto 0">${withEmoji(t.stoneCta).replace(' DM ', ' DM<br>')}</div>
        <div class="sans" style="font-size:30px;font-weight:600;letter-spacing:.14em;color:var(--gold);margin-top:20px">@MAVAJEWELRY.CO</div>`;
    // Con foto de MAVA: todo en posiciones fijas (la foto se pinta encima en el canvas).
    const P = { x: 200, y: 560, s: 680 };
    const over = st.photo
      ? `<div style="position:absolute;left:96px;right:96px;top:200px;height:330px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center">
          <div class="kicker">${esc(t.stoneKicker)}</div>
          <div class="script" style="font-size:92px;line-height:1.05;color:var(--indigo);margin-top:26px">${esc(t.stoneTitle).replace(', ', ',<br>')}</div>
        </div>
        <div style="position:absolute;left:${P.x}px;top:${P.y}px;width:${P.s}px;height:${P.s}px;border-radius:36px;overflow:hidden;background:#F3EEE8;box-shadow:0 30px 70px rgba(42,37,80,.16)">
          <img src="${esc(st.photo)}" alt="" data-photo data-x="${P.x}" data-y="${P.y}" data-s="${P.s}" data-r="36" data-z="${st.kind === 'cadena' ? 1.25 : 1.45}" style="display:block;width:100%;height:100%;object-fit:cover;transform:scale(${st.kind === 'cadena' ? 1.25 : 1.45})">
        </div>
        <div class="sans" style="position:absolute;left:0;right:0;top:${P.y + P.s + 14}px;font-size:19px;letter-spacing:.1em;color:var(--indigo);opacity:.55">${esc(t.stoneIllustrative)}</div>
        <div style="position:absolute;left:96px;right:96px;top:${P.y + P.s + 66}px">
          <div class="serif it" style="font-size:92px;font-weight:500;color:var(--ink);line-height:1">${name}</div>${cta}
        </div>`
      : '';
    slides.push({
      id: '16-joya',
      html: st.photo
        ? page('cream', '', { ...ctx, seed: 117, over })
        : page('cream', `
        <div class="kicker">${esc(t.stoneKicker)}</div>
        <div class="script" style="font-size:104px;color:var(--indigo);margin-top:36px">${esc(t.stoneTitle)}</div>
        <div style="margin:70px 0 50px">${gemSvg(st.stone, '400px', 'gem')}</div>
        <div class="serif it" style="font-size:108px;font-weight:500;color:var(--ink);line-height:1">${name}</div>
        <div class="rule" style="margin:40px auto 0"></div>${cta}
      `, { ...ctx, seed: 117 }),
    });
  }

  // Números en orden según las que sí salieron (algunas se omiten si no hay datos).
  return slides.map((sl, i) => ({ ...sl, id: `${i + 1}-${sl.id.replace(/^\d+-/, '')}` }));
}
