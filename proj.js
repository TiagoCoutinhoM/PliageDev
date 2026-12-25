// projet en kit : des tôles posées en 3D, les tenons, fentes et entailles se calculent tout seuls, puis tout part à plat pour le laser
// repère du projet en mm : x = longueur (gauche → droite), y = profondeur (avant → arrière), z = hauteur
const f1=v=>(Math.round(v*10)/10).toString().replace('.',','),hyp=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const AX={x:0,y:1,z:2},A2={x:[1,2],y:[0,2],z:[0,1]},DEN={alu:2.7,acier:7.85,inox:7.95},MAT={alu:'Alu',acier:'Acier',inox:'Inox'},NAX=['x','y','z'];
const num=v=>{const n=typeof v==='number'?v:parseFloat(String(v??'').replace(',','.'));return Number.isFinite(n)?n:NaN};

// ---------- formes : points [u,v,b] (b = arrondi du trait vers le point suivant, comme dans un DXF)
const area=P=>P.reduce((t,p,i)=>{const q=P[(i+1)%P.length];return t+p[0]*q[1]-p[1]*q[0]},0)/2;
function arc(p,q,b){const c=hyp(p,q);if(Math.abs(b)<1e-9||c<1e-9)return[];const th=4*Math.atan(b),d=c*(1-b*b)/(4*b),ux=(q[0]-p[0])/c,uy=(q[1]-p[1])/c,cx=(p[0]+q[0])/2-uy*d,cy=(p[1]+q[1])/2+ux*d,r=Math.hypot(p[0]-cx,p[1]-cy),a0=Math.atan2(p[1]-cy,p[0]-cx),n=Math.max(2,Math.ceil(Math.abs(th)/(Math.PI/18))),o=[];for(let k=1;k<n;k++){const a=a0+th*k/n;o.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}return o}
const dense=P=>{const o=[];P.forEach((p,i)=>{o.push([p[0],p[1]]);if(p[2])o.push(...arc(p,P[(i+1)%P.length],p[2]))});return o};
const perim=P=>{const D=dense(P);return D.reduce((t,p,i)=>t+hyp(p,D[(i+1)%D.length]),0)};
const inside=(q,D)=>{let o=false;for(let i=0,j=D.length-1;i<D.length;j=i++){const a=D[i],b=D[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])o=!o}return o};
const rev=P=>{const n=P.length;return P.map((_,k)=>{const p=P[(n-k)%n];return[p[0],p[1],-(P[(n-k-1+n)%n][2]||0)]})};
const box=D=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of D){a=Math.min(a,p[0]);b=Math.min(b,p[1]);c=Math.max(c,p[0]);d=Math.max(d,p[1])}return[a,b,c,d]};
function rectP(r,ra){const a=Math.min(r[0],r[2]),b=Math.min(r[1],r[3]),c=Math.max(r[0],r[2]),d=Math.max(r[1],r[3]);ra=Math.min(num(ra)||0,(c-a)/2-.01,(d-b)/2-.01);if(!(ra>.05))return[[a,b,0],[c,b,0],[c,d,0],[a,d,0]];const k=Math.tan(Math.PI/8);return[[a+ra,b,0],[c-ra,b,k],[c,b+ra,0],[c,d-ra,k],[c-ra,d,0],[a+ra,d,k],[a,d-ra,0],[a,b+ra,k]]}
function oblP(u,v,w,h){if(Math.abs(w-h)<.01)return circP(u,v,w);if(w>h){const r=h/2;return[[u-w/2+r,v-r,0],[u+w/2-r,v-r,1],[u+w/2-r,v+r,0],[u-w/2+r,v+r,1]]}const r=w/2;return[[u-r,v-h/2+r,1],[u+r,v-h/2+r,0],[u+r,v+h/2-r,1],[u-r,v+h/2-r,0]]}
const circP=(u,v,d)=>[[u-d/2,v,1],[u+d/2,v,1]];
// une forme décrite par l'IA (ou par moi) -> points
function shp(s){if(!s)return null;if(Array.isArray(s)){const P=s.map(p=>[num(p[0]),num(p[1]),num(p[2])||0]);return P.length>2&&P.every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]))?P:null}if(Array.isArray(s.r)&&s.r.length===4&&s.r.every(v=>Number.isFinite(num(v))))return rectP(s.r.map(num),s.ra);if(Array.isArray(s.p))return shp(s.p);return null}
function hole(h){if(!h||typeof h!=='object')return[];const one=(du,dv)=>{const m=p=>[num(p[0])+du,num(p[1])+dv];if(Array.isArray(h.c)&&num(h.d)>0){const[u,v]=m(h.c);return circP(u,v,num(h.d))}if(Array.isArray(h.o)&&h.o.length>=4){const[u,v]=m(h.o);return oblP(u,v,num(h.o[2]),num(h.o[3]))}if(Array.isArray(h.r)&&h.r.length===4){const r=h.r.map(num);return rectP([r[0]+du,r[1]+dv,r[2]+du,r[3]+dv],h.ra)}if(Array.isArray(h.p))return(shp(h.p)||[]).map(p=>[p[0]+du,p[1]+dv,p[2]]);return null};
 const n=Array.isArray(h.n)?h.n:[1,1],d=Array.isArray(h.pas)?h.pas:[0,0],nx=Math.max(1,Math.min(60,Math.round(num(n[0])||1))),ny=Math.max(1,Math.min(60,Math.round(num(n[1])||1))),o=[];for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const P=one(i*(num(d[0])||0),j*(num(d[1])||0));if(P&&P.length>1&&P.every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])))o.push(P)}return o}

// ---------- projet : on lit et on vérifie
export function norm(src){const p=typeof src==='string'?JSON.parse(src):src;if(!p||!Array.isArray(p.pieces||p.parts))throw new Error('Pas de liste de pièces.');const mat=MAT[p.mat]?p.mat:'acier',T=num(p.T)>0?num(p.T):2,j=num(p.jeu)>=0?Math.min(1,num(p.jeu)):.2,W=[];
 const parts=(p.pieces||p.parts).map((q,i)=>{const pl=NAX.includes(q.plan||q.pl)?(q.plan||q.pl):null,o=num(q.pos??q.o),sh=shp(q.forme||q.sh);if(!pl||!Number.isFinite(o)||!sh){W.push(`Pièce ${i+1} (${q.nom||'?'}) : plan, position ou forme à corriger, je la laisse de côté.`);return null}let S=sh;if(area(S)<0)S=rev(S);const H=[];(q.trous||q.tr||[]).forEach(h=>{const L=hole(h);if(L===null)return;L.forEach(P=>H.push(area(P)>0?rev(P):P))});return{id:'p'+(i+1),nm:String(q.nom||q.nm||'Pièce '+(i+1)).slice(0,60),pl,o,T:num(q.T)>0?num(q.T):T,mat:MAT[q.mat]?q.mat:mat,q:Math.max(1,Math.round(num(q.qte??q.q)||1)),sh:S,ho:H,lib:!!q.libre}}).filter(Boolean);
 if(!parts.length)throw new Error('Aucune pièce lisible.');return{nm:String(p.nom||p.nm||'Projet').slice(0,80),desc:String(p.desc||'').slice(0,300),mat,T,j,asm:p.assemblage==='aucun'?'aucun':'tenons',parts,W}}

const w3=(P,p,off=0)=>{const w=[0,0,0];w[AX[P.pl]]=P.o+off;w[A2[P.pl][0]]=p[0];w[A2[P.pl][1]]=p[1];return w};
const cen=D=>{let a=0,x=0,y=0;for(let i=0;i<D.length;i++){const p=D[i],q=D[(i+1)%D.length],c=p[0]*q[1]-q[0]*p[1];a+=c;x+=(p[0]+q[0])*c;y+=(p[1]+q[1])*c}return Math.abs(a)<1e-9?D[0]:[x/(3*a),y/(3*a)]};

// ---------- assemblage : tenons dans des mortaises, entailles à mi-hauteur quand deux tôles se croisent
export function build(pj){const P=pj.parts.map(q=>({...q,D:dense(q.sh),HD:q.ho.map(dense),bump:{},slot:[],warn:[],link:new Set}));const j=pj.j;
 const inB=(B,u,v,m=0)=>{const q=[u,v];if(!inside(q,B.D))return false;for(const H of B.HD){const b=box(H);if(u>b[0]-m&&u<b[2]+m&&v>b[1]-m&&v<b[3]+m&&inside(q,H))return false}return true};
 const at=(B,c,cv,d,dv)=>{const q=[0,0];q[c]=cv;q[d]=dv;return q};
 if(pj.asm!=='aucun'){
  // une tôle dont un bord droit touche la face d'une autre : tenons sur le bord, mortaises dans l'autre
  for(const A of P)for(const B of P){if(A===B||A.pl===B.pl||A.lib)continue;const nA=AX[A.pl],nB=AX[B.pl],cA=A2[A.pl].indexOf(nB),dA=1-cA,cB=A2[B.pl].indexOf(nA),dB=1-cB,ce=cen(A.D);
   A.sh.forEach((p,i)=>{const q=A.sh[(i+1)%A.sh.length];if(p[2]||Math.abs(p[cA]-q[cA])>.01)return;const e=p[cA];for(const s of[1,-1]){const fc=B.o+s*B.T/2;if(Math.abs(e-fc)>.6||Math.sign(ce[cA]-B.o)!==s)continue;
    const t0=Math.min(p[dA],q[dA]),t1=Math.max(p[dA],q[dA]),ok=t=>[-1,1].every(g=>{const qq=at(B,cB,A.o+g*(A.T/2+j+.5),dB,t);return inB(B,qq[0],qq[1],j+1)}),I=[];let st=null;
    for(let t=t0+1;t<=t1-1+1e-6;t+=1){const k=ok(t);if(k&&st===null)st=t;if((!k||t>t1-1.5)&&st!==null){const en=k?t:t-1;if(en-st>=10)I.push([st,en]);st=null}}
    I.forEach(([a0,a1])=>{const L=a1-a0,n=Math.max(1,Math.min(8,Math.round(L/140))),tw=Math.max(6,Math.min(40,L/(2*n+1)));for(let k=0;k<n;k++){const tc=a0+L*(k+.5)/n,a=tc-tw/2,b=tc+tw/2;(A.bump[i]=A.bump[i]||[]).push({k:dA,a,b,v:e-s*B.T});const r=[0,0,0,0];r[cB]=A.o-A.T/2-j;r[cB+2]=A.o+A.T/2+j;r[dB]=a-j;r[dB+2]=b+j;B.slot.push(rectP(r).reverse())}A.link.add(B.id);B.link.add(A.id)})}})}
  // deux tôles qui se croisent : une entaille par le haut dans l'une, par le bas dans l'autre
  for(let x=0;x<P.length;x++)for(let y=x+1;y<P.length;y++){let A=P[x],B=P[y];if(A.pl===B.pl||A.link.has(B.id)||A.lib||B.lib)continue;const nA=AX[A.pl],nB=AX[B.pl],tAx=3-nA-nB,cA=A2[A.pl].indexOf(nB),dA=1-cA,cB=A2[B.pl].indexOf(nA),dB=1-cB;
   const bA=box(A.D),bB=box(B.D),t0=Math.max(bA[dA],bB[dB]),t1=Math.min(bA[dA+2],bB[dB+2]);if(!(t1-t0>8))continue;let s0=null,s1=null;
   for(let t=t0;t<=t1+1e-6;t+=.5){const qa=at(A,cA,B.o,dA,t),qb=at(B,cB,A.o,dB,t);if(inside(qa,A.D)&&inside(qb,B.D)){if(s0===null)s0=t;s1=t}}if(s0===null||s1-s0<8)continue;
   const edge=(Q,c,d,tv,cv,w)=>Q.sh.findIndex((p,i)=>{const q=Q.sh[(i+1)%Q.sh.length];return!p[2]&&Math.abs(p[d]-q[d])<.01&&Math.abs(p[d]-tv)<1.2&&Math.min(p[c],q[c])<cv-w&&Math.max(p[c],q[c])>cv+w});
   const m=(s0+s1)/2,wA=B.T/2+j,wB=A.T/2+j;let eA=edge(A,cA,dA,s1,B.o,wA+1),eB=edge(B,cB,dB,s0,A.o,wB+1),up=true;if(eA<0||eB<0){eA=edge(A,cA,dA,s0,B.o,wA+1);eB=edge(B,cB,dB,s1,A.o,wB+1);up=false}
   if(eA<0||eB<0){A.warn.push(`Croise « ${B.nm} » sans bord pour l'entaille : à revoir.`);continue}
   (A.bump[eA]=A.bump[eA]||[]).push({k:cA,a:B.o-wA,b:B.o+wA,v:m});(B.bump[eB]=B.bump[eB]||[]).push({k:cB,a:A.o-wB,b:A.o+wB,v:m});A.link.add(B.id);B.link.add(A.id);void up}}
 // on reconstruit chaque contour avec ses tenons et ses entailles
 for(const A of P){const o=[];A.sh.forEach((p,i)=>{o.push(p.slice());const L=A.bump[i];if(!L)return;const q=A.sh[(i+1)%A.sh.length],k=L[0].k,c=1-k,e=p[c],up=q[k]>p[k],lo=Math.min(p[k],q[k])+.5,hi=Math.max(p[k],q[k])-.5;let last=up?-1e9:1e9;
   L.sort((x,y)=>up?x.a-y.a:y.a-x.a).forEach(b=>{if(b.a<lo||b.b>hi||(up?b.a<last:b.b>last)){A.warn.push('Un tenon ou une entaille ne tient pas sur son bord.');return}const pt=(al,ac)=>{const z=[0,0,0];z[k]=al;z[c]=ac;return z};if(up)o.push(pt(b.a,e),pt(b.a,b.v),pt(b.b,b.v),pt(b.b,e));else o.push(pt(b.b,e),pt(b.b,b.v),pt(b.a,b.v),pt(b.a,e));last=up?b.b:b.a})});
  A.out=o;A.holes=[...A.ho,...A.slot];A.OD=dense(o);A.HD2=A.holes.map(dense);const ar=Math.abs(area(A.OD))-A.HD2.reduce((t,H)=>t+Math.abs(area(H)),0);A.kg=ar*A.T*DEN[A.mat]/1e6;A.lc=perim(o)+A.holes.reduce((t,H)=>t+perim(H),0);A.pc=1+A.holes.length;const b=box(A.OD);A.w=b[2]-b[0];A.h=b[3]-b[1];A.bx=b}
 return P}

// ---------- DXF : chaque pièce à plat (contours avec arrondis), en couches
function dxfOf(items){const L=[],g=(...a)=>{for(let i=0;i<a.length;i+=2)L.push(String(a[i]),String(a[i+1]))},n=v=>(Math.abs(v)<5e-5?0:v).toFixed(4),lys=[...new Set(items.map(x=>x.ly))];
 g(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,lys.length+1,0,'LAYER',2,'0',70,0,62,7,6,'CONTINUOUS');lys.forEach((l,i)=>g(0,'LAYER',2,l,70,0,62,1+i%6,6,'CONTINUOUS'));g(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
 for(const it of items)for(const C of it.C){g(0,'POLYLINE',8,it.ly,66,1,70,1,10,'0.0',20,'0.0',30,'0.0');C.forEach(p=>{g(0,'VERTEX',8,it.ly,10,n(p[0]),20,n(p[1]),30,'0.0');if(Math.abs(p[2]||0)>1e-6)g(42,n(p[2]))});g(0,'SEQEND',8,it.ly)}g(0,'ENDSEC',0,'EOF');return L.join('\r\n')+'\r\n'}
const lay=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w-]+/g,'_').toUpperCase().slice(0,40);
const mv=(C,dx,dy,b)=>C.map(P=>P.map(p=>[p[0]-b[0]+dx,p[1]-b[1]+dy,p[2]||0]));
// imbrication simple par rangées, sur des tôles X × Y, avec un écart
function nestG(L,X,Y,gap){const it=[];L.forEach(A=>{for(let k=0;k<A.q;k++){let w=A.w,h=A.h,rot=false;if(w>X&&h<=X&&w<=Y){rot=true;[w,h]=[h,w]}it.push({A,w,h,rot})}});it.sort((a,b)=>b.h-a.h);const S=[];let s=null;
 for(const q of it){if(q.w>X||q.h>Y){q.big=1;continue}if(!s)S.push(s={rows:[],y:0});let r=s.rows[s.rows.length-1];if(!r||r.x+q.w>X){if(r&&s.y+r.h+gap+q.h>Y){S.push(s={rows:[],y:0});r=null}const y=r?s.y+r.h+gap:0;if(r)s.y=y;r={x:0,y,h:q.h,it:[]};s.rows.push(r)}q.x=r.x;q.y=r.y;r.x+=q.w+gap;r.it.push(q)}return{S,big:it.filter(q=>q.big)}}
const rot90=C=>C.map(P=>P.map(p=>[-p[1],p[0],p[2]||0]));

// ---------- la demande pour Claude
export function prompt(d,o){return`Tu es un concepteur de pièces en tôle découpées au laser pour un atelier de pliage. Je décris un projet ; propose 3 modèles différents (simple, intermédiaire, plus travaillé), fabricables, assemblés par emboîtement (tenons et fentes) si possible, sans soudure.

MON PROJET : ${d}
Matière : ${MAT[o.mat]||'Acier'}, épaisseur ${f1(o.T)} mm. Tôles de ${o.X} × ${o.Y} mm au plus.

RÉPONDS UNIQUEMENT avec un bloc de code JSON, rien d'autre, de cette forme :
{"variantes":[{"nom":"…","desc":"une phrase : ce qui change dans ce modèle","mat":"${o.mat}","T":${o.T},"jeu":0.2,"pieces":[ … ]}, {…}, {…}]}

RÈGLES DU MODÈLE 3D (très important, l'appli calcule tout le reste) :
- Repère en mm : x = longueur (gauche → droite), y = profondeur (avant → arrière), z = hauteur (le sol est z = 0).
- Chaque pièce est une tôle PLATE : {"nom":"…","plan":"x"|"y"|"z","pos":nombre,"forme":…,"trous":[…],"qte":1}
  - "plan":"x" = tôle debout de côté (dans le plan y-z), placée à x = pos (milieu de l'épaisseur). Ses points de forme sont [y, z].
  - "plan":"y" = tôle debout de face (plan x-z), à y = pos. Ses points sont [x, z].
  - "plan":"z" = tôle à plat (plan x-y), à z = pos. Ses points sont [x, y].
- "forme" : soit un rectangle {"r":[u0,v0,u1,v1]} (avec "ra": rayon des coins si besoin), soit un contour [[u,v],[u,v],…] (points dans l'ordre, coordonnées du plan de la pièce, en mm absolus du repère). Les bords qui doivent recevoir des tenons doivent être des traits droits.
- "trous" (découpes à l'intérieur, au moins 2 × l'épaisseur des bords) : rond {"c":[u,v],"d":diamètre} ; oblong {"o":[u,v,largeur,hauteur]} (centre, taille) ; rectangle {"r":[u0,v0,u1,v1]} ; contour {"p":[[u,v],…]}. Répétition : ajoute "n":[nb_u,nb_v],"pas":[pas_u,pas_v].
- ASSEMBLAGE AUTOMATIQUE : quand le bord droit d'une tôle touche la FACE d'une autre (le bord est exactement à pos ± épaisseur/2 de l'autre tôle, et la tôle est à l'extérieur), l'appli ajoute des tenons sur ce bord et les mortaises dans l'autre. Quand deux tôles se croisent en X, l'appli fait une entaille à mi-hauteur dans chacune. Donc : place les bords exactement contre les faces, ne fais pas se chevaucher les tôles autrement.
- Exemple : deux côtés debout "plan":"y" à pos 0 et pos 300, une plaque de fond "plan":"z" à pos 50 dont les bords en y sont à 1 et 299 (épaisseur 2 : faces des côtés à 1 et 299) → tenons dans les côtés. Les côtés doivent dépasser au-dessus et en dessous de la plaque.
- Pense aux pieds, poignées, aérations, grilles (oblongs répétés), et à ce qu'aucune pièce ne dépasse ${o.X} × ${o.Y} mm.
- Mets "libre":true sur une pièce qui doit juste être posée (sans tenons), par exemple une grille amovible.`}
export const promptMod=(p,d)=>`Voici un projet de pièces en tôle (format JSON, mêmes règles que d'habitude : repère x longueur, y profondeur, z hauteur en mm ; chaque pièce plate avec "plan","pos","forme","trous" ; tenons automatiques quand un bord droit touche la face d'une autre tôle à pos ± épaisseur/2).

CHANGEMENT DEMANDÉ : ${d}

RÉPONDS UNIQUEMENT avec un bloc de code JSON : {"variantes":[ le projet modifié ]}

${JSON.stringify(save(p))}`;
const save=p=>({nom:p.nm,desc:p.desc,mat:p.mat,T:p.T,jeu:p.j,assemblage:p.asm,pieces:p.parts.map(q=>({nom:q.nm,plan:q.pl,pos:q.o,...(q.T!==p.T?{T:q.T}:{}),...(q.mat!==p.mat?{mat:q.mat}:{}),qte:q.q,...(q.lib?{libre:true}:{}),forme:q.sh.map(r=>r.map(v=>Math.round(v*100)/100)),trous:q.ho.map(H=>({p:H.map(r=>r.map(v=>Math.round(v*100)/100))}))}))});
// la réponse de Claude : le bloc JSON, même avec du texte autour
export function readReply(t){t=String(t||'');const m=t.match(/```(?:json)?\s*([\s\S]*?)```/i);let s=m?m[1]:t;const a=s.indexOf('{'),b=s.lastIndexOf('}');if(a<0||b<a)throw new Error('Je ne trouve pas de JSON dans la réponse.');s=s.slice(a,b+1);let o;try{o=JSON.parse(s)}catch(x){o=JSON.parse(s.replace(/,\s*([}\]])/g,'$1').replace(/\/\/[^\n]*/g,''))}const V=Array.isArray(o.variantes)?o.variantes:Array.isArray(o)?o:[o];return V.map(v=>norm(v))}

// ---------- exemple : barbecue en kit, tout emboîté
export const EXEMPLE={nom:'Barbecue en kit',desc:'Deux flancs avec pieds et poignées, deux côtés aérés, un bac à braises percé, une grille posée.',mat:'acier',T:2,jeu:.2,pieces:[
 {nom:'Flanc gauche',plan:'x',pos:20,forme:[[-30,0],[30,0],[60,80],[220,80],[250,0],[310,0],[310,330],[-30,330]],trous:[{o:[140,290,110,28]},{c:[40,200],d:30},{c:[240,200],d:30}]},
 {nom:'Flanc droit',plan:'x',pos:480,forme:[[-30,0],[30,0],[60,80],[220,80],[250,0],[310,0],[310,330],[-30,330]],trous:[{o:[140,290,110,28]},{c:[40,200],d:30},{c:[240,200],d:30}]},
 {nom:'Côté avant',plan:'y',pos:0,forme:{r:[21,110,479,300]},trous:[{o:[60,140,36,10],n:[10,1],pas:[42,0]}]},
 {nom:'Côté arrière',plan:'y',pos:280,forme:{r:[21,110,479,300]},trous:[{o:[60,140,36,10],n:[10,1],pas:[42,0]}]},
 {nom:'Bac à braises',plan:'z',pos:130,forme:{r:[21,1,479,279]},trous:[{c:[60,40],d:14,n:[10,6],pas:[42,40]}]},
 {nom:'Grille',plan:'z',pos:310,libre:true,forme:{r:[30,10,470,270],ra:8},trous:[{o:[250,40,400,10],n:[1,11],pas:[0,20]}]}]};

// ---------- écran
const CSS=`#pj{position:fixed;inset:0;z-index:45;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;overflow:hidden}#pj .t{flex:none;display:flex;gap:10px;align-items:center;padding:calc(env(safe-area-inset-top,0px) + 10px) 14px 10px}#pj .t h1{flex:1;margin:0;font-size:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pj .t button{flex:none;min-height:40px;padding:0 14px}#pj .sc{flex:1;overflow:auto;padding:0 16px calc(24px + env(safe-area-inset-bottom,0px))}#pj .sc>*{max-width:760px;margin-left:auto;margin-right:auto}#pj .cd{background:var(--card);border-radius:22px;padding:14px 16px;margin:12px auto}#pj .cd h2{font-size:17px;margin:0 0 6px}#pj p.m{color:var(--mut);margin:4px 0;font-size:14px}#pj .err{color:#dc2626}#pj textarea{width:100%;box-sizing:border-box;min-height:110px;border-radius:14px;border:1px solid var(--line);background:var(--bg);color:inherit;padding:10px 12px;font:inherit;font-size:16px}#pj .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#pj .row>button{flex:1;min-width:140px}#pj select,#pj input{font:inherit;font-size:16px}#pj label{display:block;margin-top:8px}#pj .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}#pj .vs{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}#pj .vs button{display:flex;flex-direction:column;align-items:stretch;text-align:left;padding:10px;border-radius:20px;background:var(--card);min-height:0;gap:4px}#pj .vs canvas{width:100%;height:170px;border-radius:14px;background:var(--bg)}#pj .vs b{font-size:16px}#pj .vs small{color:var(--mut);font-size:13px;line-height:1.3}#pj .v3{position:relative;flex:none;height:46vh;min-height:260px;margin:0 12px;border-radius:24px;overflow:hidden;background:var(--card)}#pj .v3 canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}#pj .tb{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px 0}#pj .tb button{flex:1;min-width:90px;min-height:42px;padding:0 10px;font-size:14px}#pj .tb .on{background:var(--ink);color:var(--bg)}#pj .pl{width:100%;display:flex;gap:10px;align-items:center;text-align:left;padding:10px 0;border:0;border-top:1px solid var(--line);border-radius:0;background:none;min-height:0;color:inherit;font:inherit}#pj .pl:first-of-type{border-top:0}#pj .pl span{flex:1;min-width:0}#pj .pl b{display:block}#pj .pl small{color:var(--mut);font-size:13px}#pj .pl.on b{color:var(--acc,#ff4d1a)}#pj .pl em{font-style:normal;font-size:13px;color:var(--mut)}#pj .lst button.pr{width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:56px;padding:8px 14px;margin-top:8px}#pj .lst small{color:var(--mut);display:block;font-size:13px}#pj .tot{font-size:18px;font-weight:700;margin:6px 0}`;
export function open(ctx){const root=document.createElement('div'),css=document.createElement('style');root.id='pj';root.setAttribute('role','dialog');root.setAttribute('aria-label','Projet en kit');css.textContent=CSS;document.head.append(css);document.body.append(root);
 const el=q=>root.querySelector(q),O={mat:ctx.mat||'acier',T:ctx.T||2,X:ctx.X||3000,Y:ctx.Y||1500};let raf=0,cur=null,curId=null,V=null,stopV=()=>{};
 const close=()=>{stopV();cancelAnimationFrame(raf);root.remove();css.remove()};
 const top=(t,back)=>`<div class="t"><button class="bk" aria-label="Retour">${back?'←':'✕'}</button><h1>${t}</h1></div>`;
 const wire=f=>el('.bk').onclick=f||close;
 function home(msg){stopV();const L=ctx.list();root.innerHTML=top('Projet en kit')+`<div class="sc"><div class="cd"><h2>Tu décris, Claude dessine, l'appli fait le reste</h2><p class="m">Un barbecue, une petite armoire, un support… Claude propose 3 modèles en tôle. Tu choisis, et l'appli calcule les tenons et les fentes, la 3D, les pièces à plat pour le laser et le prix.</p><div class="row"><button class="go" id="pjpa">Décrire mon projet</button></div><div class="row"><button id="pjpc">Coller une réponse de Claude</button><button id="pjpe">Voir un exemple</button></div>${msg?`<p class="m err">${esc(msg)}</p>`:''}</div>${L.length?`<div class="cd lst"><h2>Mes projets</h2>${L.map(x=>`<button class="pr" data-id="${esc(x.id)}"><span><b data-nt>${esc(x.p.nom)}</b><small>${(x.p.pieces||[]).length} pièces · ${new Date(x.d).toLocaleDateString('fr-CH')}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>`:''}</div>`;wire();
  el('#pjpa').onclick=()=>ask();el('#pjpc').onclick=()=>paste();el('#pjpe').onclick=()=>show(norm(EXEMPLE),null);root.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{const x=L.find(q=>q.id===b.dataset.id);try{show(norm(x.p),x.id)}catch(e){home('Ce projet ne s\'ouvre plus : '+e.message)}})}
 function ask(mod){stopV();root.innerHTML=top(mod?'Modifier avec Claude':'Décrire mon projet',1)+`<div class="sc"><div class="cd"><h2>1. ${mod?'Ce que tu veux changer':'Ce que tu veux'}</h2><textarea id="pjpd" placeholder="${mod?'Ex. : plus haut de 10 cm, une poignée de chaque côté, passe en 3 mm':'Ex. : barbecue démontable en kit, 60 × 30 cm, pieds, grille posée dessus, poignées, sans soudure'}"></textarea>${mod?'':`<div class="two"><label>Matière<select id="pjpm">${Object.entries(MAT).map(([k,v])=>`<option value="${k}"${k===O.mat?' selected':''}>${v}</option>`).join('')}</select></label><label>Épaisseur (mm)<input id="pjpt" inputmode="decimal" value="${f1(O.T)}"></label></div>`}<div class="row"><button class="go" id="pjpk">Copier la demande pour Claude</button></div><p class="m" id="pjpkm"></p></div>
<div class="cd"><h2>2. Colle-la chez Claude</h2><p class="m">Ouvre Claude (l'appli ou claude.ai), colle et envoie. Il répond avec un bloc de code.</p><div class="row"><button id="pjpo">Ouvrir Claude</button></div></div>
<div class="cd"><h2>3. Colle ici sa réponse</h2><textarea id="pjpr" placeholder="Colle toute la réponse de Claude"></textarea><div class="row"><button class="go" id="pjpv">Voir les modèles</button></div><p class="m err" id="pjprm"></p></div></div>`;wire(()=>mod?show(cur,curId):home());
  const mk=()=>{const d=el('#pjpd').value.trim();if(!d){el('#pjpkm').textContent='Écris d\'abord ce que tu veux.';return null}if(mod)return promptMod(cur,d);O.mat=el('#pjpm').value;const t=num(el('#pjpt').value);if(t>0)O.T=t;return prompt(d,O)};
  el('#pjpk').onclick=async()=>{const t=mk();if(!t)return;try{await navigator.clipboard.writeText(t);el('#pjpkm').textContent='Copié. Colle-le chez Claude.'}catch(x){el('#pjpkm').textContent='Copie impossible ici : sélectionne le texte ci-dessous.';el('#pjpd').value=t}};
  el('#pjpo').onclick=()=>window.open('https://claude.ai/new','_blank','noopener');el('#pjpv').onclick=()=>{try{const L=readReply(el('#pjpr').value);if(mod&&L.length===1)return show(L[0],curId);pick(L)}catch(x){el('#pjprm').textContent='Je n\'arrive pas à lire cette réponse : '+x.message+' Colle toute la réponse de Claude.'}}}
 function paste(){ask()}
 function stats(p){const P=build(p);return{P,n:P.reduce((t,q)=>t+q.q,0),kg:P.reduce((t,q)=>t+q.kg*q.q,0),px:ctx.price?ctx.price(P.map(q=>({mat:q.mat,T:q.T,kg:q.kg,lc:q.lc,pc:q.pc,n:q.q}))):null}}
 function pick(L){stopV();root.innerHTML=top('Choisis un modèle',1)+`<div class="sc"><div class="vs">${L.map((p,i)=>{let s;try{s=stats(p)}catch(x){s=null}return`<button data-i="${i}"><canvas></canvas><b data-nt>${esc(p.nm)}</b><small data-nt>${esc(p.desc)}</small><small>${s?`${s.n} pièces · ${f1(s.kg)} kg${s.px?' · env. '+ctx.money(s.px.t):''}`:''}</small>${p.W.length?`<small class="err">${p.W.length} pièce(s) à revoir</small>`:''}</button>`}).join('')}</div></div>`;wire(()=>ask());
  root.querySelectorAll('.vs button').forEach(b=>{const p=L[+b.dataset.i];try{const P=build(p);const c=b.querySelector('canvas');requestAnimationFrame(()=>draw(c,P,{y:-.7,p:.5,z:1},0,null))}catch(x){}b.onclick=()=>show(p,null)})}
 // ---------- le projet : 3D, pièces, laser
 function show(p,id){cur=p;curId=id;let P;try{P=build(p)}catch(x){home('Projet illisible : '+x.message);return}const st=stats(p),cam={y:-.75,p:.5,z:1};let ex=0,exT=0,sel=null,tab='pc';
  const warn=[...p.W,...P.flatMap(q=>q.warn.map(w=>q.nm+' : '+w))];
  root.innerHTML=top(`<span data-nt>${esc(p.nm)}</span>`,1)+`<div class="v3"><canvas aria-label="Projet en 3D, glisser pour tourner"></canvas></div><div class="tb"><button id="pjbx">Éclater</button><button id="pjbp" class="on">Pièces</button><button id="pjbl">Laser</button><button id="pjbm">Modifier avec Claude</button><button id="pjbs">${id?'Enregistré':'Enregistrer'}</button></div><div class="sc" id="pjpb"></div>`;wire(()=>home());
  const c=el('.v3 canvas'),paint=()=>draw(c,P,cam,ex,sel);
  const anim=()=>{const d=exT-ex;if(Math.abs(d)>.01){ex+=d*.18;paint();raf=requestAnimationFrame(anim)}else{ex=exT;paint()}};
  el('#pjbx').onclick=()=>{exT=exT?0:1;el('#pjbx').classList.toggle('on',!!exT);cancelAnimationFrame(raf);anim()};
  el('#pjbp').onclick=()=>{tab='pc';panel()};el('#pjbl').onclick=()=>{tab='lz';panel()};el('#pjbm').onclick=()=>ask(1);
  el('#pjbs').onclick=()=>{try{curId=ctx.save(curId,save(p));el('#pjbs').textContent='Enregistré'}catch(x){el('#pjbs').textContent='Pas enregistré'}};
  function panel(){el('#pjbp').classList.toggle('on',tab==='pc');el('#pjbl').classList.toggle('on',tab==='lz');const b=el('#pjpb');
   const head=`<div class="cd"><p class="tot">${st.n} pièces · ${f1(st.kg)} kg${st.px?' · '+ctx.money(st.px.t):''}</p><p class="m">${MAT[p.mat]} ${f1(p.T)} mm · jeu des fentes ${f1(p.j)} mm${p.asm==='aucun'?' · sans tenons':''}${st.px?` · laser ${Math.round(st.px.tl)} min`:''}</p>${warn.length?warn.slice(0,6).map(w=>`<p class="m err">${esc(w)}</p>`).join(''):''}${p.desc?`<p class="m" data-nt>${esc(p.desc)}</p>`:''}</div>`;
   if(tab==='pc'){b.innerHTML=head+`<div class="cd">${P.map((q,i)=>`<button class="pl${sel===i?' on':''}" data-i="${i}"><span><b data-nt>${esc(q.nm)}</b><small>${f1(q.w)} × ${f1(q.h)} · ${MAT[q.mat]} ${f1(q.T)} mm · ${f1(q.kg)} kg${q.holes.length?' · '+q.holes.length+' découpes':''}</small></span><em>× ${q.q}</em></button>`).join('')}</div>`;b.querySelectorAll('.pl').forEach(x=>x.onclick=()=>{const i=+x.dataset.i;sel=sel===i?null:i;panel();paint()});return}
   // laser : par matière et épaisseur, imbriqué sur les tôles
   const G={};P.forEach(q=>{(G[q.mat+'|'+q.T]=G[q.mat+'|'+q.T]||[]).push(q)});
   b.innerHTML=head+Object.entries(G).map(([k,L])=>{const[m,T]=k.split('|'),N=nestG(L,O.X,O.Y,8);return`<div class="cd"><h2>${MAT[m]} ${f1(+T)} mm</h2><p class="m">${L.reduce((t,q)=>t+q.q,0)} pièces sur ${N.S.length} tôle${N.S.length>1?'s':''} de ${O.X} × ${O.Y}${N.big.length?` · <span class="err">${N.big.length} trop grande(s)</span>`:''}</p><div class="row"><button class="go" data-g="${k}">DXF imbriqué</button></div>${L.map(q=>`<button class="pl" data-d="${q.id}"><span><b data-nt>${esc(q.nm)}</b><small>${f1(q.w)} × ${f1(q.h)} · découpe ${f1(q.lc/1000)} m · ${q.pc} amorçages</small></span><em>DXF</em></button>`).join('')}</div>`}).join('');
   b.querySelectorAll('[data-g]').forEach(x=>x.onclick=()=>{const L=G[x.dataset.g],N=nestG(L,O.X,O.Y,8),it=[];N.S.forEach((s,si)=>{const oy=si*(O.Y+200);it.push({ly:'TOLE',C:[[[0,oy],[O.X,oy],[O.X,oy+O.Y],[0,oy+O.Y]].map(p=>[p[0],p[1],0])]});s.rows.forEach(r=>r.it.forEach(q=>{let C=[q.A.out,...q.A.holes];let b2=q.A.bx;if(q.rot){C=rot90(C);const D=dense(C[0]);b2=box(D)}it.push({ly:lay(q.A.nm),C:mv(C,q.x,oy+q.y,b2)})}))});dl(lay(p.nm)+'_'+x.dataset.g.replace('|','_')+'mm.dxf',dxfOf(it))});
   b.querySelectorAll('[data-d]').forEach(x=>x.onclick=()=>{const q=P.find(z=>z.id===x.dataset.d);dl(lay(p.nm+'_'+q.nm)+'_x'+q.q+'.dxf',dxfOf([{ly:'CONTOUR',C:mv([q.out],0,0,q.bx)},{ly:'TROUS',C:mv(q.holes,0,0,q.bx)}]))})}
  const dl=(n,t)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'application/dxf'}));a.download=n;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
  panel();stopV();stopV=orbit(c,cam,paint);requestAnimationFrame(paint)}
 ctx.api&&ctx.api({home,show,pick,ask,get cur(){return cur},build,norm});home()}

// ---------- 3D au pinceau : chaque tôle dessinée à plat (avec ses trous), de la plus loin à la plus proche
function draw(c,P,cam,ex,sel){const r=c.getBoundingClientRect();if(!r.width)return;const dp=Math.min(2,devicePixelRatio||1);c.width=r.width*dp;c.height=r.height*dp;const g=c.getContext('2d');g.setTransform(dp,0,0,dp,0,0);g.clearRect(0,0,r.width,r.height);if(!P.length)return;
 const dk=matchMedia('(prefers-color-scheme: dark)').matches,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];P.forEach(q=>q.OD.forEach(p=>{const w=w3(q,p);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],w[k]);hi[k]=Math.max(hi[k],w[k])}}));const C=lo.map((v,k)=>(v+hi[k])/2),sz=Math.max(...hi.map((v,k)=>v-lo[k]))||1;
 const cy=Math.cos(cam.y),sy=Math.sin(cam.y),cp=Math.cos(cam.p),sp=Math.sin(cam.p),k0=Math.min(r.width,r.height)/sz*.62*(cam.z||1)/(1+ex*.45),pr=w=>{const x=w[0]-C[0],y=w[1]-C[1],z=w[2]-C[2],X=x*cy-y*sy,d=x*sy+y*cy,Y=z*cp+d*sp,D=d*cp-z*sp;return[r.width/2+X*k0,r.height/2-Y*k0,D]};
 const L=P.map((q,i)=>{const N=AX[q.pl],cw=w3(q,cen(q.OD)),off=ex*(Math.sign(cw[N]-C[N])||1)*(sz*.12+Math.abs(cw[N]-C[N])*.35),off2=ex?((cw[(N+1)%3]-C[(N+1)%3])*.15):0,sh=w=>{const v=w.slice();v[N]+=off;v[(N+1)%3]+=off2;return v},O=q.OD.map(p=>pr(sh(w3(q,p)))),H=q.HD2.map(D=>D.map(p=>pr(sh(w3(q,p))))),dep=O.reduce((t,p)=>t+p[2],0)/O.length,nv=[0,0,0];nv[N]=1;const vz=Math.abs(nv[0]*sy*cp+nv[1]*cy*cp+nv[2]*sp);return{i,O,H,dep,vz}}).sort((a,b)=>b.dep-a.dep);
 for(const s of L){g.beginPath();const ln=A=>{A.forEach((p,k)=>k?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath()};ln(s.O);s.H.forEach(ln);const l=Math.round((dk?62:150)+s.vz*(dk?70:80));g.fillStyle=sel===s.i?'#ff6a3d':`rgb(${l},${l+4},${l+10})`;g.fill('evenodd');g.lineWidth=1;g.strokeStyle=dk?'#0d0f12':'#3a3f47';g.stroke()}}
// tourner au doigt, zoomer à deux doigts ou à la molette
function orbit(c,cam,paint){const pt=new Map;let d0=0,z0=1;const dn=e=>{c.setPointerCapture(e.pointerId);pt.set(e.pointerId,[e.clientX,e.clientY]);if(pt.size===2){const[a,b]=[...pt.values()];d0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=cam.z}},mvF=e=>{if(!pt.has(e.pointerId))return;const o=pt.get(e.pointerId);pt.set(e.pointerId,[e.clientX,e.clientY]);if(pt.size===2){const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d0>0)cam.z=Math.max(.4,Math.min(6,z0*d/d0))}else{cam.y-=(e.clientX-o[0])*.01;cam.p=Math.max(-1.45,Math.min(1.45,cam.p+(e.clientY-o[1])*.01))}paint()},up=e=>{pt.delete(e.pointerId);if(pt.size<2)d0=0},wh=e=>{e.preventDefault();cam.z=Math.max(.4,Math.min(6,cam.z*Math.exp(-e.deltaY*.0015)));paint()},rs=()=>paint();
 c.addEventListener('pointerdown',dn);c.addEventListener('pointermove',mvF);c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);c.addEventListener('wheel',wh,{passive:false});addEventListener('resize',rs);return()=>removeEventListener('resize',rs)}
export{dxfOf,nestG,dense,area};
