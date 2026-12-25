// Tests automatiques de l'appli : node tests/test.js
// Lance un petit serveur local, ouvre l'appli dans Chromium et vérifie
// les calculs, les écrans principaux et les exports PDF / DXF.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  const p = path.join(ROOT, f);
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});

let fails = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const near = (a, b, t = 0.05) => Math.abs(a - b) <= t;

(async () => {
  await new Promise(r => server.listen(0, r));
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errs = [];
  const page = async (vp) => {
    const c = await browser.newContext({ viewport: vp, acceptDownloads: true, serviceWorkers: 'block' });
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL); await p.waitForFunction(() => window.__t);
    return p;
  };

  console.log('Calculs');
  const p = await page({ width: 390, height: 844 });
  const known = await p.evaluate(() => {
    const t = window.__t, base = { ...t.S, R: '', o: null, kind: 'profil', ok: true, su: undefined, k: undefined, b: undefined, acc: undefined, h: 0, mat: 'alu', T: 2, V: 12 };
    const run = s => { t.S = { ...base, ...s }; return t.calcA(t.S); };
    const E = v => ({ v, m: 'ext' }), P = (a, s = 'bas') => ({ a, s });
    return {
      corn: run({ c: [E(50), E(50)], p: [P(90)] }).tot,
      u: run({ c: [E(155), E(130), E(155)], p: [P(90, 'haut'), P(90, 'haut')] }).tot,
      plat: run({ c: [E(200)], p: [] }).tot,
      acier3: run({ mat: 'acier', T: 3, V: 25, c: [E(100), E(100)], p: [P(90)] }).tot,
      court: run({ c: [E(3), E(50)], p: [P(90)] }).err,
    };
  });
  ok(near(known.corn, 96.46), `cornière 50/50 alu 2 V12 = ${known.corn.toFixed(2)} (attendu 96,46)`);
  ok(near(known.u, 432.92), `U 155/130/155 = ${known.u.toFixed(2)} (attendu 432,92)`);
  ok(known.plat === 200, 'tôle plate 200 = 200');
  ok(known.acier3 > 190 && known.acier3 < 196, `cornière 100/100 acier 3 V25 = ${known.acier3.toFixed(2)}`);
  ok(!!known.court, 'côté trop court refusé : ' + known.court);

  const fz = await p.evaluate(() => {
    const t = window.__t, bad = []; let seed = 7, okN = 0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
    for (let it = 0; it < 1500; it++) {
      const n = 1 + Math.floor(rnd() * 6);
      const c = Array.from({ length: n + 1 }, () => ({ v: Math.round(5 + rnd() * 400), m: pick(['ext', 'ext', 'vis', 'cach']) }));
      const pp = Array.from({ length: n }, () => ({ a: pick([90, 90, 135, 45, 120, 0, 100, 30, 170]), s: pick(['bas', 'haut']) }));
      const S = { ...t.S, c, p: pp, mat: pick(['alu', 'acier', 'inox']), T: pick([.8, 1, 1.5, 2, 3, 4, 6, 8, 10]), V: pick([6, 8, 10, 12, 16, 20, 25, 32, 40, 50, 63, 80]), R: '', o: null, kind: 'profil', ok: true, su: undefined, k: undefined, b: undefined, acc: undefined, h: 0 };
      let r; try { t.S = S; r = t.calcA(t.S); } catch (e) { bad.push('exception ' + e.message); continue; }
      if (r.err) continue; okN++;
      if (!(r.tot > 0) || !isFinite(r.tot)) bad.push('longueur à plat ' + r.tot);
      if (c.every(x => x.m === 'ext')) { const e = c.reduce((a, x) => a + x.v, 0) - r.B.reduce((a, x) => a + x.loss, 0); if (Math.abs(e - r.tot) > 1e-6) bad.push('somme ' + e + ' ≠ ' + r.tot); }
      try { const f = t.flat2d(t.S, r); if (f && f.out.some(q => !isFinite(q[0]) || !isFinite(q[1]))) bad.push('développé avec NaN'); } catch (e) { bad.push('flat2d ' + e.message); }
    }
    return { bad: bad.slice(0, 5), n: bad.length, okN };
  });
  ok(fz.n === 0 && fz.okN > 1000, `1500 profils au hasard : ${fz.okN} calculés, ${fz.n} problème(s) ${fz.bad.join(' ; ')}`);

  console.log('Écrans et exports');
  for (const [g, nom, dxf] of [['bnew', 'Cornière', false], ['bbac', 'Bac', true], ['bbia', 'Pièce en biais', true], ['bmod', 'Modèles'], ['bcde', 'Commande'], ['bcode', 'Coller un code']]) {
    await p.goto(URL); await p.waitForFunction(() => window.__t);
    await p.click(`#home [data-go="${g}"]`); await p.waitForTimeout(500);
    ok(errs.length === 0, `${nom} s'ouvre sans erreur`);
    if (dxf === undefined) continue;
    await p.click('nav button:has-text("Feuille")'); await p.waitForTimeout(500);
    for (const [sel, ext] of [['#bpdf', 'pdf'], ...(dxf ? [['#bdxf', 'dxf']] : [])]) {
      const [d] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click(sel)]);
      if (!d) { ok(false, `${nom} : ${ext.toUpperCase()} téléchargé`); continue; }
      const txt = fs.readFileSync(await d.path(), 'latin1');
      const valid = ext === 'pdf' ? txt.startsWith('%PDF-') && txt.trimEnd().endsWith('%%EOF') : /SECTION/.test(txt) && /\bEOF\s*$/.test(txt) && /CONTOUR/.test(txt);
      ok(valid, `${nom} : ${ext.toUpperCase()} valide (${txt.length} octets)`);
    }
  }

  console.log('Mes outils et devis');
  await p.goto(URL); await p.waitForFunction(() => window.__t);
  await p.click('#home [data-go="bbia"]'); await p.waitForTimeout(300);
  await p.click('nav button:has-text("Outil")'); await p.waitForTimeout(300);
  const V = await p.evaluate(() => window.__t.S.V);
  await p.fill('#ov-' + V, '800'); await p.waitForTimeout(150);
  let w = await p.evaluate(() => window.__t.R.w);
  ok(w.some(t => new RegExp('Matrice V' + V + ' : tu en as 800').test(t)), `matrice V${V} trop courte signalée`);
  await p.fill('#ov-' + V, ''); await p.waitForTimeout(150);
  w = await p.evaluate(() => window.__t.R.w);
  ok(!w.some(t => /Matrice V/.test(t)), 'matrice sans longueur : toute la presse');
  for (const [k, v] of [['alu', '6,5'], ['th', '90'], ['tp', '20'], ['tm', '30'], ['mrm', '15'], ['mg', '20']]) await p.fill('#x-' + k, v);
  // d'abord sans laser ni ébavurage, pour vérifier le calcul de l'atelier seul
  await p.fill('#x-eb', '0'); await p.fill('#x-lr1', '0');
  await p.click('nav button:has-text("Feuille")'); await p.waitForTimeout(300);
  const unit = await p.evaluate(() => { const t = window.__t, R = t.R; return R.kg; });
  const txt = await p.textContent('#pxl');
  // 1 pièce : (kg × 1,10 × 6,5 + (15 min + (30 s + 2 plis × 20 s)) à 90 CHF/h) + 20 %
  const m = txt.match(/([\d\s]+,\d\d) CHF HT la pièce/); const prixU = m ? +m[1].replace(/\s/g, '').replace(',', '.') : NaN;
  const att = (unit * 1.1 * 6.5 + (15 + 70 / 60) * 1.5) * 1.2;
  ok(Math.abs(prixU - att) < 0.01, `prix à l'heure sur la feuille : ${prixU} CHF (attendu ${att.toFixed(2)})`);
  ok(/pliage 1 min 10 s \(2 plis\)/.test(txt), 'temps de la pièce affiché');
  ok(/CHF HT la pièce/.test(txt) && !/€/.test(txt), 'prix en CHF seulement tant que le taux est vide');
  const dl = async sel => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click(sel)]); return d ? fs.readFileSync(await d.path(), 'latin1') : ''; };
  const dv = async c => { await p.click('#bdev'); await p.waitForTimeout(200); const r = await dl(`#dvb button[data-c="${c}"]`); await p.click('#dvx'); return r; };
  const dc = await dv('CHF');
  ok(dc.startsWith('%PDF-') && dc.includes('DEVIS') && dc.includes('CHF') && dc.includes('TVA 8,1 %'), 'devis CHF, TVA 8,1 %');
  await p.click('nav button:has-text("Outil")'); await p.waitForTimeout(150); await p.fill('#x-tx', '1,06');
  await p.click('nav button:has-text("Feuille")'); await p.waitForTimeout(300);
  const t2 = await p.textContent('#pxl'), e = t2.match(/\(([\d\s]+,\d\d) €/), eu = e ? +e[1].replace(/\s/g, '').replace(',', '.') : NaN;
  ok(Math.abs(eu - prixU * 1.06) < 0.02, `prix en € avec le taux : ${eu} € pour ${prixU} CHF`);
  const de = await dv('€');
  ok(de.startsWith('%PDF-') && de.includes('DEVIS') && de.includes('\x80') && de.includes('TVA 20 %') && de.includes('1 CHF = 1,06'), 'devis € avec le signe €, TVA 20 % et le taux');
  // laser progressif : 450 pour 1 pièce, de moins en moins jusqu'à 300 à 20 pièces ; le total monte toujours
  await p.click('nav button:has-text("Outil")'); await p.waitForTimeout(150);
  await p.fill('#x-lr1', '450'); await p.fill('#x-lrs', '300'); await p.fill('#x-lrn', '20'); await p.fill('#x-eb', '30');
  await p.click('nav button:has-text("Feuille")'); await p.waitForTimeout(200);
  const rate = async q => { await p.fill('#i-qte', q); await p.waitForTimeout(200); const x = await p.textContent('#pxl'); return { r: +(x.match(/à ([\d,]+)\/h/)?.[1] || '').replace(',', '.'), lz: +(x.match(/laser ([\d\s]+,\d\d) CHF/)?.[1] || '').replace(/\s/g, '').replace(',', '.') }; };
  const Q = []; for (const q of ['1', '2', '5', '10', '19', '20', '50']) Q.push(await rate(q));
  ok(Q[0].r === 450 && Q[5].r === 300 && Q[6].r === 300, `laser : 450 pour 1 pièce, 300 dès 20 (${Q.map(q => Math.round(q.r)).join(', ')})`);
  ok(Q.every((q, i) => !i || (q.r <= Q[i - 1].r && q.lz > Q[i - 1].lz)), 'laser : le taux baisse, le total monte toujours');
  ok(/laser \d+ s, ébavurage/.test(await p.textContent('#pxl')), 'temps de laser et d\'ébavurage affichés');
  await p.fill('#i-qte', '1');
  await p.reload(); await p.waitForFunction(() => window.__t);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pliage-db')).prix.alu) === 6.5, 'prix gardés après rechargement');

  // rive de balcon + dilatation d'angle (tout le profil) : cotes de pliage et prix des pièces posées
  await p.click('#home [data-go="bmod"]'); await p.waitForTimeout(400); await p.click('#gm button:has-text("Rive de balcon")'); await p.waitForTimeout(500);
  await p.locator('#dS button:visible', { hasText: 'Pièces posées' }).first().click(); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('pak').click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('#dAc button[data-f="fk"][data-v="p"]').click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('po').click()); await p.waitForTimeout(300);
  if (await p.isVisible('#so')) await p.click('#so');
  await p.click('nav button:has-text("Feuille")'); await p.waitForTimeout(600);
  const dil = await p.$$eval('#more svg', a => a.map(s => s.textContent).find(t => /Tôle à plat, face visible en haut/.test(t) && /Dilatation/.test(t)) || '');
  ok(/C \(le coin\)/.test(dil) && (dil.match(/\d+,\d/g) || []).length >= 6, 'dilatation : cotes des plis et du coin sur la feuille');
  ok(/Dont pièces posées/.test(await p.textContent('#pxl')), 'prix : pièces posées comptées');
  await p.click('#bdev'); await p.waitForTimeout(200);
  const lines = await p.$$('#dvl input'); await lines[0].fill('Rive gauche, nom choisi');
  const dd = await dl('#dvb button[data-c="CHF"]'); await p.click('#dvx');
  ok(/Dilatation d'angle/.test(dd), 'devis : ligne de la dilatation');
  ok(/Rive gauche, nom choisi/.test(dd) && /Bon pour accord/.test(dd), 'devis : nom de ligne choisi, bon pour accord');
  await p.click('#bdev'); await p.waitForTimeout(200);
  ok(await p.inputValue('#dvl input') === 'Rive gauche, nom choisi', 'devis : le nom choisi revient la fois suivante');
  await p.click('#dvx');

  // suite : une tôle modifiée à part et une dilatation d'angle par coin
  const u = await page({ width: 390, height: 844 });
  await u.evaluate(() => { const S = { c: [{ v: 50, m: 'ext' }, { v: 100, m: 'ext' }, { v: 50, m: 'ext' }], p: [{ a: 90, s: 'bas' }, { a: 90, s: 'bas' }], h: 0, o: null, mat: 'alu', T: 2, V: 12, R: '', W: 1000, inf: { piece: 'Couvertine', long: '1000' }, ok: true, kind: 'profil', su: { e: [{ L: 1000 }, { L: 800, a: 90, d: 'g', t: 'o' }, { L: 1200, a: 90, d: 'g', t: 'o' }] }, acc: [{ t: 'k', T: 1, side: 'i', L: 100, jeu: .5, f: 'b' }] }; localStorage.setItem('pliage', JSON.stringify({ S, curId: null, n: false })) });
  await u.reload(); await u.waitForFunction(() => window.__t); await u.waitForTimeout(300);
  await u.evaluate(() => window.__t.openS()); await u.waitForTimeout(300);
  await u.click('#sr [data-u="2"]'); await u.click('#sp [data-o=m]'); await u.waitForTimeout(300);
  ok(await u.isVisible('#hsb') && await u.evaluate(() => !window.__t.S.su), 'suite : tôle 2 ouverte seule');
  await u.evaluate(() => { window.__t.S.c[0].v = 80 }); await u.click('#hsbb'); await u.waitForTimeout(300);
  ok(JSON.stringify(await u.evaluate(() => window.__t.suite(window.__t.S).P.map(q => q.s.c[0].v))) === '[50,80,50]', 'suite : seule la tôle 2 a changé');
  await u.evaluate(() => document.getElementById('dS').close()); await u.evaluate(() => window.__t.openP()); await u.waitForTimeout(400);
  const kp = () => u.evaluate(() => JSON.stringify(window.__t.accParts(window.__t.S).filter(x => x.kind === 'k').map(x => [x.n, x.a.L, x.a.f, x.g.err || '', x.g.pz ? 1 : 0])));
  await u.click('[data-f=ksel][data-v="2"]'); await u.evaluate(() => { const i = document.querySelector('[data-f=L]'); i.value = '150'; i.dispatchEvent(new Event('change', { bubbles: true })) }); await u.waitForTimeout(200);
  ok(await kp() === '[[1,100,"b","",0],[1,150,"b","",0]]', 'dilatation : un coin réglé à part ' + await kp());
  await u.click('[data-f=fk][data-v=p]'); await u.waitForTimeout(200);
  ok(/Faces A à C/.test(await u.textContent('#pl .ps')), 'dilatation : faces choisies pour ce coin');
  await u.click('[data-f=ksel][data-v="1"]'); await u.click('[data-f=kpz]'); await u.waitForTimeout(400);
  ok(await u.isVisible('#hsb'), 'dilatation : ouverte seule pour la retoucher');
  await u.evaluate(() => { window.__t.S.c[0].v = 120 }); await u.click('#hsbb'); await u.waitForTimeout(400);
  ok(/Retouchée à la main/.test(await u.textContent('#pl .ps')) && JSON.parse(await kp()).some(x => x[4]), 'dilatation : retouche gardée dans son coin');
  await u.evaluate(() => localStorage.removeItem('pliage')); await u.close();

  // projet en kit : les modèles tout prêts (3 façons chacun), la 3D, les cotes, le DXF, Claude, l'enregistrement
  const pj = await page({ width: 390, height: 844 });
  await pj.click('#hpj'); await pj.waitForSelector('#pj [data-t="bbq"]');
  const all = await pj.evaluate(() => { const A = window.__pj, o = []; for (const id of ['bbq', 'caisse', 'etag', 'arm', 'four', 'jard']) for (let i = 0; i < 3; i++) { const P = A.build(A.make(id, i, { T: 2 })); o.push([id + i, P.filter(q => !q.lib && !q.link.size).length, P.reduce((t, q) => t + q.warn.length, 0), P.reduce((t, q) => t + q.slot.length, 0)]) } return o });
  ok(all.length === 18 && all.every(q => !q[1] && !q[2] && q[3] > 5), 'projet : 18 modèles, tout tient par tenons et fentes ' + JSON.stringify(all.filter(q => q[1] || q[2] || q[3] <= 5)));
  const nt = await pj.evaluate(() => { const A = window.__pj, P = A.build(A.make('arm', 2, { T: 2 })); return P.filter(q => q.out.length > 4 + 4 * q.slot.length).length });
  ok(nt >= 3, 'projet : entailles croisées dans le casier');
  await pj.click('#pj [data-t="bbq"]'); await pj.waitForFunction(() => [...document.querySelectorAll('#pj .vs .k')].filter(x => /pièces/.test(x.textContent)).length === 3, null, { timeout: 20000 });
  ok(await pj.locator('#pj .vs img[src^="data:image"]').count() === 3 || !(await pj.evaluate(() => window.__pj.gl)), 'projet : 3 modèles en images 3D');
  await pj.locator('#pj .vs button').nth(1).click(); await pj.waitForSelector('#pjbc');
  ok(/pieds en X/.test(await pj.textContent('#pj .t h1')), 'projet : modèle choisi ouvert en 3D');
  await pj.click('#pjbx'); await pj.waitForTimeout(300); await pj.click('#pjbc'); await pj.fill('#pjpb [data-k=H]', '500'); await pj.waitForTimeout(900);
  ok(await pj.evaluate(() => window.__pj.cur.tpl.d.H) === 500, 'projet : les cotes refont le modèle');
  await pj.click('#pjbl'); await pj.waitForTimeout(200);
  const [pjd] = await Promise.all([pj.waitForEvent('download'), pj.click('[data-g]')]);
  const dx = require('fs').readFileSync(await pjd.path(), 'utf8');
  ok(/ENTITIES[\s\S]*PIED_EN_LONG[\s\S]*EOF/.test(dx) && (dx.match(/POLYLINE/g) || []).length > 20, 'projet : DXF imbriqué de toutes les pièces');
  await pj.click('#pjbs'); await pj.waitForTimeout(200);
  const [pjf] = await Promise.all([pj.waitForEvent('download', { timeout: 30000 }), pj.click('#pjpf')]);
  const pf = require('fs').readFileSync(await pjf.path(), 'latin1');
  ok(/^%PDF/.test(pf) && (pf.match(/\/Type\/Page\//g) || []).length >= 5 && /Liste des pi/.test(pf) && /Montage/.test(pf), 'projet : PDF avec la 3D, les pièces à plat et le montage');
  const rep = await pj.evaluate(() => import('./proj.js').then(m => [m.prompt('porte-bûches', { mat: 'acier', T: 2, X: 3000, Y: 1500 }), JSON.stringify({ variantes: [m.save(m.make('caisse', 0, { T: 2 })), m.save(m.make('caisse', 1, { T: 2 })), m.save(m.make('jard', 2, { T: 2 }))].map(v => ({ ...v, tpl: undefined })) })]));
  ok(/porte-bûches/.test(rep[0]) && /FRANCHEMENT DIFFÉRENTS/.test(rep[0]) && /"pieces"/.test(rep[0]), 'projet : demande pour Claude avec exemple');
  await pj.evaluate(() => window.__pj.ai()); await pj.click('#pjpc'); await pj.waitForSelector('#pjpr');
  await pj.fill('#pjpr', 'Voici :\n```json\n' + rep[1] + '\n```\nBonne chance'); await pj.click('#pjpv'); await pj.waitForTimeout(400);
  ok(await pj.locator('#pj .vs button').count() === 3, 'projet : réponse de Claude, 3 modèles à choisir');
  await pj.evaluate(() => window.__pj.home()); await pj.waitForTimeout(200);
  ok(/pieds en X/.test(await pj.textContent('#pj .lst')), 'projet : enregistré dans mes projets');
  await pj.close();

  const d = await page({ width: 1280, height: 900 });
  await d.waitForTimeout(300);
  ok(errs.length === 0, 'écran ordinateur sans erreur');
  await d.click('#home [data-go="bnew"]'); await d.waitForTimeout(900);
  await d.keyboard.type('120'); await d.keyboard.press('Enter'); await d.keyboard.type('80'); await d.waitForTimeout(200);
  const a = await d.evaluate(() => window.__t.S.c[0].v);
  await d.keyboard.press('Control+z'); await d.waitForTimeout(200);
  const z = await d.evaluate(() => window.__t.S.c[0].v);
  ok(a === 80 && z === 50, `clavier : saisie (${a}) puis Ctrl+Z (${z})`);

  if (errs.length) console.log('Erreurs JavaScript :\n  ' + errs.join('\n  '));
  await browser.close(); server.close();
  console.log(fails ? `\n${fails} test(s) en échec` : '\nTout est bon.');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
