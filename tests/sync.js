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
// faux Supabase : comptes, espaces (solo / entreprise), membres, invitations et données, avec les mêmes gardes que la base
const ESP=new Map(),MEM=[],INV=[],DATA=new Map();let clock=0,nid=0;const id=p=>p+'-'+(++nid);
const uidOf=e=>'uid-'+e.split('@')[0];const tok=e=>'h.'+Buffer.from(JSON.stringify({sub:uidOf(e),email:e})).toString('base64url')+'.s';
const who=q=>{const a=(q.headers()['authorization']||'').split('.')[1];try{return JSON.parse(Buffer.from(a,'base64url').toString())}catch(x){return null}};
const role=(e,u)=>MEM.find(m=>m.espace_id===e&&m.user_id===u)?.role;
const user=e=>{const u=uidOf(e);if(!MEM.some(m=>m.user_id===u)){const s=id('solo');ESP.set(s,{id:s,type:'solo',nom:'Solo',plan:'lancement',fin:null});MEM.push({espace_id:s,user_id:u,role:'chef',email:e,depuis:++clock})}};
const db={get:k=>[...DATA.values()].find(x=>x.k===k&&ESP.get(x.espace_id)?.type==='solo'&&MEM.some(m=>m.espace_id===x.espace_id&&m.user_id==='uid-a')),of:(e,k)=>DATA.get(e+'|'+k)};
async function mock(ctx){await ctx.route('https://kgazuypxugsmpcdbupqz.supabase.co/**',async r=>{const q=r.request(),u=new URL(q.url()),b=q.postData()?JSON.parse(q.postData()):null,P=u.searchParams,eq=n=>(P.get(n)||'').replace(/^eq\./,'');
 const J=(s,j)=>r.fulfill({status:s,contentType:'application/json',body:JSON.stringify(j)}),E=(m)=>J(400,{message:m});
 if(u.pathname==='/auth/v1/token'){if(P.get('grant_type')==='password'){if(b.password!=='motdepasse1')return J(400,{error_code:'invalid_credentials',msg:'Invalid login credentials'});user(b.email);return J(200,{access_token:tok(b.email),refresh_token:b.email,expires_in:3600,user:{email:b.email}})}const e=b.refresh_token;return J(200,{access_token:tok(e),refresh_token:e,expires_in:3600})}
 if(u.pathname==='/auth/v1/logout')return r.fulfill({status:204});
 const me=who(q);if(!me)return J(401,{message:'jwt'});const U=me.sub;
 if(u.pathname==='/rest/v1/pliage_membre'){if(P.get('user_id'))return J(200,MEM.filter(m=>m.user_id===U).map(m=>({role:m.role,pliage_espace:ESP.get(m.espace_id)})));const e=eq('espace_id');if(!role(e,U))return J(200,[]);return J(200,MEM.filter(m=>m.espace_id===e).sort((a,b)=>a.depuis-b.depuis).map(({user_id,role,email})=>({user_id,role,email})))}
 if(u.pathname==='/rest/v1/pliage_invitation'){const e=eq('espace_id');return J(200,role(e,U)==='chef'?INV.filter(i=>i.espace_id===e):[])}
 if(u.pathname==='/rest/v1/pliage_data'){if(q.method()==='GET'){const e=eq('espace_id');if(!role(e,U))return J(200,[]);const g=P.get('srv');let rows=[...DATA.values()].filter(x=>x.espace_id===e).sort((a,b)=>a.srv.localeCompare(b.srv));if(g)rows=rows.filter(x=>Date.parse(x.srv)>Date.parse(g.slice(3)));const off=+P.get('offset')||0;return J(200,rows.slice(off,off+500).map(({k,v,ts,srv})=>({k,v,ts,srv})))}
  for(const x of b){const rl=role(x.espace_id,U);if(!rl)return J(403,{message:'pas membre'});const key=x.espace_id+'|'+x.k,o=DATA.get(key);if(o&&x.ts<o.ts)continue;let v=x.v;const ty=x.v?.t||o?.v?.t;
   if(rl!=='chef'&&ESP.get(x.espace_id).type==='entreprise'){if(['presse','outils','logo'].includes(ty))continue;if(ty==='prix'){if(!o)continue;v={...o.v,dn:x.v?.dn}}}
   clock++;DATA.set(key,{espace_id:x.espace_id,k:x.k,v,ts:x.ts,srv:new Date(Date.UTC(2026,0,1)+clock*1000).toISOString()})}return r.fulfill({status:201})}
 const f=u.pathname.replace('/rest/v1/rpc/','');
 if(f==='pliage_mes_invitations')return J(200,INV.filter(i=>i.email===me.email.toLowerCase()).map(i=>({id:i.id,nom:ESP.get(i.espace_id).nom,role:i.role,par:i.par})));
 if(f==='pliage_creer_entreprise'){const e=id('ent');ESP.set(e,{id:e,type:'entreprise',nom:b.nom,plan:'lancement',fin:null});MEM.push({espace_id:e,user_id:U,role:'chef',email:me.email,depuis:++clock});return J(200,e)}
 if(f==='pliage_inviter'){if(role(b.e,U)!=='chef')return E('réservé au chef');const m=b.mail.toLowerCase();if(!/^\S+@\S+\.\S+$/.test(m))return E('e-mail pas valable');if(MEM.some(x=>x.espace_id===b.e&&x.email===m))return E('déjà membre');INV.push({id:id('inv'),espace_id:b.e,email:m,role:b.r,par:me.email});return J(200,null)}
 if(f==='pliage_accepter'){const i=INV.findIndex(x=>x.id===b.i&&x.email===me.email);if(i<0)return E('invitation introuvable');const v=INV.splice(i,1)[0];MEM.push({espace_id:v.espace_id,user_id:U,role:v.role,email:me.email,depuis:++clock});return J(200,v.espace_id)}
 if(f==='pliage_annuler_invitation'){const i=INV.findIndex(x=>x.id===b.i);if(i>=0)INV.splice(i,1);return J(200,null)}
 if(f==='pliage_retirer'){if(b.u!==U&&role(b.e,U)!=='chef')return E('réservé au chef');const i=MEM.findIndex(x=>x.espace_id===b.e&&x.user_id===b.u);if(i>=0)MEM.splice(i,1);return J(200,null)}
 if(f==='pliage_role_membre'){if(role(b.e,U)!=='chef')return E('réservé au chef');MEM.find(x=>x.espace_id===b.e&&x.user_id===b.u).role=b.r;return J(200,null)}
 if(f==='pliage_renommer'){ESP.get(b.e).nom=b.nom;return J(200,null)}
 return J(404,{})})}
(async()=>{await new Promise(r=>server.listen(0,r));const URL=`http://localhost:${server.address().port}/`;const b=await chromium.launch(),ok=(c,t)=>{console.log((c?'  ok   ':'  FAIL ')+t);if(!c)fails++};
const pc=await b.newContext({serviceWorkers:'block'}),na=await b.newContext({serviceWorkers:'block'});await mock(pc);await mock(na);
const P=await pc.newPage(),N=await na.newPage();
for(const p of [P,N]){await p.goto(URL);await p.waitForFunction(()=>window.__t)}
// le PC a des prix, le natel rien
await P.evaluate(()=>{const o=JSON.parse(localStorage.getItem('pliage-db')||'{}');o.prix={t:'prix',v:5,ent:'TDesign',tp:45,th:95};localStorage.setItem('pliage-db',JSON.stringify(o))});await P.reload();await P.waitForFunction(()=>window.__t);
const login=async(p,pw='motdepasse1',em='a@b.ch')=>{if(!(await p.isVisible('#dU')))await p.click('#acc');await p.fill('#sye',em);await p.fill('#syp',pw);await p.evaluate(()=>document.getElementById('syl').click());await p.waitForTimeout(800)};
await login(P,'faux12345');ok(/faux/.test(await P.textContent('#sym')),'mauvais mot de passe : '+await P.textContent('#sym'));
await login(P);ok(/a@b\.ch/.test(await P.textContent('#syb'))&&/Abonnement/.test(await P.textContent('#syb')),'PC connecté, espace compte affiché');await P.waitForTimeout(800);
ok(db.get('prix')?.v.ent==='TDesign','prix du PC dans le compte');
await login(N);await N.waitForTimeout(1000);
ok(await N.evaluate(()=>JSON.parse(localStorage.getItem('pliage-db')).prix?.ent)==='TDesign','prix arrivés sur le natel');
ok(await N.evaluate(()=>document.getElementById('x-ent')?.value)==='TDesign','natel : affiché dans les réglages');
// changement sur le natel -> PC
await N.evaluate(()=>{const e=document.getElementById('x-ent');e.value='TDesign Sàrl';e.dispatchEvent(new Event('input',{bubbles:true}))});await N.waitForTimeout(3500);
ok(db.get('prix')?.v.ent==='TDesign Sàrl','modif du natel envoyée');
await P.evaluate(()=>window.__t.sync());await P.waitForTimeout(800);
ok(await P.evaluate(()=>document.getElementById('x-ent')?.value)==='TDesign Sàrl','modif arrivée sur le PC');
await P.evaluate(()=>{document.getElementById('x-ent').value='PC final';document.getElementById('x-ent').dispatchEvent(new Event('input',{bubbles:true}))});
await P.waitForTimeout(3500);await N.evaluate(()=>window.__t.sync());await N.waitForTimeout(800);
ok(await N.evaluate(()=>document.getElementById('x-ent')?.value)==='PC final','aller-retour PC -> natel');
// espace entreprise : le chef crée TDesign avec ses prix, invite l'ouvrier ; l'ouvrier rejoint et voit les prix du chef sans pouvoir les changer
const vis=p=>p.evaluate(()=>{const d=document.getElementById('dU');if(!d.open){document.getElementById('acc').click()}});
await vis(P);await P.waitForTimeout(500);ok(await P.isVisible('#spk'),'chef : formulaire « Créer l\'entreprise »');
await P.fill('#spn','TDesign');await P.click('#spk');await P.waitForTimeout(1200);
const E1=[...ESP.values()].find(e=>e.type==='entreprise')?.id;ok(E1&&db.of(E1,'prix')?.v.ent==='PC final','entreprise créée avec les prix emmenés');
ok(/chef/.test(await P.textContent('#spm')),'chef : liste des membres');
await P.fill('#spi','Ouvrier@B.ch');await P.click('#spib');await P.waitForTimeout(600);ok(/ouvrier@b\.ch/.test(await P.textContent('#spm')),'invitation affichée chez le chef : '+(await P.textContent('#spmsg')));
const wc=await b.newContext({serviceWorkers:'block'});await mock(wc);const W=await wc.newPage();await W.goto(URL);await W.waitForFunction(()=>window.__t);
await W.evaluate(()=>{const o=JSON.parse(localStorage.getItem('pliage-db')||'{}');o.prix={t:'prix',v:5,ent:'Ouvrier perso',tp:45,th:50};localStorage.setItem('pliage-db',JSON.stringify(o))});await W.reload();await W.waitForFunction(()=>window.__t);
await login(W,'motdepasse1','ouvrier@b.ch');await W.waitForTimeout(800);ok(/t'invite/.test(await W.textContent('#syb')),'ouvrier : invitation reçue');
await W.click('[data-ia]');await W.waitForTimeout(1500);
ok(await W.evaluate(()=>document.getElementById('x-ent')?.value)==='PC final','ouvrier : prix de l\'entreprise affichés');
ok(await W.evaluate(()=>document.getElementById('pre').closest('section').inert&&!document.getElementById('ron').hidden),'ouvrier : presse et prix en lecture seule');
await W.evaluate(()=>{const L=window.__t.loc,o=L.get();o.fiche_w={t:'fiche',d:Date.now(),nom:'Chéneau ouvrier'};o.prix={...o.prix,th:10};L.set(o)});await W.waitForTimeout(3500);
ok(db.of(E1,'fiche_w')?.v.nom==='Chéneau ouvrier'&&db.of(E1,'prix').v.th!==10,'fiche de l\'ouvrier partagée, prix protégés');
await W.evaluate(()=>{document.getElementById('dU').open||document.getElementById('acc').click()});await W.waitForTimeout(300);
const solo=await W.$('[data-sp]:not(.on)');await solo.click();await W.waitForTimeout(1200);
ok(await W.evaluate(()=>document.getElementById('x-ent')?.value==='Ouvrier perso'&&!document.querySelector('#pre').closest('section').inert),'ouvrier : retour dans son Solo, ses prix à lui');
await P.evaluate(()=>window.__t.sync());await P.waitForTimeout(800);ok(await P.evaluate(()=>!!JSON.parse(localStorage.getItem('pliage-db')).fiche_w),'chef : fiche de l\'ouvrier reçue');
// le chef enlève l'ouvrier : l'ouvrier revient dans son Solo
await W.click('[data-sp]:not(.on)');await W.waitForTimeout(1000);
await P.evaluate(()=>{window.confirm=()=>true;const d=document.getElementById('dU');if(d.open)d.close();document.getElementById('acc').click()});await P.waitForTimeout(800);await P.click('[data-mx]');await P.waitForTimeout(500);
await W.evaluate(async()=>{await window.__t.syEsp()});await W.waitForTimeout(300);
ok(await W.evaluate(()=>document.getElementById('x-ent')?.value)==='Ouvrier perso','ouvrier enlevé : revient dans son Solo');
await wc.close();
await P.evaluate(()=>{window.confirm=()=>true;document.getElementById('syo').click()});await P.waitForTimeout(300);
ok(/Se connecter/.test(await P.textContent('#syb'))&&await P.evaluate(()=>JSON.parse(localStorage.getItem('pliage-db')).prix?.ent)==='PC final','déconnexion : retour aux données Solo');
// langues : anglais et portugais
for(const [lg,h,dv] of [['en','What are we bending?','QUOTE'],['pt','O que vamos dobrar?','ORÇAMENTO']]){const c=await b.newContext({serviceWorkers:'block'});await c.addInitScript(l=>localStorage.setItem('pliage-lang',l),lg);const p=await c.newPage();await p.goto(URL);await p.waitForFunction(()=>window.__t);await p.waitForTimeout(300);
 ok((await p.textContent('#vp h1, .pg h1')).trim()===h||(await p.evaluate(()=>document.body.innerText)).includes(h),lg+' : accueil traduit');
 const pdf=await p.evaluate(async()=>{const t=window.__t;let r=t.pdf(...t.devis([{nom:'Cornière 50/50',desc:'Alu 2 mm',n:1,t:10}],{cl:'X',co:'Y',ad:'Z',no:'1',ob:'',rf:''},'CHF'));if(r instanceof Blob)r=new Uint8Array(await r.arrayBuffer());return Array.from(r,c=>String.fromCharCode(c)).join('')});
 ok(pdf.includes(dv.normalize('NFC').replace('Ç','\xc7'))||pdf.includes(dv),lg+' : devis PDF traduit');await c.close()}
await b.close();server.close();console.log(fails?`\n${fails} test(s) en échec.`:'\nSynchro : tout est bon.');process.exit(fails?1:0)})();
