// Houle — front sans build. Les contenus utilisateurs passent toujours par textContent (jamais innerHTML).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const h = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v; else if (k === 'style') n.style.cssText = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); }
  kids.flat().forEach((c) => n.append(c)); return n;
};
const s = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); kids.forEach((c) => n.append(c)); return n; };
async function api(url, opt = {}) {
  const r = await fetch(url, opt); const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error || 'Erreur réseau'), { details: body.details, status: r.status });
  return body;
}
const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n);
const dec = (n, d = 1) => Number(n).toFixed(d).replace('.', ',');
const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 3200); };
const hm = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;

// ---------- Apparition au scroll, boutons magnétiques, titre mot par mot ----------
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
const watch = () => $$('.reveal:not(.in)').forEach((el) => io.observe(el));
(() => {
  const t = $('#hero-title'); const words = t.textContent.trim().split(' '); t.setAttribute('aria-label', t.textContent.trim()); t.textContent = '';
  words.forEach((w, i) => t.append(h('span', { class: `w ${w.startsWith('compte') ? 'hl' : ''}`, 'aria-hidden': 'true', style: `--i:${i}` }, h('i', {}, w))));
})();
addEventListener('pointermove', (e) => {
  if (calm()) return; const b = e.target.closest?.('.mag'); if (!b) return;
  const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.15}px,${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
});
addEventListener('pointerout', (e) => { const b = e.target.closest?.('.mag'); if (b) b.style.transform = ''; });

// ---------- Eau interactive (canvas) : réagit au curseur, aux clics et au toucher ----------
function initWater(c) {
  const ctx = c.getContext('2d'); let W, H, t = 0, mx = -999, boost = 0, vis = false, running = false, col = {}; const ripples = [];
  const readCol = () => { const st = getComputedStyle(document.documentElement); col = { a: st.getPropertyValue('--wave1').trim(), b: st.getPropertyValue('--wave2').trim(), c: st.getPropertyValue('--wave3').trim() }; };
  const size = () => { const D = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = W * D; c.height = H * D; ctx.setTransform(D, 0, 0, D, 0, 0); };
  const L = [{ k: 'a', base: 0.36, amp: 24, f: 0.006, sp: 0.6, ph: 0 }, { k: 'b', base: 0.5, amp: 22, f: 0.01, sp: -0.8, ph: 2 }, { k: 'c', base: 0.66, amp: 18, f: 0.014, sp: 1.1, ph: 4 }, { k: 'a', base: 0.82, amp: 12, f: 0.019, sp: -1.4, ph: 1 }];
  function draw() {
    ctx.clearRect(0, 0, W, H); boost *= 0.95;
    for (const l of L) {
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) { const d = x - mx; ctx.lineTo(x, H * l.base + Math.sin(x * l.f + t * l.sp + l.ph) * l.amp + Math.sin(x * l.f * 2.3 + t * l.sp * 1.4) * l.amp * 0.35 - Math.exp(-(d * d) / 24200) * boost * l.amp * 1.6); }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = col[l.k]; ctx.fill();
    }
    ctx.strokeStyle = col.c; ctx.lineWidth = 2;
    for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += 2.2; r.a -= 0.012; if (r.a <= 0) { ripples.splice(i, 1); continue; } ctx.globalAlpha = r.a; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, 6.283); ctx.stroke(); }
    ctx.globalAlpha = 1; t += 0.03;
  }
  function loop() { if (!vis) { running = false; return; } draw(); requestAnimationFrame(loop); }
  const start = () => { if (!running && vis) { running = true; requestAnimationFrame(loop); } };
  const hero = c.parentElement, add = (e, big) => { const r = c.getBoundingClientRect(); ripples.push({ x: e.clientX - r.left, y: Math.max(H * 0.35, Math.min(H - 10, e.clientY - r.top)), r: 4, a: big ? 0.7 : 0.4 }); };
  hero.addEventListener('pointermove', (e) => { mx = e.clientX - c.getBoundingClientRect().left; boost = Math.min(1, boost + 0.18); if (Math.random() < 0.08) add(e); });
  hero.addEventListener('pointerdown', (e) => { add(e, true); boost = 1; });
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; start(); }).observe(c);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readCol);
  addEventListener('resize', size); readCol(); size(); if (calm()) draw();
}
initWater($('#water'));
// Scène 3D : chargée à part pour que le site reste utilisable sans WebGL (repli : eau 2D)
const s3d = import('./scene3d.js').catch(() => null);
s3d.then((m) => { if (!m) return; const hs = m.mountScene($('#stage'), { mode: 'hero', seed: 'hero' }); if (hs) $('#water').style.display = 'none'; else $('#stage').style.display = 'none'; });
let spotScene = null;
function countUp(el, to, suffix = '') {
  const d = !Number.isInteger(to); if (calm()) { el.textContent = (d ? dec(to) : fmt(to)) + suffix; return; }
  const t0 = performance.now(); const tick = (t) => { const p = Math.min(1, (t - t0) / 1500), e = 1 - (1 - p) ** 3; el.textContent = (d ? dec(to * e) : fmt(Math.round(to * e))) + suffix; if (p < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}

// ---------- Routeur avec transitions de vue ----------
const pages = ['accueil', 'conditions', 'session', 'tableau'];
const titles = { accueil: 'Accueil', conditions: 'Conditions', session: 'Ma session', tableau: 'Vue Surfrider' };
let first = true;
function route() {
  const id = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'accueil';
  const apply = () => {
    pages.forEach((p) => { $('#' + p).hidden = p !== id; });
    $$('.nav a').forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    document.title = `${titles[id]} — Houle`; scrollTo(0, 0); $('#contenu').focus({ preventScroll: true }); watch();
  };
  if (document.startViewTransition && !calm() && !first) document.startViewTransition(apply); else apply();
  first = false; ({ accueil: loadHome, conditions: loadConditions, tableau: loadDashboard, session: renderCarnet })[id]();
}
addEventListener('hashchange', route);

// ---------- Données de référence ----------
let meta; async function loadMeta() { if (!meta) meta = await api('/api/spots'); return meta; }

// ---------- Accueil ----------
async function loadHome() {
  try {
    const [{ totals }, { spots }, { alerts }] = await Promise.all([api('/api/stats'), loadMeta(), api('/api/alerts')]);
    $$('[data-count]').forEach((el) => countUp(el, totals[el.dataset.count]));
    const lvl = Object.fromEntries(alerts.map((a) => [a.id, a.level === 'alerte' ? 'alr' : 'vig']));
    const track = $('#mq'); track.textContent = '';
    for (let k = 0; k < 2; k++) spots.forEach((x) => track.append(h('span', {}, h('i', { class: lvl[x.id] || '' }), `${x.name} · ${x.city}`)));
    const card = $('#home-alert'); card.className = `card alert-card reveal in ${alerts.length ? (alerts.some((a) => a.level === 'alerte') ? 'alr' : 'vig') : 'ok'}`;
    $('#home-alert-t').textContent = alerts.length ? `${alerts.length} spot${alerts.length > 1 ? 's' : ''} sous surveillance` : 'Aucune alerte en cours';
    $('#home-alert-p').textContent = alerts.length ? alerts.slice(0, 3).map((a) => a.spot).join(', ') + ' : plusieurs signalements récents.' : 'Aucun spot ne dépasse les seuils de signalement sur 14 jours.';
  } catch { /* l'accueil reste lisible sans les chiffres */ }
}

// ---------- Conditions ----------
const dirName = (d) => ['Nord', 'Nord-Est', 'Est', 'Sud-Est', 'Sud', 'Sud-Ouest', 'Ouest', 'Nord-Ouest'][Math.round(d / 45) % 8];
const ratingText = (v) => (v >= 4 ? 'Excellentes' : v >= 3 ? 'Bonnes' : v >= 2 ? 'Correctes' : 'Difficiles');
async function loadConditions() {
  const sel = $('#spot-select'), { spots } = await loadMeta();
  if (!sel.options.length) { spots.forEach((x) => sel.append(h('option', { value: x.id }, `${x.name} — ${x.city}`))); sel.value = localStorage.getItem('houle-spot') || spots[0].id; sel.addEventListener('change', () => { localStorage.setItem('houle-spot', sel.value); loadConditions(); }); }
  const box = $('#cond'); box.textContent = '';
  try { const c = await api(`/api/conditions?spot=${sel.value}`); renderConditions(box, c); await showSpot3D(c); } catch { box.append(h('p', { class: 'note' }, 'Conditions indisponibles pour le moment.')); }
  watch();
}
async function showSpot3D(c) {
  const m = await s3d, wrap = $('.stage-wrap'); if (!m) { wrap.hidden = true; return; }
  if (!spotScene) spotScene = m.mountScene($('#spot3d'), { mode: 'spot', seed: c.spot.id }); if (!spotScene) { wrap.hidden = true; return; }
  const t = c.traffic, lit = Math.min(8, c.community.litter30); spotScene.setTraffic({ ...t, litter: lit });
  const lg = $('#legend3d'); lg.textContent = '';
  [[t.waterUsers, 'pratiquant', 'pratiquants'], [t.boatsSail, 'bateau à voile', 'bateaux à voile'], [t.boatsFishing, 'bateau de pêche', 'bateaux de pêche'], [t.boatsLeisure, 'bateau de loisir', 'bateaux de loisir'], [c.community.litter30, 'signalement de déchets', 'signalements de déchets']].forEach(([n, one, many]) => { if (n) lg.append(h('span', {}, `${n} ${n > 1 ? many : one}`)); });
  lg.append(h('p', { class: 'lg' }, t.basedOn ? `Vue 3D illustrative : moyenne des fréquentations déclarées par les surfeurs de ${c.spot.name} (${t.basedOn} sessions). La caméra tourne autour du spot.` : 'Aucune fréquentation déclarée sur ce spot pour le moment.'));
}
function ring(value, max, text, sub) {
  const C = 2 * Math.PI * 70, d = (value / max) * C;
  return s('svg', { class: 'ring', viewBox: '0 0 170 170', role: 'img', 'aria-label': `${text} ${sub}` }, s('circle', { class: 'bgc', cx: 85, cy: 85, r: 70 }), s('circle', { class: 'fg', cx: 85, cy: 85, r: 70, style: `--d:${d};transform:rotate(-90deg);transform-origin:center` }), s('text', { x: 85, y: 92, 'text-anchor': 'middle', fill: 'currentColor', 'font-size': 34, 'font-weight': 800, 'font-family': 'Bricolage Grotesque, Inter, sans-serif' }, text), s('text', { x: 85, y: 114, 'text-anchor': 'middle', fill: 'currentColor', 'font-size': 12, opacity: 0.6 }, sub));
}
function renderConditions(box, c) {
  const badge = $('#src-badge'); const sim = c.source !== 'open-meteo'; badge.className = `badge ${sim ? 'sim' : ''}`; badge.textContent = ''; badge.append(h('i'), sim ? 'Simulation de démonstration' : 'Données marines réelles · Open-Meteo');
  let i = 0; const R = (el, cls = '') => { el.classList.add('reveal'); if (cls) el.classList.add(cls); el.style.setProperty('--d', `${i++ * 0.08}s`); return el; };
  const k = c.community, ok = k.polluted30 === 0 && k.symptomatic30 === 0;
  box.append(
    R(h('article', { class: 'card' }, h('span', { class: 'label' }, 'Conditions de surf'), ring(c.score, 5, `${dec(c.score)}/5`, ratingText(c.score)), h('p', {}, `Eau à ${dec(c.water.temp)} °C`), h('p', { class: 'hint' }, `Fond marin : ${c.seabed} (indicatif)`), h('a', { class: 'linkbtn', href: c.webcam, target: '_blank', rel: 'noopener noreferrer' }, 'Chercher la webcam du spot ↗')), 'score'),
    R(h('article', { class: 'card' }, h('span', { class: 'label' }, 'Houle'), h('p', { class: 'big' }, dec(c.swell.height), h('small', {}, ' m')), h('p', {}, `${c.swell.period} s · de l’${dirName(c.swell.dir)}`), h('div', { class: 'gauge', style: `--v:${Math.min(1, c.swell.height / 4)}`, 'aria-hidden': 'true' }, h('span', { class: 'fill' })))),
    R(h('article', { class: 'card' }, h('span', { class: 'label' }, 'Vent'), h('p', { class: 'big' }, String(c.wind.speed), h('small', {}, ' km/h')), (() => {
      const svg = s('svg', { class: 'compass', viewBox: '0 0 150 150', 'aria-hidden': 'true' }, s('circle', { cx: 75, cy: 75, r: 68, fill: 'none', stroke: 'currentColor', opacity: 0.2, 'stroke-width': 2 }), s('circle', { cx: 75, cy: 75, r: 46, fill: 'none', stroke: 'currentColor', opacity: 0.12, 'stroke-dasharray': '3 6' }));
      [['N', 75, 20], ['E', 133, 80], ['S', 75, 140], ['O', 17, 80]].forEach(([t, x, y]) => svg.append(s('text', { x, y, 'text-anchor': 'middle', fill: 'currentColor', opacity: 0.6, 'font-size': 13, 'font-weight': 700 }, t)));
      const n = s('g', { class: 'needle', style: 'transform:rotate(0deg)' }, s('path', { d: 'M75 24 L84 78 L75 70 L66 78 Z', fill: 'var(--ocean)' }), s('circle', { cx: 75, cy: 75, r: 5, fill: 'var(--solid)', stroke: 'var(--ocean)', 'stroke-width': 2 }));
      svg.append(n); setTimeout(() => (n.style.transform = `rotate(${c.wind.dir}deg)`), 80); return svg;
    })(), h('p', {}, `Vent de ${dirName(c.wind.dir).toLowerCase()}`))),
    R((() => {
      const pts = c.tide.series, W = 300, H = 110, mx = Math.max(...pts) + 0.3, mn = Math.min(...pts) - 0.3;
      const xy = pts.map((v, j) => [(j / 24) * W, H - ((v - mn) / (mx - mn)) * H]), line = xy.map((p, j) => `${j ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
      const nx = (c.hour / 24) * W, ny = H - ((c.tide.now - mn) / (mx - mn)) * H, rising = pts[Math.min(24, Math.ceil(c.hour) + 1)] > pts[Math.floor(c.hour)];
      const svg = s('svg', { class: 'tide', viewBox: `0 0 ${W} ${H + 6}`, role: 'img', 'aria-label': `Marée ${rising ? 'montante' : 'descendante'}` }, s('defs', {}, s('linearGradient', { id: 'tg', x1: 0, x2: 0, y1: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#00c2b8', 'stop-opacity': 0.4 }), s('stop', { offset: 1, 'stop-color': '#00c2b8', 'stop-opacity': 0 }))),
        s('path', { d: `${line} L${W} ${H} L0 ${H} Z`, fill: 'url(#tg)' }), s('path', { class: 'line', d: line, fill: 'none', stroke: 'var(--ocean)', 'stroke-width': 3, 'stroke-linecap': 'round' }), s('line', { x1: nx, x2: nx, y1: 0, y2: H, stroke: 'var(--coral)', 'stroke-dasharray': '3 4' }), s('circle', { cx: nx, cy: ny, r: 6, fill: 'var(--coral)' }));
      return h('article', { class: 'card' }, h('span', { class: 'label' }, 'Niveau de la mer · aujourd’hui'), h('p', { class: 'big txt' }, `${rising ? 'Marée montante' : 'Marée descendante'}`, h('small', {}, ` · ${c.tide.now >= 0 ? '+' : ''}${dec(c.tide.now, 1)} m`)), svg, c.tideLive ? '' : h('p', { class: 'hint' }, 'Courbe simulée.'));
    })(), 'wide'),
    R(h('article', { class: 'card' }, h('span', { class: 'label' }, 'Signalements des surfeurs · 30 jours'), h('p', { class: 'big' }, String(k.polluted30), h('small', {}, ` / ${k.sessions30} sessions`)), h('p', {}, `pollution${k.polluted30 > 1 ? 's' : ''} signalée${k.polluted30 > 1 ? 's' : ''} · `, h('span', { class: ok ? 'pill2' : 'pill2 warn' }, ok ? 'Rien signalé' : `${k.symptomatic30} avec symptômes`)),
      h('p', { style: 'margin-top:12px' }, k.last ? `Dernier signalement le ${new Date(k.last.date).toLocaleDateString('fr-FR')} : ${k.last.types.join(', ').toLowerCase()}.` : 'Données issues des sessions notées dans Houle.'))),
  );
}

// ---------- Formulaire en 3 étapes ----------
const form = $('#form'); let step = 0; const stepNames = ['Étape 1 sur 3 : où et quand', 'Étape 2 sur 3 : observations', 'Étape 3 sur 3 : produits et remarques'];
const HINT = { 'Déchets': 'Plastiques, objets, déchets flottants ou sur la plage.', 'Bactériologique suspectée': 'Eau trouble, odeur d’égout, rejet visible.', 'Chimique suspectée': 'Irisations, film huileux, odeur de produit.', 'Mousse': 'Mousse inhabituelle sur l’eau ou le sable.', 'Autre': 'Précisez dans les remarques.' };
async function initForm() {
  const m = await loadMeta();
  form.activity.append(...m.activities.map((a) => h('option', { value: a }, a)));
  form.spotId.append(h('option', { value: '' }, 'Choisir un spot'), ...m.spots.map((x) => h('option', { value: x.id }, `${x.name} — ${x.city}`)));
  const chips = (box, list, name, bad) => list.forEach((l) => { const lab = h('label', { class: `chip ${bad ? 'bad' : ''}` }, h('input', { type: 'checkbox', name, value: l }), h('span', {}, l)); if (bad) ['mouseenter', 'focusin'].forEach((ev) => lab.addEventListener(ev, () => ($('#poll-hint').textContent = HINT[l] || ''))); box.append(lab); });
  chips($('#pollution'), m.pollution, 'pollution', true); chips($('#products'), m.products, 'products', false);
  $('#products').addEventListener('change', () => ($('#other-wrap').hidden = !$('[name=products][value="Autre"]').checked));
  defaults(); showStep();
}
function defaults() { form.activity.value = localStorage.getItem('houle-activity') || 'Surf'; form.waterman.value = localStorage.getItem('houle-name') || ''; form.spotId.value = localStorage.getItem('houle-spot') || ''; form.date.value = form.date.max = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
const toMin = (t) => (t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : NaN);
function duration() { const d = toMin(form.end.value) - toMin(form.start.value); $('#duration').textContent = d > 0 ? `Durée : ${hm(d)}` : 'Durée : —'; return d; }
['start', 'end'].forEach((n) => form[n].addEventListener('input', duration));
function showStep() {
  $$('.step', form).forEach((el) => (el.hidden = +el.dataset.step !== step));
  $$('.stepper li').forEach((li, i) => { li.classList.toggle('on', i === step); li.classList.toggle('done', i < step); });
  $('#stepname').textContent = stepNames[step]; $('#prev').hidden = step === 0; $('#next').hidden = step === 2; $('#send').hidden = step !== 2; $('#form-error').hidden = true;
}
function checkStep() {
  const fields = $$(`.step[data-step="${step}"] [required]`, form); let bad = fields.find((f) => !f.checkValidity()); fields.forEach((f) => f.removeAttribute('aria-invalid'));
  if (!bad && step === 0 && duration() <= 0) bad = form.end;
  if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); const e = $('#form-error'); e.textContent = bad === form.end && form.end.value ? 'L’heure de fin doit suivre l’heure de début.' : `Merci de compléter : ${bad.closest('label')?.firstChild.textContent.replace('*', '').trim() || 'ce champ'}.`; e.hidden = false; return false; }
  return true;
}
$('#next').addEventListener('click', () => { if (checkStep()) { step++; showStep(); } });
$('#prev').addEventListener('click', () => { step--; showStep(); });
form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); step < 2 ? $('#next').click() : form.requestSubmit(); } });
const levels = [[25, 'Gardien du littoral'], [10, 'Sentinelle'], [5, 'Vague'], [1, 'Écume']];
const mine = () => { try { return JSON.parse(localStorage.getItem('houle-mine') || '[]'); } catch { return []; } };
form.addEventListener('submit', async (e) => {
  e.preventDefault(); if (!checkStep()) return;
  const data = Object.fromEntries(new FormData(form)); data.products = $$('[name=products]:checked', form).map((x) => x.value); data.pollution = $$('[name=pollution]:checked', form).map((x) => x.value);
  const btn = $('#send'); btn.disabled = true;
  try {
    const { session, editKey } = await api('/api/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    localStorage.setItem('houle-name', data.waterman); localStorage.setItem('houle-activity', data.activity); localStorage.setItem('houle-spot', data.spotId);
    localStorage.setItem('houle-mine', JSON.stringify([{ id: session.id, editKey, spot: session.spot, city: session.city, date: session.date, durationMin: session.durationMin, activity: session.activity, polluted: session.pollution.length > 0, symptoms: [], onset: '' }, ...mine()].slice(0, 30)));
    const n = mine().length, lvl = levels.find(([k]) => n >= k)?.[1] || 'Écume', box = $('#thanks'); box.textContent = '';
    box.append(h('h2', {}, 'Merci, ', data.waterman, ' !'), h('p', {}, data.pollution.length ? 'Votre signalement de pollution est enregistré : il compte pour Surfrider.' : 'Session enregistrée. Une session sans pollution est aussi une donnée précieuse.'), h('span', { class: 'level' }, `Niveau ${lvl}`), h('p', {}, `${n} session${n > 1 ? 's' : ''} dans votre carnet. Un symptôme dans les jours qui viennent ? Revenez l’ajouter ci-dessous.`),
      h('div', { class: 'actions', style: 'justify-content:center' }, h('a', { class: 'btn primary', href: '#tableau' }, 'Voir le tableau de bord'), h('button', { class: 'btn ghost', type: 'button', onclick: again }, 'Noter une autre session')));
    form.hidden = true; box.hidden = false; box.focus(); renderCarnet(); confetti();
  } catch (err) { const el = $('#form-error'); el.textContent = err.message + (err.details ? ' ' + Object.values(err.details).join(' ') : ''); el.hidden = false; } finally { btn.disabled = false; }
});
function again() { form.reset(); defaults(); form.hidden = false; $('#thanks').hidden = true; $('#other-wrap').hidden = true; step = 0; showStep(); }
function confetti() {
  if (calm()) return;
  for (let i = 0; i < 46; i++) { const c = h('span', { class: 'confetti', style: `left:${40 + Math.random() * 20}vw;top:55vh;background:${['#0a58ff', '#00c2b8', '#ff5a43'][i % 3]}` }); document.body.append(c);
    c.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 560}px,${-120 - Math.random() * 380}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1200 + Math.random() * 900, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => c.remove(); }
}

// ---------- Carnet : suivi des symptômes après session ----------
async function renderCarnet() {
  const { symptoms, onset } = await loadMeta(), box = $('#carnet'), list = mine(); box.textContent = '';
  if (!list.length) { box.append(h('p', { class: 'note' }, 'Vos sessions apparaîtront ici après votre première saisie.')); return; }
  const tile = (v, l, suf = '') => { const b = h('b', {}, '0'); queueMicrotask(() => countUp(b, v, suf)); return h('article', { class: 'card' }, b, h('span', {}, l)); };
  box.append(h('div', { class: 'mystats' }, tile(list.length, 'sessions'), tile(Math.round(list.reduce((a, x) => a + (x.durationMin || 0), 0) / 6) / 10, 'heures dans l’eau'), tile(new Set(list.map((x) => x.spot)).size, 'spots'), tile(list.filter((x) => x.polluted).length, 'pollutions signalées')));
  list.slice(0, 5).forEach((m) => {
    const checks = symptoms.map((x) => h('label', { class: 'chip bad' }, h('input', { type: 'checkbox', value: x, ...(m.symptoms.includes(x) ? { checked: '' } : {}) }), h('span', {}, x)));
    const sel = h('select', {}, h('option', { value: '' }, 'Délai d’apparition'), ...onset.map((o) => h('option', { value: o, ...(m.onset === o ? { selected: '' } : {}) }, o)));
    const save = h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
      const picked = checks.map((c) => $('input', c)).filter((i) => i.checked).map((i) => i.value);
      try { const r = await api(`/api/sessions/${m.id}/symptoms`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ editKey: m.editKey, symptoms: picked, symptomOnset: sel.value }) });
        m.symptoms = r.session.symptoms; m.onset = r.session.symptomOnset; localStorage.setItem('houle-mine', JSON.stringify(list)); toast(picked.length ? 'Suivi enregistré. Merci, c’est précieux.' : 'Aucun symptôme : enregistré.'); } catch (e) { toast(e.message); }
    } }, 'Enregistrer le suivi');
    box.append(h('article', { class: 'card sess' }, h('header', {}, h('b', {}, `${m.spot} · ${m.city}`), h('span', { class: 'sub', style: 'margin:0' }, new Date(m.date).toLocaleDateString('fr-FR'))), h('div', { class: 'chips' }, checks), h('div', { class: 'row' }, h('label', {}, 'Délai', sel), save)));
  });
}

// ---------- Exports protégés ----------
function askToken() { const d = $('#auth'); $('#token').value = ''; return new Promise((res) => { d.addEventListener('close', () => res(d.returnValue === 'ok' ? $('#token').value.trim() : ''), { once: true }); d.showModal(); }); }
async function authed(url, opt = {}) {
  const go = (t) => fetch(url, { ...opt, headers: { ...(opt.headers || {}), ...(t ? { 'x-admin-token': t } : {}) } });
  let r = await go(sessionStorage.getItem('houle-admin') || '');
  if (r.status === 401) { const t = await askToken(); if (!t) return null; sessionStorage.setItem('houle-admin', t); r = await go(t); if (r.status === 401) { sessionStorage.removeItem('houle-admin'); toast('Jeton invalide.'); return null; } }
  return r;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-dl]'); if (!b) return;
  const r = await authed(b.dataset.dl); if (!r) return; const a = h('a', { href: URL.createObjectURL(await r.blob()), download: b.dataset.file }); a.click(); URL.revokeObjectURL(a.href);
});
async function purge() { if (!confirm('Supprimer toutes les données de démonstration ?')) return; const r = await authed('/api/demo', { method: 'DELETE' }); if (!r) return; toast(`${(await r.json()).removed} sessions de démo supprimées.`); loadDashboard(); }

// ---------- Tableau de bord ----------
async function loadDashboard() {
  const box = $('#dash'); box.textContent = '';
  try {
    const d = await api('/api/stats'), t = d.totals, ex = d.exposure; let i = 0;
    const R = (el, cls = '') => { el.classList.add('reveal'); if (cls) el.classList.add(cls); el.style.setProperty('--d', `${i++ * 0.06}s`); return el; };
    const demo = $('#demo-note'); demo.hidden = !t.demo; demo.textContent = ''; if (t.demo) demo.append(`${t.demo} sessions sont des données de démonstration. `, h('button', { class: 'btn ghost', style: 'min-height:36px;padding:4px 16px;margin-left:8px', onclick: purge }, 'Les supprimer'));
    const kpi = (v, l, suf = '', bad = false) => { const b = h('b', {}, '0'); queueMicrotask(() => countUp(b, v, suf)); return R(h('article', { class: `card kpi ${bad ? 'bad' : ''}` }, b, h('span', {}, l))); };
    const hb = (rows, warn) => rows.map((r) => h('div', { class: `hb ${warn ? 'warn' : ''}` }, h('div', {}, h('span', {}, r.name), h('b', {}, String(r.count))), h('i', {}, h('u', { style: `--w:${(r.count / Math.max(1, rows[0].count)) * 100}` }))));
    const mx = Math.max(1, ...d.byMonth.map((m) => m.count)), hm2 = Math.max(1, ...d.heat.map((x) => x.count));
    if (d.alerts.length) box.append(R(h('article', { class: 'card c12' }, h('span', { class: 'label' }, 'Spots sous surveillance · 14 derniers jours'), ...d.alerts.map((a) => h('div', { class: `al ${a.level === 'alerte' ? '' : 'vig'}` }, h('i'), h('div', {}, h('b', {}, `${a.spot} · ${a.city}`), h('small', {}, `${a.level === 'alerte' ? 'Alerte' : 'Vigilance'} : ${a.polluted} pollution${a.polluted > 1 ? 's' : ''} signalée${a.polluted > 1 ? 's' : ''}, ${a.symptomatic} session${a.symptomatic > 1 ? 's' : ''} avec symptômes sur ${a.sessions}.`)))))));
    box.append(kpi(t.sessions, 'sessions partagées'), kpi(t.hours, 'heures d’exposition'), kpi(t.pollutedShare, 'des sessions avec pollution', ' %', true), kpi(t.symptomaticShare, 'des sessions avec symptômes', ' %', true),
      R(h('article', { class: 'card c5' }, h('span', { class: 'label' }, 'Exposition et symptômes'), h('p', { style: 'margin:12px 0 0' }, 'Part des sessions suivies de symptômes déclarés :'),
        h('div', { class: 'cmp' }, h('div', { class: 'bad' }, h('span', {}, `Pollution signalée (${ex.nWith} sessions)`), h('b', {}, `${ex.withPollution} %`)), h('i', { class: 'bad' }, h('u', { style: `--w:${ex.withPollution}` })), h('div', {}, h('span', {}, `Sans pollution (${ex.nWithout} sessions)`), h('b', {}, `${ex.withoutPollution} %`)), h('i', {}, h('u', { style: `--w:${ex.withoutPollution}` }))),
        h('p', { class: 'hint' }, 'Données déclaratives : un indice pour le plaidoyer, pas une preuve médicale.'))),
      R(h('article', { class: 'card c7' }, h('span', { class: 'label' }, 'Sessions par mois'), h('div', { class: 'bars', role: 'img', 'aria-label': 'Sessions par mois sur six mois' }, d.byMonth.map((m, j) => h('div', { class: 'bcol' }, h('div', { class: 'bar', style: `height:${(m.count / mx) * 100}%;--i:${j};--p:${m.count ? (m.polluted / m.count) * 100 : 0}` }, h('em'), h('b', {}, String(m.count))), new Date(m.month + '-01').toLocaleDateString('fr-FR', { month: 'short' })))), h('div', { class: 'legend' }, h('span', {}, h('i'), 'Sessions'), h('span', { class: 'p' }, h('i'), 'dont pollution signalée'))),
      ),
      R(h('article', { class: 'card c7' }, h('span', { class: 'label' }, 'Activité · 12 dernières semaines'), h('div', { class: 'heat', role: 'img', 'aria-label': 'Carte de chaleur des sessions sur douze semaines' }, d.heat.map((x, j) => h('i', { class: `cell l${x.count ? Math.ceil((x.count / hm2) * 4) : 0}`, title: `${new Date(x.date).toLocaleDateString('fr-FR')} : ${x.count} session${x.count > 1 ? 's' : ''}`, style: `--i:${j}` }))))),
      R(h('article', { class: 'card c5' }, h('span', { class: 'label' }, 'Pollutions observées'), ...(d.pollution.length ? hb(d.pollution, true) : [h('p', {}, 'Aucune.')]), h('span', { class: 'label', style: 'display:block;margin-top:22px' }, 'Symptômes déclarés'), ...(d.symptoms.length ? hb(d.symptoms, true) : [h('p', {}, 'Aucun.')]), h('span', { class: 'label', style: 'display:block;margin-top:22px' }, 'Activités'), ...(d.activities.length ? hb(d.activities) : [h('p', {}, 'Aucune.')]))),
      R(h('article', { class: 'card c12' }, h('span', { class: 'label' }, 'Spots'), h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Spot', 'Sessions', 'Heures', 'Pollution', 'Symptômes'].map((x) => h('th', {}, x)))), h('tbody', {}, d.bySpot.map((x) => h('tr', {}, h('td', {}, `${x.spot} · ${x.city}`), h('td', {}, String(x.count)), h('td', {}, dec(x.hours)), h('td', {}, `${Math.round((x.polluted / x.count) * 100)} %`), h('td', {}, `${Math.round((x.symptomatic / x.count) * 100)} %`)))))))),
      document.createDocumentFragment());
    const obs = (x) => (x.pollution.length || x.symptoms.length ? [...x.pollution.map((p) => h('span', { class: 'tag' }, p)), ...x.symptoms.map((p) => h('span', { class: 'tag s' }, p))] : '—');
    const rows = d.latest.map((x) => h('tr', {}, h('td', {}, new Date(x.date).toLocaleDateString('fr-FR')), h('td', {}, `${x.spot} · ${x.city}`), h('td', {}, x.waterman), h('td', {}, hm(x.durationMin)), h('td', {}, `${x.swimmers} baigneurs · ${x.waterUsers} pratiquants`), h('td', {}, obs(x))));
    const head = h('tr', {}, ['Date', 'Spot', 'Waterman', 'Durée', 'Fréquentation', 'Observations'].map((x) => h('th', {}, x)));
    box.append(R(h('article', { class: 'card c12' }, h('span', { class: 'label' }, 'Dernières sessions'), h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, head), h('tbody', {}, rows))))));
  } catch { box.append(h('p', { class: 'note' }, 'Le tableau de bord est indisponible pour le moment.')); }
  watch();
}

initForm().then(route);
