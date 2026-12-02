// Houle — API + front statique. `npm install && npm start`
import express from 'express';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FILE = path.join(DATA_DIR, 'sessions.json');
const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || ''; // si défini : exports et purge réservés à Surfrider
const LIVE = process.env.LIVE_CONDITIONS !== '0';   // données marines réelles (Open-Meteo) avec repli sur la simulation

const SPOTS = [
  { id: 'basques', city: 'Biarritz', name: 'Côte des Basques', lat: 43.479, lon: -1.570 },
  { id: 'cavaliers', city: 'Anglet', name: 'Les Cavaliers', lat: 43.514, lon: -1.543 },
  { id: 'graviere', city: 'Soorts-Hossegor', name: 'La Gravière', lat: 43.672, lon: -1.449 },
  { id: 'santocha', city: 'Capbreton', name: 'Santocha', lat: 43.640, lon: -1.447 },
  { id: 'lacanau', city: 'Lacanau', name: 'Lacanau Océan', lat: 45.002, lon: -1.200 },
  { id: 'tanchet', city: 'Les Sables-d’Olonne', name: 'Tanchet', lat: 46.482, lon: -1.793 },
  { id: 'torche', city: 'Plomeur', name: 'La Torche', lat: 47.835, lon: -4.350 },
  { id: 'lostmarch', city: 'Crozon', name: 'Lostmarc’h', lat: 48.225, lon: -4.560 },
];
const PRODUCTS = ['Crème solaire', 'Parfum / déodorant', 'Crème hydratante', 'Maquillage', 'Essence', 'Cigarette', 'Engrais / pesticides', 'Peintures', 'Autre'];
const POLLUTION = ['Déchets', 'Bactériologique suspectée', 'Chimique suspectée', 'Mousse', 'Autre'];
const SYMPTOMS = ['Otite', 'Gastro-entérite', 'Irritation cutanée', 'Irritation des yeux', 'Autre'];
const ONSET = ['moins de 24 h', '24 à 72 h', 'plus de 72 h'];
// « Le waterman (surfeur, kitesurfeur, …) » : type de pratique
const ACTIVITIES = ['Surf', 'Bodyboard', 'Kitesurf', 'Planche à voile', 'Paddle', 'Nage / bain', 'Autre'];
// Fond marin, à titre indicatif (il influence la qualité des vagues)
const SEABED = { basques: 'sable et rochers', cavaliers: 'sable', graviere: 'sable (bancs mouvants)', santocha: 'sable', lacanau: 'sable', tanchet: 'sable', torche: 'sable et rochers', lostmarch: 'sable' };
SPOTS.forEach((x) => { x.seabed = SEABED[x.id]; });

// ---------- Utilitaires ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hashStr = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const pad = (n) => String(n).padStart(2, '0');
const dayStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const sha = (s) => createHash('sha256').update(String(s)).digest('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const pub = ({ editKeyHash, ...s }) => s;

// ---------- Stockage ----------
function seed() {
  const r = rng(2046); const names = ['Marie L.', 'Tom B.', 'Inès D.', 'Yann K.', 'Léa P.', 'Noé R.', 'Camille S.', 'Eliott M.'];
  const out = [];
  for (let i = 0; i < 90; i++) {
    const spot = SPOTS[Math.floor(r() ** 1.4 * SPOTS.length)];
    const d = new Date(); d.setDate(d.getDate() - Math.floor(r() * 150));
    const start = 7 * 60 + Math.floor(r() * 10) * 60 + (r() < 0.5 ? 0 : 30); const dur = Math.min(45 + Math.floor(r() * 12) * 10, 23 * 60 + 59 - start);
    const polluted = r() < 0.24 + (spot.id === 'basques' ? 0.18 : 0);
    const sick = r() < (polluted ? 0.38 : 0.08);
    out.push({
      id: randomUUID(), demo: true, createdAt: d.toISOString(), waterman: names[Math.floor(r() * names.length)], activity: ACTIVITIES[Math.floor(r() ** 2 * 6)], spotId: spot.id, city: spot.city, spot: spot.name,
      date: dayStr(d), start: hhmm(start), end: hhmm(start + dur), durationMin: dur,
      swimmers: Math.floor(r() * 40), waterUsers: Math.floor(r() * 25), boatsFishing: Math.floor(r() * 3), boatsLeisure: Math.floor(r() * 4), boatsSail: Math.floor(r() * 3),
      products: PRODUCTS.filter((_, k) => k !== 8 && r() < (k === 0 ? 0.6 : 0.12)), productOther: '', pollution: polluted ? [POLLUTION[Math.floor(r() * POLLUTION.length)]] : [],
      symptoms: sick ? [SYMPTOMS[Math.floor(r() * 4)]] : [], symptomOnset: sick ? ONSET[Math.floor(r() * 2)] : '', notes: '',
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
function load() { mkdirSync(DATA_DIR, { recursive: true }); if (!existsSync(FILE)) save(seed()); try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return []; } }
function save(list) { const tmp = `${FILE}.tmp`; writeFileSync(tmp, JSON.stringify(list)); renameSync(tmp, FILE); }
let sessions = load();

// ---------- Validation ----------
const inList = (arr, list) => (Array.isArray(arr) ? [...new Set(arr)].filter((x) => list.includes(x)) : []);
function validate(b = {}) {
  const errors = {}; const s = (v, max) => String(v ?? '').trim().slice(0, max);
  const n = (v, key) => { const x = Number(v ?? 0); if (!Number.isInteger(x) || x < 0 || x > 500) errors[key] = 'Entier entre 0 et 500.'; return x; };
  const spot = SPOTS.find((x) => x.id === b.spotId); if (!spot) errors.spotId = 'Choisissez un spot.';
  const waterman = s(b.waterman, 40); if (waterman.length < 2) errors.waterman = 'Indiquez un nom ou un pseudo (2 caractères minimum).';
  const date = s(b.date, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > dayStr(new Date())) errors.date = 'Date invalide ou dans le futur.';
  const start = s(b.start, 5), end = s(b.end, 5);
  if (!/^\d{2}:\d{2}$/.test(start)) errors.start = 'Heure de début invalide.';
  if (!/^\d{2}:\d{2}$/.test(end)) errors.end = 'Heure de fin invalide.';
  let durationMin = 0;
  if (!errors.start && !errors.end) { durationMin = mins(end) - mins(start); if (durationMin <= 0 || durationMin > 720) errors.end = 'La fin doit suivre le début (12 h maximum).'; }
  const products = inList(b.products, PRODUCTS), symptoms = inList(b.symptoms, SYMPTOMS);
  const value = {
    spotId: spot?.id, city: spot?.city, spot: spot?.name, waterman, activity: ACTIVITIES.includes(b.activity) ? b.activity : 'Surf', date, start, end, durationMin,
    swimmers: n(b.swimmers, 'swimmers'), waterUsers: n(b.waterUsers, 'waterUsers'), boatsFishing: n(b.boatsFishing, 'boatsFishing'), boatsLeisure: n(b.boatsLeisure, 'boatsLeisure'), boatsSail: n(b.boatsSail, 'boatsSail'),
    products, productOther: products.includes('Autre') ? s(b.productOther, 60) : '', pollution: inList(b.pollution, POLLUTION),
    symptoms, symptomOnset: symptoms.length && ONSET.includes(b.symptomOnset) ? b.symptomOnset : '', notes: s(b.notes, 400),
  };
  return { errors, value };
}

// ---------- Conditions : données marines réelles (Open-Meteo) avec repli simulé ----------
function parisHour(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', minute: 'numeric', hour12: false, timeZone: 'Europe/Paris' }).formatToParts(d).map((x) => [x.type, x.value]));
  return Number(p.hour) % 24 + Number(p.minute) / 60;
}
function simulated(spot, now = new Date()) {
  const r = rng(hashStr(spot.id + dayStr(now)));
  const swell = { height: +(0.8 + r() * 2.4).toFixed(1), period: Math.round(8 + r() * 7), dir: Math.round(255 + r() * 45) };
  const wind = { speed: Math.round(5 + r() * 28), dir: Math.round(r() * 360) };
  const temp = +(16 + 4 * Math.sin(((now.getMonth() - 4.5) / 12) * 2 * Math.PI) + (r() - 0.5)).toFixed(1);
  const phase = r() * 6.283, amp = 1.5 + r() * 0.9;
  return { swell, wind, temp, tide: Array.from({ length: 25 }, (_, t) => +(amp * Math.sin((2 * Math.PI * t) / 12.42 + phase)).toFixed(2)) };
}
const cache = new Map();
async function live(spot) {
  const hit = cache.get(spot.id); if (hit && Date.now() - hit.t < 15 * 60e3) return hit.v;
  const sig = AbortSignal.timeout(4000), q = `latitude=${spot.lat}&longitude=${spot.lon}&timezone=Europe%2FParis`;
  const [m, w] = await Promise.all([
    fetch(`https://marine-api.open-meteo.com/v1/marine?${q}&current=wave_height,wave_period,wave_direction,sea_surface_temperature&hourly=sea_level_height_msl&forecast_days=2`, { signal: sig }).then((r) => r.json()),
    fetch(`https://api.open-meteo.com/v1/forecast?${q}&current=wind_speed_10m,wind_direction_10m`, { signal: sig }).then((r) => r.json()),
  ]);
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const v = { height: num(m.current?.wave_height), period: num(m.current?.wave_period), dir: num(m.current?.wave_direction), temp: num(m.current?.sea_surface_temperature), speed: num(w.current?.wind_speed_10m), wdir: num(w.current?.wind_direction_10m), tide: (m.hourly?.sea_level_height_msl || []).slice(0, 25).map(num) };
  cache.set(spot.id, { t: Date.now(), v }); return v;
}
async function conditions(spot) {
  const now = new Date(), sim = simulated(spot, now); let real = null;
  if (LIVE) { try { real = await live(spot); } catch { real = null; } }
  const okSwell = real && real.height !== null && real.period !== null, okWind = real && real.speed !== null, okTide = real && real.tide.length === 25 && real.tide.every((x) => x !== null);
  const swell = okSwell ? { height: +real.height.toFixed(1), period: Math.round(real.period), dir: Math.round(real.dir ?? sim.swell.dir) } : sim.swell;
  const wind = okWind ? { speed: Math.round(real.speed), dir: Math.round(real.wdir ?? 0) } : sim.wind;
  const series = okTide ? real.tide.map((x) => +x.toFixed(2)) : sim.tide, hour = parisHour(now), i = Math.floor(hour), f = hour % 1;
  const score = Math.max(0, Math.min(5, 2.6 + (swell.period - 9) / 3 - Math.max(0, wind.speed - 15) / 9 + (swell.height > 1 && swell.height < 2.6 ? 0.6 : -0.4)));
  const since = new Date(now - 30 * 864e5).toISOString().slice(0, 10), recent = sessions.filter((x) => x.spotId === spot.id && x.date >= since);
  const polluted = recent.filter((x) => x.pollution.length), sick = recent.filter((x) => x.symptoms.length);
  const pool = recent.length ? recent : sessions.filter((x) => x.spotId === spot.id).slice(0, 20), avg = (k) => (pool.length ? Math.round(pool.reduce((a, x) => a + (x[k] || 0), 0) / pool.length) : 0);
  return {
    source: okSwell && okWind ? 'open-meteo' : 'simulation', tideLive: okTide, spot, hour, swell, wind, water: { temp: okSwell && real.temp !== null ? +real.temp.toFixed(1) : sim.temp },
    tide: { series, now: series[i] + (series[Math.min(24, i + 1)] - series[i]) * f }, score: Math.round(score * 2) / 2,
    seabed: spot.seabed, webcam: `https://duckduckgo.com/?q=${encodeURIComponent(`webcam surf ${spot.name} ${spot.city}`)}`,
    traffic: { swimmers: avg('swimmers'), waterUsers: avg('waterUsers'), boatsFishing: avg('boatsFishing'), boatsLeisure: avg('boatsLeisure'), boatsSail: avg('boatsSail'), basedOn: pool.length },
    community: { litter30: recent.filter((x) => x.pollution.includes('Déchets')).length, sessions30: recent.length, polluted30: polluted.length, symptomatic30: sick.length, last: polluted[0] ? { date: polluted[0].date, types: polluted[0].pollution } : null },
  };
}

// ---------- Alertes et statistiques ----------
function alerts() {
  const since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  return SPOTS.map((s) => {
    const l = sessions.filter((x) => x.spotId === s.id && x.date >= since), p = l.filter((x) => x.pollution.length).length, k = l.filter((x) => x.symptoms.length).length;
    const level = p >= 5 || k >= 4 ? 'alerte' : p >= 3 || k >= 2 ? 'vigilance' : 'ok';
    return { id: s.id, spot: s.name, city: s.city, level, sessions: l.length, polluted: p, symptomatic: k };
  }).filter((a) => a.level !== 'ok').sort((a, b) => (b.level === 'alerte') - (a.level === 'alerte') || b.polluted - a.polluted);
}
function stats() {
  const t = sessions, count = (arr) => arr.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());
  const rank = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, count: n }));
  const months = [], now = new Date();
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1), key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, l = t.filter((x) => x.date.startsWith(key)); months.push({ month: key, count: l.length, hours: +(l.reduce((a, x) => a + x.durationMin, 0) / 60).toFixed(1), polluted: l.filter((x) => x.pollution.length).length }); }
  const perDay = count(t.map((x) => x.date)), heat = []; for (let i = 83; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = dayStr(d); heat.push({ date: k, count: perDay.get(k) || 0 }); }
  const withP = t.filter((x) => x.pollution.length), noP = t.filter((x) => !x.pollution.length), pct = (a, b) => (b.length ? Math.round((a.filter((x) => x.symptoms.length).length / b.length) * 100) : 0);
  return {
    totals: { sessions: t.length, hours: +(t.reduce((a, x) => a + x.durationMin, 0) / 60).toFixed(1), spots: new Set(t.map((x) => x.spotId)).size, avgMin: t.length ? Math.round(t.reduce((a, x) => a + x.durationMin, 0) / t.length) : 0, pollutedShare: t.length ? Math.round((withP.length / t.length) * 100) : 0, symptomaticShare: t.length ? Math.round((t.filter((x) => x.symptoms.length).length / t.length) * 100) : 0, demo: t.filter((x) => x.demo).length },
    exposure: { withPollution: pct(withP, withP), withoutPollution: pct(noP, noP), nWith: withP.length, nWithout: noP.length },
    byMonth: months, heat, alerts: alerts(),
    bySpot: SPOTS.map((s) => { const l = t.filter((x) => x.spotId === s.id); return { id: s.id, spot: s.name, city: s.city, count: l.length, hours: +(l.reduce((a, x) => a + x.durationMin, 0) / 60).toFixed(1), polluted: l.filter((x) => x.pollution.length).length, symptomatic: l.filter((x) => x.symptoms.length).length }; }).filter((x) => x.count).sort((a, b) => b.count - a.count),
    activities: rank(count(t.map((x) => x.activity).filter(Boolean))), pollution: rank(count(withP.flatMap((x) => x.pollution))), symptoms: rank(count(t.flatMap((x) => x.symptoms))), products: rank(count(t.flatMap((x) => x.products))),
    latest: [...t].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8).map(pub),
  };
}
const cell = (v) => { let x = String(v ?? ''); if (/^[=+\-@\t\r]/.test(x)) x = `'${x}`; return `"${x.replace(/"/g, '""')}"`; };
function csv() {
  const head = ['Ville', 'Spot', 'Waterman', 'Activité', 'Date', 'Heure début', 'Heure fin', 'Durée (hh:mm)', 'Baigneurs', 'Pratiquants nautiques', 'Bateaux pêche', 'Bateaux loisir', 'Bateaux voile', 'Produits utilisés', 'Autre produit', 'Pollution observée', 'Symptômes', 'Délai symptômes', 'Remarques', 'Donnée démo'];
  const rows = sessions.map((x) => [x.city, x.spot, x.waterman, x.activity || '', x.date, x.start, x.end, hhmm(x.durationMin), x.swimmers, x.waterUsers, x.boatsFishing, x.boatsLeisure, x.boatsSail, x.products.join(', '), x.productOther, x.pollution.join(', '), x.symptoms.join(', '), x.symptomOnset, x.notes, x.demo ? 'oui' : 'non']);
  return '\ufeff' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}

// ---------- Application ----------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((_, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; object-src 'none'; base-uri 'self'" }); next(); });
app.use(express.json({ limit: '20kb' }));
const hits = new Map();
const limit = (req, res, next) => { const k = req.ip, now = Date.now(), l = (hits.get(k) || []).filter((t) => now - t < 60000); if (l.length >= 30) return res.status(429).json({ error: 'Trop de requêtes, réessayez dans une minute.' }); l.push(now); hits.set(k, l); next(); };
const admin = (req, res, next) => {
  if (!ADMIN_TOKEN) return next();
  const given = req.get('x-admin-token') || (req.get('authorization') || '').replace(/^Bearer /, '');
  return same(given, ADMIN_TOKEN) ? next() : res.status(401).json({ error: 'Accès réservé à Surfrider : jeton manquant ou invalide.' });
};
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

app.get('/api/health', (_, res) => res.json({ ok: true, sessions: sessions.length, live: LIVE }));
app.get('/api/auth', (_, res) => res.json({ required: Boolean(ADMIN_TOKEN) }));
app.get('/api/spots', (_, res) => res.json({ spots: SPOTS, products: PRODUCTS, pollution: POLLUTION, symptoms: SYMPTOMS, onset: ONSET, activities: ACTIVITIES }));
app.get('/api/conditions', wrap(async (req, res) => res.json(await conditions(SPOTS.find((s) => s.id === req.query.spot) || SPOTS[0]))));
app.get('/api/stats', (_, res) => res.json(stats()));
app.get('/api/alerts', (_, res) => res.json({ alerts: alerts() }));
app.get('/api/sessions', (req, res) => { const w = String(req.query.waterman || '').trim().toLowerCase(); res.json({ sessions: (w ? sessions.filter((x) => x.waterman.toLowerCase() === w && !x.demo) : sessions.slice(0, 200)).map(pub) }); });
app.post('/api/sessions', limit, (req, res) => {
  const { errors, value } = validate(req.body);
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Certains champs sont à corriger.', details: errors });
  const editKey = randomBytes(16).toString('hex');
  const session = { id: randomUUID(), demo: false, createdAt: new Date().toISOString(), editKeyHash: sha(editKey), ...value };
  sessions = [session, ...sessions]; save(sessions); res.status(201).json({ session: pub(session), editKey });
});
// Suivi après session : le surfeur ajoute un symptôme apparu plus tard (clé secrète reçue à la création)
app.patch('/api/sessions/:id/symptoms', limit, (req, res) => {
  const s = sessions.find((x) => x.id === req.params.id);
  if (!s || !s.editKeyHash) return res.status(404).json({ error: 'Session introuvable.' });
  if (!same(sha(req.body?.editKey ?? ''), s.editKeyHash)) return res.status(403).json({ error: 'Clé de modification invalide.' });
  const symptoms = inList(req.body.symptoms, SYMPTOMS);
  s.symptoms = symptoms; s.symptomOnset = symptoms.length && ONSET.includes(req.body.symptomOnset) ? req.body.symptomOnset : ''; s.updatedAt = new Date().toISOString();
  save(sessions); res.json({ session: pub(s) });
});
app.delete('/api/demo', limit, admin, (_, res) => { const n = sessions.filter((x) => x.demo).length; sessions = sessions.filter((x) => !x.demo); save(sessions); res.json({ removed: n }); });
app.get('/api/export.csv', admin, (_, res) => { res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="houle-sessions.csv"' }); res.send(csv()); });
app.get('/api/export.json', admin, (_, res) => { res.set('Content-Disposition', 'attachment; filename="houle-sessions.json"'); res.json(sessions.map(pub)); });
app.use('/api', (_, res) => res.status(404).json({ error: 'Route inconnue.' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Erreur interne.' }); });

app.listen(PORT, () => console.log(`Houle prête sur http://localhost:${PORT}${ADMIN_TOKEN ? ' (exports protégés)' : ''}`));
