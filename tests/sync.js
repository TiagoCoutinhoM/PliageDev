// Test de la synchro entre deux appareils, avec un faux Supabase : node tests/sync.js
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  const p = path.join(ROOT, f);
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
let fails = 0;
const {chromium}=require('playwright');
const db=new Map();let clock=0;const tok=u=>{const p=Buffer.from(JSON.stringify({sub:'uid-1',email:u})).toString('base64url');return 'h.'+p+'.s'};
async function mock(ctx){await ctx.route('https://kgazuypxugsmpcdbupqz.supabase.co/**',async r=>{const q=r.request(),u=new URL(q.url()),b=q.postData()?JSON.parse(q.postData()):null;
 const J=(s,j)=>r.fulfill({status:s,contentType:'application/json',body:JSON.stringify(j)});
 if(u.pathname==='/auth/v1/token'){if(u.searchParams.get('grant_type')==='password'){if(b.password!=='motdepasse1')return J(400,{error_code:'invalid_credentials',msg:'Invalid login credentials'});return J(200,{access_token:tok(b.email),refresh_token:'r',expires_in:3600,user:{email:b.email}})}return J(200,{access_token:tok('a@b.ch'),refresh_token:'r',expires_in:3600})}
 if(u.pathname==='/auth/v1/logout')return r.fulfill({status:204});
 if(u.pathname==='/rest/v1/pliage_items'){if(q.method()==='GET'){const g=u.searchParams.get('srv');let rows=[...db.values()].sort((a,b)=>a.srv.localeCompare(b.srv));if(g)rows=rows.filter(x=>Date.parse(x.srv)>Date.parse(g.slice(3)));const off=+u.searchParams.get('offset')||0;return J(200,rows.slice(off,off+500))}
  for(const x of b){const o=db.get(x.k);if(o&&x.ts<o.ts)continue;clock++;db.set(x.k,{k:x.k,v:x.v,ts:x.ts,srv:new Date(Date.UTC(2026,0,1)+clock*1000).toISOString()})}return r.fulfill({status:201})}
 return J(404,{})})}
(async()=>{await new Promise(r=>server.listen(0,r));const URL=`http://localhost:${server.address().port}/`;const b=await chromium.launch(),ok=(c,t)=>{console.log((c?'  ok   ':'  FAIL ')+t);if(!c)fails++};
const pc=await b.newContext({serviceWorkers:'block'}),na=await b.newContext({serviceWorkers:'block'});await mock(pc);await mock(na);
const P=await pc.newPage(),N=await na.newPage();
for(const p of [P,N]){await p.goto(URL);await p.waitForFunction(()=>window.__t)}
// le PC a des prix, le natel rien
await P.evaluate(()=>{const o=JSON.parse(localStorage.getItem('pliage-db')||'{}');o.prix={t:'prix',v:5,ent:'TDesign',tp:45,th:95};localStorage.setItem('pliage-db',JSON.stringify(o))});await P.reload();await P.waitForFunction(()=>window.__t);
const login=async(p,pw='motdepasse1')=>{if(!(await p.isVisible('#dU')))await p.click('#acc');await p.fill('#sye','a@b.ch');await p.fill('#syp',pw);await p.evaluate(()=>document.getElementById('syl').click());await p.waitForTimeout(800)};
await login(P,'faux12345');ok(/faux/.test(await P.textContent('#sym')),'mauvais mot de passe : '+await P.textContent('#sym'));
await login(P);ok(/a@b\.ch/.test(await P.textContent('#syb'))&&/Abonnement/.test(await P.textContent('#syb')),'PC connecté, espace compte affiché');await P.waitForTimeout(800);
ok(db.has('prix')&&db.get('prix').v.ent==='TDesign','prix du PC dans le compte');
await login(N);await N.waitForTimeout(1000);
ok(await N.evaluate(()=>JSON.parse(localStorage.getItem('pliage-db')).prix?.ent)==='TDesign','prix arrivés sur le natel');
ok(await N.evaluate(()=>document.getElementById('x-ent')?.value)==='TDesign','natel : affiché dans les réglages');
// changement sur le natel -> PC
await N.evaluate(()=>{const e=document.getElementById('x-ent');e.value='TDesign Sàrl';e.dispatchEvent(new Event('input',{bubbles:true}))});await N.waitForTimeout(3500);
ok(db.get('prix').v.ent==='TDesign Sàrl','modif du natel envoyée');
await P.evaluate(()=>window.__t.sync());await P.waitForTimeout(800);
ok(await P.evaluate(()=>document.getElementById('x-ent')?.value)==='TDesign Sàrl','modif arrivée sur le PC');
await P.evaluate(()=>{document.getElementById('x-ent').value='PC final';document.getElementById('x-ent').dispatchEvent(new Event('input',{bubbles:true}))});
await P.waitForTimeout(3500);await N.evaluate(()=>window.__t.sync());await N.waitForTimeout(800);
ok(await N.evaluate(()=>document.getElementById('x-ent')?.value)==='PC final','aller-retour PC -> natel');
await P.evaluate(()=>{window.confirm=()=>true;document.getElementById('syo').click()});await P.waitForTimeout(300);
ok(/Se connecter/.test(await P.textContent('#syb'))&&await P.evaluate(()=>JSON.parse(localStorage.getItem('pliage-db')).prix?.ent)==='PC final','déconnexion : données gardées');
// langues : anglais et portugais
for(const [lg,h,dv] of [['en','What are we bending?','QUOTE'],['pt','O que vamos dobrar?','ORÇAMENTO']]){const c=await b.newContext({serviceWorkers:'block'});await c.addInitScript(l=>localStorage.setItem('pliage-lang',l),lg);const p=await c.newPage();await p.goto(URL);await p.waitForFunction(()=>window.__t);await p.waitForTimeout(300);
 ok((await p.textContent('#vp h1, .pg h1')).trim()===h||(await p.evaluate(()=>document.body.innerText)).includes(h),lg+' : accueil traduit');
 const pdf=await p.evaluate(async()=>{const t=window.__t;let r=t.pdf(...t.devis([{nom:'Cornière 50/50',desc:'Alu 2 mm',n:1,t:10}],{cl:'X',co:'Y',ad:'Z',no:'1',ob:'',rf:''},'CHF'));if(r instanceof Blob)r=new Uint8Array(await r.arrayBuffer());return Array.from(r,c=>String.fromCharCode(c)).join('')});
 ok(pdf.includes(dv.normalize('NFC').replace('Ç','\xc7'))||pdf.includes(dv),lg+' : devis PDF traduit');await c.close()}
await b.close();server.close();console.log(fails?`\n${fails} test(s) en échec.`:'\nSynchro : tout est bon.');process.exit(fails?1:0)})();
