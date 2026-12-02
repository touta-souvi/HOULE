// Tests de l'API : `npm test` (Node 18+). Lance un serveur isolé sur un port aléatoire.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 3600 + Math.floor(Math.random() * 300), BASE = `http://localhost:${PORT}`, dir = mkdtempSync(path.join(tmpdir(), 'houle-'));
let proc;
const json = (r) => r.json();
const post = (url, body, method = 'POST') => fetch(BASE + url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const valid = { waterman: 'Testeuse', activity: 'Kitesurf', spotId: 'graviere', date: '2020-01-02', start: '09:00', end: '10:00', swimmers: 3, pollution: ['Déchets'] };

before(async () => {
  proc = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT, DATA_DIR: dir, ADMIN_TOKEN: 'secret', LIVE_CONDITIONS: '0' }, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { if ((await fetch(BASE + '/api/health')).ok) return; } catch { /* démarrage */ } await new Promise((r) => setTimeout(r, 150)); }
  throw new Error('Serveur non démarré');
});
after(() => { proc.kill(); rmSync(dir, { recursive: true, force: true }); });

test('refuse une session invalide avec le détail des champs', async () => {
  const r = await post('/api/sessions', { waterman: 'x', spotId: 'inconnu', date: '2999-01-01', start: '10:00', end: '09:00' });
  assert.equal(r.status, 400); const b = await json(r);
  for (const k of ['waterman', 'spotId', 'date', 'end']) assert.ok(b.details[k], k);
});
test('enregistre une session, calcule la durée et cache la clé secrète', async () => {
  const before = (await json(await fetch(BASE + '/api/stats'))).totals.sessions;
  const r = await post('/api/sessions', valid); assert.equal(r.status, 201); const b = await json(r);
  assert.equal(b.session.durationMin, 60); assert.equal(b.session.activity, 'Kitesurf'); assert.ok(b.editKey); assert.equal(b.session.editKeyHash, undefined);
  assert.equal((await json(await fetch(BASE + '/api/stats'))).totals.sessions, before + 1);
});
test('le suivi des symptômes exige la clé de modification', async () => {
  const { session, editKey } = await json(await post('/api/sessions', valid));
  assert.equal((await post(`/api/sessions/${session.id}/symptoms`, { editKey: 'faux', symptoms: ['Otite'] }, 'PATCH')).status, 403);
  const ok = await post(`/api/sessions/${session.id}/symptoms`, { editKey, symptoms: ['Otite', 'Inconnu'], symptomOnset: '24 à 72 h' }, 'PATCH');
  assert.equal(ok.status, 200); const s = (await json(ok)).session; assert.deepEqual(s.symptoms, ['Otite']); assert.equal(s.symptomOnset, '24 à 72 h');
});
test('les exports sont réservés à Surfrider quand ADMIN_TOKEN est défini', async () => {
  assert.equal((await fetch(BASE + '/api/export.csv')).status, 401);
  const r = await fetch(BASE + '/api/export.csv', { headers: { 'x-admin-token': 'secret' } }); assert.equal(r.status, 200);
  const text = await r.text(); assert.ok(text.includes('Symptômes')); assert.ok(!text.includes('editKey'));
});
test('les conditions et les alertes répondent', async () => {
  const c = await json(await fetch(BASE + '/api/conditions?spot=basques')); assert.equal(c.source, 'simulation'); assert.equal(c.tide.series.length, 25); assert.ok(c.seabed); assert.ok(c.webcam.startsWith('https://')); assert.ok(c.traffic.basedOn >= 0);
  assert.ok(Array.isArray((await json(await fetch(BASE + '/api/alerts'))).alerts));
});
