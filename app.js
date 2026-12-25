{
const M=[ // matières, dans l'ordre d'affichage
 {id:'hadith',nom:'Hadith'},{id:'droit',nom:'Droit'},{id:'fondements',nom:'Fondements du droit'},{id:'sira',nom:'Sira'},
 {id:'exegese',nom:'Exégèse'},{id:'spiritualite',nom:'Spiritualité'},{id:'croyance',nom:'Croyance'},{id:'histoire',nom:'Histoire'}];
const H=[ // jour (1 = lundi), heure, matière
 [1,'19:00','hadith'],[1,'21:00','sira'],[2,'19:00','fondements'],[2,'21:00','droit'],[3,'19:00','hadith'],[3,'21:00','droit'],
 [6,'11:00','exegese'],[6,'18:00','spiritualite'],[7,'11:00','croyance'],[7,'14:30','histoire']];
const J=['','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const DEBUT='2026-09-07';
const DEFAUT={fin:'2027-06-30',coupures:[
 {nom:'Coupure d\'automne',du:'2026-10-26',au:'2026-11-01'},
 {nom:'Coupure de décembre',du:'2026-12-21',au:'2027-01-03'},
 {nom:'Ramadan (à confirmer)',du:'2027-02-08',au:'2027-03-09'}]};
const DEPLACES={ // cours déplacés pour tout le monde : date et heure prévues, puis nouvelle date
 '2026-09-28-1900':{d:'2026-10-23'},'2026-10-03-1800':{d:'2026-12-03'},'2026-12-19-1100':{d:'2027-01-03',h:'11:00'}};
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const jour=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const fd=(s,o={weekday:'long',day:'numeric',month:'long'})=>jour(s).toLocaleDateString('fr-FR',o).replace(/(^| )1 (?=\D)/,'$11er ');
const hr=h=>h.replace(':00','\u00a0h').replace(':','\u00a0h\u00a0');
const pl=(n,a,b)=>n+' '+(n>1?b:a);
let cal=DEFAUT,suivi={},fiches=[],quiz=[],res={},reps={},themes={},devoirs=[],apres='',perso={},datesC=DEPLACES,datesP={},edite='',ouverts={},S=[],pret=false,filtre='tous',ouvre='',onglet='cours',jeu=null,brouillon=null;
let rev={q:{},f:{}},choix={m:[],type:'serie',n:10,suite:false},cherche='';

const contenu=()=>fiches.length+quiz.length>0; // fichiers du dossier contenu
const avec=l=>M.filter(m=>l.some(x=>x.matiere===m.id));
const deplace=id=>id in datesP?datesP[id]:datesC[id]; // datesC : communes à tous (dossier contenu), datesP : celles de la personne
function seances(){
 const out=[],n={};let sem=0;
 for(let l=jour(DEBUT);iso(l)<=cal.fin;l=plus(l,7)){
  let vu=false;
  for(const[j,h,m]of H){const d=iso(plus(l,j-1));
   if(d>cal.fin||cal.coupures.some(c=>c.du<=d&&d<=c.au))continue;
   if(!vu){vu=true;sem++}
   n[m]=(n[m]||0)+1;const id=d+'-'+h.replace(':',''),k=deplace(id);out.push({id,d:k?.d||d,h:k?.h||h,d0:d,h0:h,bouge:!!k,m,sem,num:n[m]})}
 }
 return out.sort((a,b)=>a.d+a.h<b.d+b.h?-1:1)}
const passe=s=>{const[a,b]=s.h.split(':');const d=jour(s.d);d.setHours(+a,+b);return d<=new Date()};
const etat=s=>suivi[s.m]?.[s.id]||{};
const avant=s=>!!perso.depuis&&s.d<perso.depuis; // hors suivi : ni compté, ni en retard
const compte=s=>passe(s)&&!avant(s);
const vide=s=>compte(s)&&!etat(s).v;
const manque=s=>etat(s).v==='m'&&!avant(s);
const cls=s=>'t '+(etat(s).v||'')+(etat(s).i?' i':'')+(avant(s)?' av':'');
const dit=s=>({p:'participé',r:'rattrapé',m:'à rattraper',x:'annulé'}[etat(s).v]||(avant(s)?'avant le début du suivi':passe(s)?'à renseigner':'à venir'))+(etat(s).i?', intégré':'');
const bilan=l=>{const f=l.filter(s=>compte(s)&&etat(s).v!=='x');return{f:f.length,p:f.filter(s=>etat(s).v==='p').length,r:f.filter(s=>etat(s).v==='r').length,m:f.filter(manque).length,v:f.filter(vide).length,i:f.filter(s=>etat(s).i).length}};

/* Enregistrement : tout reste dans le navigateur de la personne (localStorage), rien n'est envoyé. */
const CLE='srm1:',objet=x=>x&&typeof x==='object'&&!Array.isArray(x);
const fusion=(a,b)=>{const o={...a};for(const k in b)o[k]=objet(b[k])&&objet(o[k])?fusion(o[k],b[k]):b[k];return o};
const lire=c=>{try{const o=JSON.parse(localStorage.getItem(CLE+c));return objet(o)?o:null}catch{return null}};
async function sauver(chemin,patch){localStorage.setItem(CLE+chemin,JSON.stringify(fusion(lire(chemin)||{},patch)))}
const ECHEC='Non enregistré. Libère de la place dans ton navigateur puis recommence.';
const locales=()=>{const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^srm1:(suivi|perso|reglages|resultats|reponses)\/[\w-]+$/.test(k)){const v=lire(k.slice(5));if(v)o[k.slice(5)]=v}}}catch{}return o};
function relire(){ // état de la page d'après le navigateur
 const o=locales();suivi={};res={};reps={};perso=o['perso/moi']||{};datesP=o['reglages/dates']?.d||{};rev={q:{...o['perso/revision']?.q},f:{...o['perso/revision']?.f}};
 for(const k in o){const[n,id]=k.split('/');if(n==='suivi')suivi[id]=o[k].s||{};if(n==='resultats')res[id]={...o[k],id};if(n==='reponses')reps[id]=o[k]}
 const c=o['reglages/calendrier'];if(c?.fin&&Array.isArray(c.coupures)){cal=c}}
const flux=async(b,T)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());
async function coder(o){let b=new TextEncoder().encode(JSON.stringify(o)),t='SRM1-0-';
 try{b=await flux(b,CompressionStream);t='SRM1-1-'}catch{}
 let s='';for(const x of b)s+=String.fromCharCode(x);return t+btoa(s)}
async function decoder(t){const m=/SRM1-([01])-([A-Za-z0-9+/=]+)/.exec(t.replace(/\s/g,''));if(!m)throw 0;
 let b=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));if(m[1]==='1')b=await flux(b,DecompressionStream);
 const o=JSON.parse(new TextDecoder().decode(b)),bon={};
 for(const k in o)if(/^(suivi|perso|reglages|resultats|reponses)\/[\w-]+$/.test(k)&&objet(o[k]))bon[k]=o[k];
 if(!Object.keys(bon).length)throw 0;return bon}
const transfert=()=>pret?`<details id="transfert" ${ouverts.transfert?'open':''}><summary>Retrouver ma progression sur un autre appareil</summary><div class="dep"><span>Sur cet appareil, copie ton code et envoie-le-toi. Il contient tes cases, tes notes, tes scores et tes réponses : garde-le pour toi.</span><button class="btn full" data-copier>Copier mon code</button></div><div class="dep"><label for="code">Sur l'autre appareil, ouvre cette page et colle le code ici. En cas de différence, le code l'emporte.</label><textarea id="code" rows="3" style="min-height:80px;margin:0" autocomplete="off" spellcheck="false"></textarea><button class="btn full" data-coller>Reprendre ma progression</button></div></details>`:'';
let fil=Promise.resolve();
function regler(chemin,patch,defaire){ // réglages : une écriture après l'autre
 return fil=fil.then(()=>sauver(chemin,patch)).then(()=>true,()=>{defaire();peindre();toast(ECHEC);return false})}
const file={};
function vider(m){const p=file[m];delete file[m];
 sauver('suivi/'+m,{s:p}).catch(()=>{toast(ECHEC);suivi[m]=lire('suivi/'+m)?.s||{};peindre()})}
function ecrire(m,patch){ // patch : {idSeance:{v,i,t}}
 if(!pret)return;
 suivi[m]??={};file[m]??={};
 for(const[k,v]of Object.entries(patch)){suivi[m][k]={...suivi[m][k],...v};file[m][k]={...file[m][k],...v}}
 vider(m)}
let tt;
function toast(txt,annuler){clearTimeout(tt);const t=$('toast');t.textContent=txt;t.hidden=false;
 if(annuler){const b=document.createElement('button');b.textContent='Annuler';b.onclick=()=>{annuler();t.hidden=true};t.append(b)}
 tt=setTimeout(()=>t.hidden=true,annuler?9000:5000)}

const route=()=>{const h=location.hash.slice(1);return h==='calendrier'||h==='suivi'||M.some(m=>m.id===h)?h:contenu()?'reviser':'suivi'};
function tete(t,s,f){$('titre').textContent=t;$('sous').textContent=s;$('figs').innerHTML=f.map(([n,l])=>`<div><b>${n}</b>${l}</div>`).join('');
 document.querySelectorAll('#nav a').forEach(a=>a.hash.slice(1)===route()?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))}

function peindre(){
 S=seances();const r=route(),a=document.activeElement,id=a?.id,sel=id==='chercher'?[a.selectionStart,a.selectionEnd]:null;
 document.body.classList.toggle('enjeu',!!jeu);$('hero').hidden=r!=='reviser';$('invoc').hidden=r!==(contenu()?'reviser':'suivi')||!!jeu;$('l-rev').hidden=!contenu();$('top').hidden=r==='reviser';
 if(jeu)$('vue').innerHTML=seanceVue();else if(r==='reviser')reviser();else if(r==='suivi')accueil();else if(r==='calendrier')calendrier();else matiere(M.find(m=>m.id===r));
 if(id&&a!==$(id)&&$(id)){$(id).focus({preventScroll:true});if(sel)$(id).setSelectionRange(...sel)}}

const reste=e=>{const n=Math.round((jour(e)-jour(iso(new Date())))/864e5);return n>1?`dans ${n} jours`:n===1?'demain':n===0?"aujourd'hui":'date dépassée'};
const rendu=x=>!!perso.faits?.[x.id];
const devoirVue=(l,seul)=>l.map(x=>rendu(x)?`<p class="note">${esc(x.titre)} : rendu. <button class="btn" data-rendu="${esc(x.id)}">Annuler</button></p>`
 :`<section class="dv"><b>${seul?'':esc(M.find(m=>m.id===x.matiere)?.nom)+' : à'}${seul?'À':''} rendre au plus tard le ${fd(x.echeance)}, ${reste(x.echeance)}</b><h2>${esc(x.titre)}</h2><p>${esc(x.texte)}</p><p class="src">Référence : ${esc(x.ref)}</p><div class="act">${x.quiz&&quiz.some(q=>q.id===x.quiz)?`<button class="btn full" data-ouvrir="${esc(x.quiz)}" data-mat="${esc(x.matiere)}">Ouvrir les questions de révision</button>`:''}<button class="btn" data-rendu="${esc(x.id)}" ${pret?'':'disabled'}>Marquer comme rendu</button></div></section>`).join('');
const parDate=l=>[...l].sort((a,b)=>a.echeance<b.echeance?-1:1);
const depart=()=>`<div class="dep"><label for="depuis"><b>Suivre mes cours à partir du</b></label><input id="depuis" type="date" value="${esc(perso.depuis||DEBUT)}" ${pret?'':'disabled'}><button class="btn full" data-appliquer ${pret?'':'disabled'}>Appliquer</button>${perso.depuis?`<button class="btn" data-depuis="" ${pret?'':'disabled'}>Reprendre depuis le début</button>`:`<button class="btn" data-depuis="${iso(new Date())}" ${pret?'':'disabled'}>Aujourd'hui</button>`}<span class="muted">${perso.depuis?'Les cours d\'avant ne comptent pas. Leurs cases et leurs notes sont conservées.':'Facultatif : les cours d\'avant ne compteront plus.'}</span></div>`;
function accueil(){
 const b=bilan(S),proch=S.find(s=>!passe(s)&&etat(s).v!=='x'),nom=id=>M.find(m=>m.id===id).nom;
 tete('Suivi des cours',proch?`Prochain cours : ${nom(proch.m)}, ${fd(proch.d)} à ${hr(proch.h)}.`:'Plus de cours au calendrier.',
  [[b.f,'cours passés'],[b.m,'à rattraper'],[b.i,'intégrés']]);
 const sems=[...new Set(S.filter(passe).map(s=>s.sem))],fin=Math.max(14,sems.length),deb=fin-14;
 const rows=M.map(m=>{const l=S.filter(s=>s.m===m.id),q=bilan(l);let h='';
  for(let k=deb+1;k<=fin;k++){if(k===deb+8)h+='<span></span>';
   h+='<span class="wk">'+l.filter(s=>s.sem===k).map(s=>`<i class="${cls(s)}" title="${fd(s.d)} : ${dit(s)}"></i>`).join('')+'</span>'}
  return`<a class="row" href="#${m.id}"><span><strong>${m.nom}</strong><small>${q.p+q.r} sur ${q.f} suivis, ${pl(q.i,'intégré','intégrés')}</small></span><span class="tiles" aria-hidden="true">${h}</span><span class="n ${q.m?'miss':''}">${q.m?q.m+' à rattraper':q.v?q.v+' à renseigner':q.f?'À jour':'Rien à noter'}</span></a>`}).join('');
 const arat=S.filter(s=>passe(s)&&manque(s));
 const aint=S.filter(s=>!avant(s)&&['p','r'].includes(etat(s).v)&&!etat(s).i);
 const li=l=>l.slice(0,8).map(s=>`<li><span><a href="#${s.m}">${nom(s.m)}, cours ${s.num}</a><br><span class="muted">${fd(s.d)}${etat(s).t?', '+esc(etat(s).t):''}</span></span></li>`).join('');
 const av=S.filter(s=>!passe(s)&&!avant(s)&&etat(s).v!=='x').slice(0,6);
 $('vue').innerHTML=devoirVue(parDate(devoirs.filter(x=>!rendu(x))))+depart()+transfert()+`<div class="key"><span><i class="t p"></i>Participé</span><span><i class="t r"></i>Rattrapé</span><span><i class="t p i"></i>Intégré</span><span><i class="t m"></i>À rattraper</span><span><i class="t"></i>À renseigner</span></div>
 <div class="board">${rows}</div><p class="muted" style="margin-top:8px">Une colonne par semaine de cours, de la semaine ${deb+1} à la semaine ${fin}. Ouvre une matière pour cocher ses cours.</p>
 <div class="two"><section><h2>À rattraper</h2>${arat.length?`<ul class="list">${li(arat)}</ul>`:'<p class="muted" style="margin-top:8px">Les cours marqués « Manqué » s\'afficheront ici.</p>'}<h2 style="margin-top:32px">À intégrer</h2>${aint.length?`<p class="muted">${pl(aint.length,'cours suivi mais pas encore intégré','cours suivis mais pas encore intégrés')}, du plus ancien au plus récent.</p><ul class="list">${li(aint)}</ul>`:'<p class="muted" style="margin-top:8px">Les cours suivis mais pas encore intégrés s\'afficheront ici.</p>'}</section>
 <section><h2>Prochains cours</h2><ul class="list">${av.map(s=>`<li><span>${nom(s.m)}</span><span class="muted">${fd(s.d,{weekday:'short',day:'numeric',month:'short'})}, ${hr(s.h)}</span></li>`).join('')}</ul></section></div>`}

const MK=[['p','Participé'],['m','Manqué'],['r','Rattrapé'],['i','Intégré'],['x','Annulé']];
const thm=s=>{const t=themes[s.m]?.s?.[s.id];return t?`<button class="th" data-fiche="${esc(t.fiche)}">${esc(t.theme)}</button>`:''};
const quand=s=>`<span class="muted">${fd(s.d)}, ${hr(s.h)}${s.bouge?`<br>Déplacé, prévu le ${fd(s.d0)}, ${hr(s.h0)}`:''}</span><button class="ln" data-dater ${pret?'':'disabled'} aria-label="Changer la date du cours ${s.num}">Changer la date</button>`;
const edition=s=>edite===s.id?`<div class="ed"><label>Nouvelle date<input id="e-d" type="date" value="${s.d}"></label><label>Heure<input id="e-h" type="time" value="${s.h}"></label><button class="btn full" data-garder>Enregistrer</button><button class="btn" data-laisser>Annuler</button>${s.bouge?`<button class="btn" data-prevu>Remettre la date prévue</button>`:''}</div>`:'';
const venir=s=>`<div class="s ap" data-id="${s.id}"><div><b>Cours ${s.num}</b>${quand(s)}</div><button class="mk" data-v="x" aria-pressed="${etat(s).v==='x'}" ${pret?'':'disabled'}>Annulé</button>${edition(s)}</div>`;
const ligne=s=>`<div class="s" data-id="${s.id}"><i class="${cls(s)}"></i><div><b>Cours ${s.num}</b>${quand(s)}${thm(s)}</div>
<input id="t-${s.id}" maxlength="300" aria-label="Thème du cours ${s.num}" placeholder="Thème ou note" value="${esc(etat(s).t)}" ${pret?'':'disabled'}>
<div class="mks">${MK.map(([v,n])=>`<button class="mk" data-v="${v}" aria-pressed="${v==='i'?!!etat(s).i:etat(s).v===v}" ${pret?'':'disabled'}>${n}</button>`).join('')}</div>${edition(s)}</div>`;
function matiere(m){
 const l=S.filter(s=>s.m===m.id),q=bilan(l),h=H.filter(x=>x[2]===m.id).map(x=>J[x[0]].toLowerCase()+' à '+hr(x[1])).join(' et ');
 tete(m.nom,'Le '+h+'.',[[q.p+q.r+' / '+q.f,'suivis'],[q.m,'à rattraper'],[q.i,'intégrés']]);
 const tabs=`<div class="tabs" ${fiches.concat(quiz).some(x=>x.matiere===m.id)?'':'hidden'}>${[['cours','Cours'],['fiches','Fiches'],['quiz','Quiz']].filter(([k])=>k==='cours'||(k==='fiches'?fiches:quiz).some(x=>x.matiere===m.id)).map(([k,n])=>`<button class="btn" data-tab="${k}" aria-pressed="${onglet===k}">${n}</button>`).join('')}</div>`;
 if((onglet==='fiches'?fiches:onglet==='quiz'?quiz:[{matiere:m.id}]).every(x=>x.matiere!==m.id))onglet='cours';
 let c='';
 if(onglet==='cours'){
  const vieux=l.filter(s=>passe(s)&&avant(s)).reverse(),f=l.filter(compte).reverse().filter(s=>filtre==='manque'?manque(s):filtre==='vide'?vide(s):filtre==='integrer'?['p','r'].includes(etat(s).v)&&!etat(s).i:true),av=l.filter(s=>!passe(s));
  c=devoirVue(parDate(devoirs.filter(x=>x.matiere===m.id)),1)+`<div class="tabs"><select id="filtre" aria-label="Filtrer les cours" style="width:auto">${[['tous','Tous les cours passés'],['manque','À rattraper'],['vide','À renseigner'],['integrer','À intégrer']].map(([k,n])=>`<option value="${k}" ${filtre===k?'selected':''}>${n}</option>`).join('')}</select>
  ${q.v?`<button class="btn push" data-tout ${pret?'':'disabled'}>Marquer les ${q.v} non cochés « Participé »</button>`:''}</div>
  ${f.map(ligne).join('')||'<p class="note">'+(filtre==='tous'&&perso.depuis?'Aucun cours passé depuis le '+fd(perso.depuis)+'.':'Aucun cours dans cette liste.')+'</p>'}
  ${filtre==='tous'&&av.length?`<details id="avenir" ${ouverts.avenir?'open':''}><summary>Prochains cours</summary>${av.map(venir).join('')}</details>`:''}
  ${filtre==='tous'&&vieux.length?`<details id="vieux" ${ouverts.vieux?'open':''}><summary>${pl(vieux.length,'cours','cours')} avant le ${fd(perso.depuis)}, hors suivi</summary>${vieux.map(ligne).join('')}</details>`:''}`}
 else if(onglet==='fiches'){
  const f=fiches.filter(x=>x.matiere===m.id);
  const tableau=z=>z.lignes?`<table class="tab"><thead><tr>${z.colonnes.map(k=>`<th scope="col">${esc(k)}</th>`).join('')}</tr></thead><tbody>${z.lignes.map(r=>`<tr>${r.c.map((v,n)=>n?`<td data-c="${esc(z.colonnes[n])}">${esc(v)}</td>`:`<th scope="row">${esc(v)}</th>`).join('')}</tr>`).join('')}</tbody></table>`:'';
  const carte=x=>`<details class="fiche" id="f-${esc(x.id)}" ${ouvre===x.id?'open':''}><summary><span>${esc(x.titre)}${x.date?`<br><span class="muted" style="font-weight:400">${esc(x.date)}</span>`:''}</span>${pastille(x)}</summary>${cartesDe(x).length?`<button class="btn" data-cartes="${esc(x.id)}">Réviser cette fiche en cartes</button>`:''}${(x.sections||[]).map(z=>`<h3>${esc(z.titre)}</h3>${z.texte?`<p>${esc(z.texte)}</p>`:''}${tableau(z)}${z.ref?`<p class="src">Référence : ${esc(z.ref)}</p>`:''}`).join('')}<p style="height:14px"></p></details>`,ia=f.filter(x=>x.origine==='ia'),tb=f.filter(x=>x.origine==='tableau');
  c=f.length?chercheur(m.id)+(tb.length?`<h2 style="margin-bottom:10px">Tableaux récap</h2>${tb.map(carte).join('')}<h2 style="margin:36px 0 10px">Fiches du cours</h2>`:'')+f.filter(x=>!x.origine).map(carte).join('')+(ia.length?`<h2 style="margin:36px 0 6px">Résumés IA des séances</h2><p class="muted" style="margin-bottom:14px">Ils complètent les fiches ci-dessus. En cas d'écart, les documents du cours sont la référence.</p>${ia.map(carte).join('')}`:'')
  :''}
 else c=quizVue(m);
 $('vue').innerHTML=tabs+c}
/* Révision. Chaque question garde son dernier résultat et la date où elle revient : {k: 1 si sue, b: palier, d: date}.
   Les fiches vues en cartes suivent la même règle. Tout est dans perso/revision, à part du suivi des cours. */
const PALIER=[0,1,3,7,16,35];
const cle=(id,t)=>{let a=5381,b=52711;for(const c of id+'|'+t){const n=c.codePointAt(0);a=a*33^n;b=b*31^n}return'q'+(a>>>0).toString(36)+(b>>>0).toString(36)};
let vuQuiz=null,toutesQ=[],parId={};
function questions(){ // toutes les questions, à plat, recalculées quand les quiz changent
 if(vuQuiz!==quiz){vuQuiz=quiz;toutesQ=quiz.flatMap(q=>(q.questions||[]).map((x,k)=>({id:q.id,k,x,q,m:q.matiere,c:cle(q.id,x.question)})));parId=Object.fromEntries(toutesQ.map(i=>[i.id+'/'+i.k,i]))}
 return toutesQ}
const aVenir=t=>/^(quiz \d+ \()?suite/i.test(t||''); // partie du programme pas encore vue en cours
const du=r=>!!r&&r.d<=iso(new Date());
const compteQ=l=>({t:l.length,s:l.filter(i=>rev.q[i.c]?.k===1).length,r:l.filter(i=>rev.q[i.c]?.k===0).length});
const enCours=m=>questions().filter(i=>i.m===m&&(!aVenir(i.q.titre)||rev.q[i.c]));
const melange=l=>{const a=[...l];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

let revFile=null,revOccupe=false;
async function noter(genre,c,ok){
 const r=rev[genre][c],auj=iso(new Date());
 if(ok&&r?.k===1&&r.d>auj)return; // déjà sue et pas encore à revoir : la date ne bouge pas
 const b=ok?Math.min((r?.b||0)+1,PALIER.length-1):0,v={k:ok?1:0,b,d:iso(plus(jour(auj),PALIER[b]))};
 rev[genre][c]=v;if(!pret)return;
 revFile=fusion(revFile||{},{[genre]:{[c]:v}});
 if(revOccupe)return;revOccupe=true;
 while(revFile){const p=revFile;revFile=null;try{await sauver('perso/revision',p)}catch{toast('Ce résultat n\'a pas été enregistré.')}}
 revOccupe=false}

/* Cartes : une par partie de fiche, une par ligne de tableau. Les parties « à vérifier » restent dans la fiche seulement. */
const cartesDe=f=>(f.sections||[]).flatMap((z,s)=>/vérifier/i.test(z.titre)?[]:[...(z.texte?[{f:f.id,s}]:[]),...(z.lignes||[]).map((_,g)=>({f:f.id,s,g}))]);
const pastille=f=>{const r=rev.f[f.id];return r?`<span class="pill ${du(r)||!r.k?'non':''}">${du(r)?'À revoir':r.k?'Sue':'À revoir'}</span>`:''};
const bilanQ=x=>{const n=compteQ(questions().filter(i=>i.id===x.id));return pl(n.t,'question','questions')+(n.s?', '+pl(n.s,'sue','sues'):'')+(n.r?', '+n.r+' à revoir':'')};

const TYPES={serie:'Questions',test:'Test blanc',cartes:'Cartes mémoire'};
const EXPLIQUE={serie:'La réponse et sa référence s\'affichent après chaque question.',test:'Aucune réponse avant la fin, puis la correction complète.',cartes:'Lis le titre, récite ce que dit le cours, puis retourne la carte.'};
function basculer(m){if(m&&!avec(quiz.concat(fiches)).some(x=>x.id===m))return;choix.m=!m?[]:choix.m.includes(m)?choix.m.filter(x=>x!==m):[...choix.m,m];if(choix.m.length===avec(quiz.concat(fiches)).length)choix.m=[];peindre()}
function etoile(){
 const a=(r,d)=>{const t=(d-90)*Math.PI/180;return[(r*Math.cos(t)).toFixed(1),(r*Math.sin(t)).toFixed(1)]};
 return`<svg class="etoile" viewBox="-240 -196 480 392" aria-hidden="true">${M.map((m,i)=>{
  const g=i*45,n=compteQ(enCours(m.id)),p=[a(0,0),a(84,g-22.5),a(138,g),a(84,g+22.5)].map(x=>x.join()).join(' '),[x,y]=a(150,g),anc=i%4===0?'middle':i<4?'start':'end',h=+y+(i===0?-22:i===4?18:0);
  return`<g data-m="${m.id}" class="${choix.m.length&&!choix.m.includes(m.id)?'off':''}"><clipPath id="k-${m.id}"><polygon points="${p}"/></clipPath><polygon class="vd" points="${p}" stroke="var(--band)" stroke-width="5"/>${n.s?`<g clip-path="url(#k-${m.id})"><circle class="pl" r="${Math.max(22,138*n.s/n.t).toFixed(1)}"/></g><polygon points="${p}" fill="none" stroke="var(--band)" stroke-width="5"/>`:''}<text x="${x}" y="${h}" text-anchor="${anc}">${m.nom.split(' ')[0]}</text><text class="c" x="${x}" y="${h+19}" text-anchor="${anc}">${n.t?n.s+' / '+n.t:''}</text></g>`}).join('')}</svg>`}
function reviser(){
 document.querySelectorAll('#nav a').forEach(a=>a.hash==='#reviser'?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 const Q=questions(),dq=Q.filter(i=>du(rev.q[i.c])),df=fiches.filter(f=>du(rev.f[f.id])),chip=(k,v,n,on)=>`<button class="chip" id="p-${k}-${v||'toutes'}" data-${k}="${v}" aria-pressed="${on}">${n}</button>`;
 $('hero').innerHTML=`<div class="hero"><div><h1>On révise quoi ?</h1><p style="margin-top:10px">Cette page ne se substitue pas au cours. Elle sert à réviser et à suivre sa progression.</p>
 <span class="lab" id="l1">Matières</span><div class="chips" role="group" aria-labelledby="l1">${chip('chip','','Toutes',!choix.m.length)}${avec(quiz.concat(fiches)).map(m=>chip('chip',m.id,m.nom,choix.m.includes(m.id))).join('')}</div>
 <span class="lab" id="l2">Exercice</span><div class="chips" role="group" aria-labelledby="l2">${Object.entries(TYPES).map(([k,n])=>chip('type',k,n,choix.type===k)).join('')}</div><p style="margin-top:8px">${EXPLIQUE[choix.type]}</p>
 <span class="lab" id="l3">${choix.type==='cartes'?'Nombre de cartes, environ':'Nombre de questions'}</span><div class="chips" role="group" aria-labelledby="l3">${[10,20,40].map(n=>chip('nb',n,n,choix.n===n)).join('')}</div>
 <label class="ck"><input type="checkbox" id="c-suite" ${choix.suite?'checked':''}>Ajouter la suite du programme, pas encore vue en cours</label>
 <div class="gos"><button class="go" id="p-go" data-partir="choix" ${contenu()?'':'disabled'}>Commencer</button>${dq.length?`<button class="chip" data-partir="dues">${dq.length>1?`Revoir ${Math.min(20,dq.length)} questions${dq.length>20?' sur '+dq.length:''}`:'Revoir 1 question'}</button>`:''}${df.length?`<button class="chip" data-partir="fdues">Revoir ${pl(Math.min(3,df.length),'fiche','fiches')}${df.length>3?' sur '+df.length:''}</button>`:''}</div>
</div>${etoile()}</div>`;
 const aint=S.filter(s=>!avant(s)&&passe(s)&&['p','r'].includes(etat(s).v)&&!etat(s).i&&themes[s.m]?.s?.[s.id]);
 $('vue').innerHTML=devoirVue(parDate(devoirs.filter(x=>!rendu(x))))+`<section class="bloc"><h2>Chercher dans les fiches</h2>${chercheur('')}</section>
 <section class="bloc"><h2>Où tu en es</h2><p class="muted">Une branche de l'étoile se remplit quand tu réponds juste. Une question ratée revient le jour même. Une question réussie revient après 1, 3, 7, 16 puis 35 jours.</p><div style="margin-top:16px">${avec(quiz.concat(fiches)).map(m=>{const n=compteQ(enCours(m.id)),v=n.t-n.s-n.r;
  return`<div class="mt"><strong>${m.nom}</strong><div><div class="bar" aria-hidden="true">${n.s?`<i class="s1" style="flex:${n.s}"></i>`:''}${n.r?`<i class="s0" style="flex:${n.r}"></i>`:''}${v?`<i style="flex:${v}"></i>`:''}</div><span class="muted">${n.s||n.r?`${pl(n.s,'sue','sues')}, ${n.r} à revoir, ${v} pas encore ${v>1?'vues':'vue'}`:pl(n.t,'question','questions')+' à découvrir'}</span></div><div class="mini">${fiches.some(x=>x.matiere===m.id)?`<button class="btn" data-vers="fiches" data-mat="${m.id}" aria-label="Fiches, ${m.nom}">Fiches</button>`:''}${n.t?`<button class="btn" data-vers="quiz" data-mat="${m.id}" aria-label="Quiz, ${m.nom}">Quiz</button>`:''}</div></div>`}).join('')}</div></section>
 ${aint.length?`<section class="bloc"><h2>Cours suivis, à intégrer</h2><p class="muted">Relis le résumé de la séance, puis marque le cours comme intégré.</p><ul class="list">${aint.slice(0,5).map(s=>{const t=themes[s.m].s[s.id];return`<li><span><button class="th" style="font-size:16px" data-lire="${esc(t.fiche)}" data-mat="${s.m}">${esc(t.theme)}</button><span class="muted">${M.find(m=>m.id===s.m).nom}, ${fd(s.d)}</span></span><button class="btn" data-integre="${s.id}" data-mat="${s.m}" ${pret?'':'disabled'}>Intégré</button></li>`}).join('')}</ul>${aint.length>5?`<p class="muted">${pl(aint.length-5,'autre cours','autres cours')} dans le suivi.</p>`:''}</section>`:''}`}

/* Recherche, sans tenir compte des accents ni des apostrophes */
const simple=c=>c.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f'’‘ʿʾ`]/g,'').toLowerCase();
let vuFiches=null,index=[];
const chercheur=m=>`<input type="search" class="cherche" id="chercher" data-m="${m}" placeholder="Un mot, un nom, une notion" aria-label="Chercher dans les fiches" autocomplete="off" value="${esc(cherche)}"><div id="trouve" role="status" style="margin:10px 0 18px">${trouve(m)}</div>`;
function extrait(t,mot){ // passage autour du mot trouvé, dans le texte d'origine
 let n='';const pos=[];[...t].forEach((c,i)=>{for(const x of simple(c)){n+=x;pos.push(i)}});
 const T=[...t],k=n.indexOf(mot);if(k<0)return esc(T.slice(0,140).join('')+(T.length>140?'…':''));
 const a=pos[k],b=pos[k+mot.length-1]+1,d=Math.max(0,a-60),f=Math.min(T.length,b+90);
 return(d?'…':'')+esc(T.slice(d,a).join(''))+'<mark>'+esc(T.slice(a,b).join(''))+'</mark>'+esc(T.slice(b,f).join(''))+(f<T.length?'…':'')}
function trouve(m){
 const mots=simple(cherche.trim()).split(/\s+/).filter(Boolean);if(mots.join('').length<2)return'';
 if(vuFiches!==fiches){vuFiches=fiches;index=fiches.flatMap(f=>(f.sections||[]).map(z=>{const t=[z.texte,...(z.lignes||[]).map(l=>l.c.join(', '))].filter(Boolean).join(' ');return{f,z,t,n:simple(f.titre+' '+z.titre+' '+t),h:simple(z.titre)}}))}
 const l=index.filter(x=>(!m||x.f.matiere===m)&&mots.every(w=>x.n.includes(w))).sort((a,b)=>(a.f.origine==='ia')-(b.f.origine==='ia')||b.h.includes(mots[0])-a.h.includes(mots[0]));
 return`<p class="muted" style="margin-bottom:8px">${l.length?pl(l.length,'passage trouvé','passages trouvés')+(l.length>25?', les 25 premiers sont affichés':''):'Rien trouvé dans les fiches.'}</p>`+l.slice(0,25).map(x=>`<button class="tr" data-lire="${esc(x.f.id)}" data-mat="${esc(x.f.matiere)}"><b>${esc(x.f.titre)} : ${esc(x.z.titre)}</b><span>${extrait(x.t,mots[0])}</span><span class="muted">${esc(M.find(k=>k.id===x.f.matiere)?.nom)}${x.f.origine==='ia'?', résumé IA':''}${x.z.ref?', '+esc(x.z.ref):''}</span></button>`).join('')}
function aller(m,o,f){
 if(route()!==m){apres={onglet:o,fiche:f};location.hash=m;return}
 onglet=o;ouvre=f||'';cherche='';peindre();if(f)$('f-'+f)?.scrollIntoView()}

/* Déroulement : jeu.l est la liste des questions {id,k,p} (p : ordre des choix) ou des cartes {f,s,g} */
const neuf=(type,titre,l,src)=>({type,titre,src,n:0,ok:0,ko:[],rep:null,r:[],l:l.map(i=>i.f?i:{id:i.id,k:i.k,p:ordre(i.x||parId[i.id+'/'+i.k].x)})});
const ordre=x=>{const o=(x.choix||[]).map((_,n)=>n);return(x.choix||[]).some(c=>/^aucune? des/i.test(c))?o:melange(o)};
function lancer(id){const q=quiz.find(x=>x.id===id);if(!q?.questions?.length)return;questions();
 jeu=neuf('quiz',q.titre,q.questions.map((x,k)=>({id,k,x})),{quiz:id});montrer('.qn')}
function demarrerSerie(type,ms,n,suite){
 const dans=m=>!ms.length||ms.includes(m);
 if(type==='cartes'||type==='fdues'){
  const f=fiches.filter(x=>x.origine!=='ia'&&dans(x.matiere)&&(suite||!aVenir(x.titre))&&cartesDe(x).length),l=[];let t=0;
  const rang=x=>du(rev.f[x.id])?0:rev.f[x.id]?2:1;
  const tri=type==='fdues'?fiches.filter(x=>du(rev.f[x.id])).slice(0,3):melange(f).sort((a,b)=>rang(a)-rang(b));
  for(const x of tri){if(t>=n&&type!=='fdues')break;l.push(x.id);t+=cartesDe(x).length}
  if(!l.length)return toast('Aucune fiche pour ce choix.');
  return lancerCartes(l,type==='fdues'?null:{type,m:ms,n,suite})}
 let l;const Q=questions();
 if(type==='dues')l=melange(Q.filter(i=>du(rev.q[i.c]))).sort((a,b)=>rev.q[a.c].k-rev.q[b.c].k).slice(0,20);
 else{l=melange(Q.filter(i=>dans(i.m)&&(suite||!aVenir(i.q.titre))&&(type!=='test'||i.x.choix)));
  if(type==='serie'){const rang=i=>{const r=rev.q[i.c];return du(r)?0:r?2:1};l.sort((a,b)=>rang(a)-rang(b))}
  l=melange(l.slice(0,n))}
 if(!l.length)return toast('Aucune question pour ce choix.');
 const noms=ms.map(m=>M.find(x=>x.id===m).nom).join(', ')||'Toutes les matières';
 jeu=neuf(type==='test'?'test':'serie',type==='dues'?'Questions à revoir':type==='test'?'Test blanc, '+noms:noms,l,type==='dues'?null:{type,m:ms,n,suite});montrer('.qn')}
function lancerCartes(ids,src){
 const f=ids.map(i=>fiches.find(x=>x.id===i)).filter(Boolean),l=f.flatMap(cartesDe);if(!l.length)return;
 jeu={...neuf('cartes',f.length>1?pl(f.length,'fiche','fiches'):f[0].titre,l,src||{f:ids}),reste:Object.fromEntries(f.map(x=>[x.id,cartesDe(x).length])),rate:{},t:l.length};montrer('.qn')}
const itemCourant=()=>{const i=jeu?.l[Math.min(jeu.n,jeu.l.length-1)];if(!i)return null;questions();return i.f?fiches.find(x=>x.id===i.f):parId[i.id+'/'+i.k]};
function montrer(q){peindre();scrollTo(0,0);document.querySelector('#vue '+q)?.focus({preventScroll:true})}
function repondre(n){
 const i=itemCourant();if(jeu.rep!=null||!i?.x.choix)return;const ok=n===i.x.bonne;
 jeu.r[jeu.n]=n;if(ok)jeu.ok++;else jeu.ko.push(jeu.n);noter('q',i.c,ok);
 if(jeu.type==='test')return suivante();
 jeu.rep=n;peindre();const s=document.querySelector('[data-suite]');s?.focus({preventScroll:true});s?.scrollIntoView({block:'nearest'})}
function noterCarte(ok){
 const i=jeu.l[jeu.n];
 if(!i.f){garder();const q=itemCourant();if(ok)jeu.ok++;else jeu.ko.push(jeu.n);noter('q',q.c,ok);return suivante()}
 if(ok){if(!i.deja)jeu.ok++;if(--jeu.reste[i.f]===0)noter('f',i.f,!jeu.rate[i.f])}
 else{jeu.rate[i.f]=1;jeu.l.push({...i,deja:1})} // la carte ratée revient à la fin
 suivante()}
function suivante(){
 jeu.n++;jeu.rep=null;jeu.vu=false;delete jeu.txt;
 if(jeu.n===jeu.l.length&&jeu.type==='quiz'&&pret){const id=jeu.src.quiz,f={score:jeu.ok,total:jeu.l.length,le:new Date().toISOString()};res[id]={...f,id};sauver('resultats/'+id,f).catch(()=>toast('Score non enregistré.'))}
 montrer('.qn')}
const reference=t=>t?`<p class="src">Référence : ${esc(t)}</p>`:'';
function seanceVue(){
 const N=jeu.l.length,i=itemCourant(),fin=jeu.n>=N;
 const haut=`<div class="jt"><span class="muted">${esc(jeu.titre)}${fin?'':`<br>${jeu.type==='cartes'?'Carte':'Question'} ${jeu.n+1} sur ${N}`}</span><button class="btn" data-quitter>${fin?'Terminer':'Quitter'}</button></div><div class="pas" aria-hidden="true"><i style="width:${100*jeu.n/N}%"></i></div>`;
 if(!i)return`<div class="jeu">${haut}<p class="note">Chargement…</p></div>`;
 if(fin)return`<div class="jeu">${haut}${bilanJeu()}</div>`;
 if(jeu.type==='cartes'){
  const c=jeu.l[jeu.n],z=i.sections[c.s],L=c.g!=null&&z.lignes[c.g].c;
  return`<div class="jeu">${haut}<div class="carte"><span class="muted">${esc(M.find(m=>m.id===i.matiere)?.nom)}${i.origine==='ia'?', résumé IA':''}, ${esc(i.titre)}</span><h2 class="qn" tabindex="-1">${esc(L?L[0]:z.titre)}</h2>${L?`<p style="margin-top:8px">${esc(z.colonnes.slice(1).join(', '))}</p>`:''}${jeu.vu?`<div class="rep">${L?`<dl>${L.slice(1).map((t,n)=>`<dt>${esc(z.colonnes[n+1])}</dt><dd>${esc(t)}</dd>`).join('')}</dl>`:esc(z.texte)}</div>${reference(z.ref)}`:''}</div>
  <div class="act">${jeu.vu?'<button class="btn full" data-note="1">Je savais</button><button class="btn" data-note="0">À revoir</button>':'<button class="btn full" data-voir>Retourner la carte</button>'}</div><p class="mots">Au clavier : Entrée pour retourner, 1 si tu savais, 2 pour la revoir.</p></div>`}
 const x=i.x,it=jeu.l[jeu.n],rep=jeu.rep,mat=`<span class="muted">${esc(M.find(m=>m.id===i.m)?.nom)}</span><h2 class="qn" tabindex="-1">${esc(x.question).replace(/ ([?!:;»])/g,"\u00a0$1")}</h2>`;
 if(!x.choix)return`<div class="jeu">${haut}${mat}<textarea id="rep-libre" maxlength="6000" aria-label="Ta réponse" placeholder="Écris ta réponse, puis compare-la avec celle du cours.">${esc(jeu.txt??reps[i.id]?.r?.[i.k]??'')}</textarea>
  ${jeu.vu?`<div class="avis"><b class="t1">Réponse d'après le cours</b><p class="rep">${esc(x.reponse)}</p>${reference(x.source)}</div><div class="act"><button class="btn full" data-note="1">Je savais</button><button class="btn" data-note="0">À revoir</button></div>`:'<div class="act"><button class="btn full" data-voir>Voir la réponse</button></div>'}</div>`;
 return`<div class="jeu">${haut}${mat}<div class="ch">${it.p.map((n,l)=>`<button data-rep="${n}" data-l="${'ABCDEF'[l]}" ${rep!=null?'disabled':''} class="${rep!=null&&n===x.bonne?'ok':rep===n?'ko':''}"><span>${esc(x.choix[n])}</span></button>`).join('')}</div>
 ${rep!=null?`<div class="avis" role="status"><b class="t1">${rep===x.bonne?'Bonne réponse.':'Ce n\'est pas ça.'}</b><p>${esc(x.explication)}</p>${reference(x.source)}</div><button class="btn full" data-suite>${jeu.n+1<N?'Question suivante':'Voir mon score'}</button>`:'<p class="mots">Au clavier : A, B, C ou D.</p>'}</div>`}
function bilanJeu(){
 const N=jeu.type==='cartes'?jeu.t:jeu.l.length,cartes=jeu.type==='cartes';
 const corrige=k=>{const it=jeu.l[k],i=parId[it.id+'/'+it.k],x=i?.x;if(!x)return'';const juste=jeu.r[k]===x.bonne;
  return`<div class="cor"><b>${esc(x.question).replace(/ ([?!:;»])/g,"\u00a0$1")}</b>${x.choix?`${jeu.r[k]!=null&&!juste?`<p style="color:var(--miss)">Ta réponse : ${esc(x.choix[jeu.r[k]])}</p>`:''}<p><b>${juste?'Bonne réponse, la tienne':'Bonne réponse'} :</b> ${esc(x.choix[x.bonne])}</p><p>${esc(x.explication)}</p>`:`<p class="rep">${esc(x.reponse)}</p>`}${reference(x.source)}</div>`};
 const par={};if(!cartes)jeu.l.forEach((it,k)=>{const m=parId[it.id+'/'+it.k]?.m;(par[m]??=[0,0])[1]++;if(!jeu.ko.includes(k))par[m][0]++});
 return`<h2 class="qn" tabindex="-1">${cartes?'Cartes sues du premier coup':'Ton score'}</h2><p class="fini">${jeu.ok}<small> / ${N}</small></p>
 ${Object.keys(par).length>1?`<ul class="list">${Object.entries(par).map(([m,[a,b]])=>`<li><span>${esc(M.find(x=>x.id===m)?.nom)}</span><b>${a} / ${b}</b></li>`).join('')}</ul>`:''}
 <div class="act">${!cartes&&jeu.ko.length?`<button class="btn full" data-refaire>Refaire ${pl(jeu.ko.length,'question ratée','questions ratées')}</button>`:''}${jeu.src?`<button class="btn ${cartes||!jeu.ko.length?'full':''}" data-encore>${jeu.src.type?'Nouvelle série':'Recommencer'}</button>`:''}</div>
 ${cartes?'':jeu.type==='test'?`<h2 style="margin:40px 0 14px">Correction</h2>${jeu.l.map((_,k)=>corrige(k)).join('')}`:jeu.ko.length?`<h2 style="margin:40px 0 14px">À revoir</h2>${jeu.ko.map(corrige).join('')}`:''}`}
addEventListener('keydown',e=>{
 if(!jeu||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;const t=e.key.toLowerCase(),q=s=>document.querySelector('#vue '+s);
 if(t==='enter'){if(e.target.tagName==='BUTTON')return;const b=q('[data-voir]')||q('[data-suite]');if(b){e.preventDefault();b.click()}return}
 const c='abcdef'.indexOf(t);if(c>=0)q(`.ch button[data-l="${t.toUpperCase()}"]:not(:disabled)`)?.click();
 else if(t==='1'||t==='2')q(`[data-note="${t==='1'?1:0}"]`)?.click()});
function quizVue(m){
 const l=quiz.filter(x=>x.matiere===m.id);
 return l.length?`<div class="act" style="margin-bottom:22px"><button class="btn full" data-partir="serie" data-mat="${m.id}">10 questions mélangées</button><button class="btn" data-partir="test" data-mat="${m.id}">Test blanc de 20 questions</button></div><ul class="list">${l.map(x=>`<li><span><b>${esc(x.titre)}</b><br><span class="muted">${bilanQ(x)}${res[x.id]?`, dernier score ${esc(res[x.id].score)} sur ${esc(res[x.id].total)}`:''}</span></span><button class="btn full" data-jouer="${esc(x.id)}">Commencer</button></li>`).join('')}</ul>`
 :''}

function calendrier(){
 brouillon??=structuredClone(cal);
 tete('Calendrier','Dix cours par semaine, hors coupures. Les cours ont commencé le 7 septembre 2026.',[]);
 $('vue').innerHTML=`<div class="two" style="margin-top:0"><section><h2>Semaine type</h2><div style="margin-top:14px">${[1,2,3,6,7].map(j=>`<div class="day"><b>${J[j]}</b><div>${H.filter(x=>x[0]===j).map(x=>`<a href="#${x[2]}">${hr(x[1])}, ${M.find(m=>m.id===x[2]).nom}</a>`).join('')}</div></div>`).join('')}</div></section>
 <section><h2>Coupures</h2><p class="muted" style="margin-top:8px">Les dates du ramadan et la fin d'année sont des estimations : corrige-les ici, les cours se recalculent. Garde les cours déjà passés hors des coupures, sinon ils disparaissent du suivi. Pour déplacer un seul cours, ouvre sa matière et choisis « Changer la date ».</p>
 ${brouillon.coupures.map((c,i)=>`<div class="br"><label>Nom<input id="c-nom-${i}" data-c="${i}" data-k="nom" maxlength="60" value="${esc(c.nom)}"></label><label>Premier jour<input id="c-du-${i}" type="date" data-c="${i}" data-k="du" value="${esc(c.du)}"></label><label>Dernier jour<input id="c-au-${i}" type="date" data-c="${i}" data-k="au" value="${esc(c.au)}"></label><button class="btn" data-sup="${i}" aria-label="Supprimer ${esc(c.nom)}">Retirer</button></div>`).join('')}
 <p style="margin-top:18px"><label>Fin des cours<input id="c-fin" type="date" data-k="fin" value="${esc(brouillon.fin)}"></label></p>
 <p style="margin-top:16px;display:flex;flex-wrap:wrap;gap:8px"><button class="btn" data-aj>Ajouter une coupure</button><button class="btn full" data-enr ${pret?'':'disabled'}>Enregistrer le calendrier</button></p></section></div>`}

document.body.addEventListener('click',async e=>{
 const br=e.target.closest('.etoile g');if(br)return basculer(br.dataset.m);
 const b=e.target.closest('button');if(!b)return;const d=b.dataset,r=route();
 if(d.v){const box=b.closest('.s'),s=S.find(x=>x.id===box.dataset.id),o=etat(s);
  ecrire(r,{[s.id]:d.v==='i'?{i:!o.i}:{v:o.v===d.v?'':d.v}});majLigne(s);return}
 if('depuis'in d)return partir(d.depuis);
 if('appliquer'in d){const v=$('depuis').value;return v>='2000'?partir(v):toast('Choisis une date.')}
 if('copier'in d){const c=coder(locales());
  try{await navigator.clipboard.write([new ClipboardItem({'text/plain':c.then(t=>new Blob([t],{type:'text/plain'}))})]);toast('Code copié.')}
  catch{try{await navigator.clipboard.writeText(await c);toast('Code copié.')}catch{$('code').value=await c;$('code').select();toast('Copie le code affiché et sélectionné.')}}return}
 if('coller'in d){let o;try{o=await decoder($('code').value)}catch{return toast('Ce code n\'est pas valide. Copie-le en entier.')}
  const avant=locales(),remettre=()=>{for(const k in o)avant[k]?localStorage.setItem(CLE+k,JSON.stringify(avant[k])):localStorage.removeItem(CLE+k);relire();peindre()};
  try{for(const k in o)localStorage.setItem(CLE+k,JSON.stringify(fusion(avant[k]||{},o[k])))}catch{remettre();return toast('Espace plein, rien n\'a été repris.')}
  ouverts.transfert=false;relire();peindre();return toast('Progression reprise.',remettre)}
 if('depuis'in d)return partir(d.depuis);
 if('appliquer'in d){const v=$('depuis').value;return v>='2000'?partir(v):toast('Choisis une date.')}
 if('dater'in d||'laisser'in d||'garder'in d||'prevu'in d){const id=b.closest('.s').dataset.id,s=S.find(x=>x.id===id);
  if('dater'in d){edite=edite===id?'':id;peindre();$('e-d')?.focus({preventScroll:true});return}
  if('laisser'in d){edite='';return peindre()}
  let v=null;
  if('garder'in d){const j=$('e-d').value,u=$('e-h').value;if(!/^\d{4}-\d\d-\d\d$/.test(j)||!/^\d\d:\d\d/.test(u))return toast('Choisis une date et une heure.');v={d:j,h:u.slice(0,5)};if(v.d===s.d0&&v.h===s.h0)v=null}
  const cible=datesP,ancien=cible[id];cible[id]=v;edite='';peindre();
  document.querySelector(`.s[data-id="${id}"]`)?.scrollIntoView({block:'center'});
  if(await regler('reglages/dates',{d:{[id]:v}},()=>{cible[id]=ancien}))toast(v?`Cours déplacé au ${fd(v.d)}.`:'Date prévue rétablie.');return}
 if(d.fiche){ouvre=d.fiche;onglet='fiches';peindre();$('f-'+ouvre)?.scrollIntoView();return}
 if(d.ouvrir)return lancer(d.ouvrir);
 if('chip'in d)return basculer(d.chip);
 if(d.type){choix.type=d.type;return peindre()}
 if(d.nb){choix.n=+d.nb;return peindre()}
 if(d.partir)return d.mat?demarrerSerie(d.partir,[d.mat],d.partir==='test'?20:10,false):demarrerSerie(d.partir==='choix'?choix.type:d.partir,d.partir==='choix'?choix.m:[],d.partir==='choix'?choix.n:20,choix.suite);
 if(d.cartes)return lancerCartes([d.cartes]);
 if(d.lire)return aller(d.mat,'fiches',d.lire);
 if(d.vers)return aller(d.mat,d.vers);
 if(d.integre){const s=S.find(x=>x.id===d.integre&&x.m===d.mat);ecrire(d.mat,{[s.id]:{i:true}});peindre();return toast('Cours marqué « Intégré ».',()=>{ecrire(d.mat,{[s.id]:{i:false}});peindre()})}
 if(d.rendu){const id=d.rendu,v=!perso.faits?.[id];perso={...perso,faits:{...perso.faits,[id]:v}};peindre();
  if(await regler('perso/moi',{faits:{[id]:v}},()=>{perso.faits[id]=!v})&&v)toast('Devoir marqué comme rendu.');return}
 if(d.tab){ouvre='';cherche='';onglet=d.tab;jeu=null;return peindre()}
 if('tout'in d){const l=S.filter(s=>s.m===r&&vide(s));ecrire(r,Object.fromEntries(l.map(s=>[s.id,{v:'p'}])));peindre();
  return toast(pl(l.length,'cours marqué','cours marqués')+' « Participé ».',()=>{ecrire(r,Object.fromEntries(l.filter(s=>etat(s).v==='p').map(s=>[s.id,{v:''}])));peindre()})}
 if(d.jouer)return lancer(d.jouer);
 if(d.rep)return repondre(+d.rep);
 if('voir'in d){if($('rep-libre'))garder();jeu.vu=true;return montrer('[data-note="1"]')}
 if('note'in d)return noterCarte(d.note==='1');
 if('suite'in d)return suivante();
 if('refaire'in d){const l=jeu.ko.map(k=>jeu.l[k]);jeu=neuf('serie','Questions à revoir',l);return montrer('.qn')}
 if('encore'in d){const x=jeu.src;return x.quiz?lancer(x.quiz):x.f?lancerCartes(x.f):demarrerSerie(x.type,x.m,x.n,x.suite)}
 if('quitter'in d){if($('rep-libre'))garder();jeu=null;peindre();return scrollTo(0,0)}
 if(d.sup){brouillon.coupures.splice(+d.sup,1);return peindre()}
 if('aj'in d){brouillon.coupures.push({nom:'Coupure',du:'',au:''});return peindre()}
 if('enr'in d){const k=brouillon;
  if(!k.fin||k.coupures.some(c=>!c.du||!c.au||c.au<c.du))return toast('Vérifie les dates : chaque coupure a besoin d\'un premier et d\'un dernier jour, dans l\'ordre.');
  b.disabled=true;try{await sauver('reglages/calendrier',structuredClone(k));cal=structuredClone(k);brouillon=null;peindre();toast('Calendrier enregistré.')}catch{b.disabled=false;toast(ECHEC)}}
});
async function partir(v){if(v&&v<=DEBUT)v='';const ancien=perso.depuis;perso={...perso,depuis:v};peindre();
 if(await regler('perso/moi',{depuis:v},()=>{perso.depuis=ancien}))toast(v?`Suivi à partir du ${fd(v)}.`:'Suivi depuis le début.')}
async function garder(){ // réponse écrite, enregistrée seulement si elle a changé
 const{id,k}=jeu.l[jeu.n],t=$('rep-libre').value.trim();jeu.txt=t;
 if(!pret||t===(reps[id]?.r?.[k]??''))return;
 reps[id]={...reps[id],r:{...reps[id]?.r,[k]:t}};
 try{await sauver('reponses/'+id,{r:{[k]:t}})}
 catch{toast('Ta réponse n\'a pas été enregistrée. Copie-la avant de quitter la page.')}}
function majLigne(s){ // met à jour une seule ligne, sans déplacer la liste
 const box=document.querySelector(`.s[data-id="${s.id}"]`);if(!box)return;const o=etat(s);
 if(box.firstElementChild.tagName==='I')box.firstElementChild.className=cls(s);
 box.querySelectorAll('.mk').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v==='i'?!!o.i:o.v===b.dataset.v));
 const t=box.querySelector('input[id^="t-"]');if(t&&t!==document.activeElement)t.value=o.t||'';
 const q=bilan(S.filter(x=>x.m===s.m)),f=$('figs').querySelectorAll('b');[q.p+q.r+' / '+q.f,q.m,q.i].forEach((v,i)=>f[i].textContent=v);
 const bt=document.querySelector('[data-tout]');if(bt){bt.hidden=!q.v;bt.textContent=`Marquer les ${q.v} non cochés « Participé »`}}
document.body.addEventListener('change',e=>{const t=e.target;
 if(t.id==='c-suite'){choix.suite=t.checked;return peindre()}
 if(t.id==='filtre'){filtre=t.value;peindre()}
 else if(t.id.startsWith('t-'))ecrire(route(),{[t.id.slice(2)]:{t:t.value.trim()}})});
$('vue').addEventListener('toggle',e=>{if(['avenir','vieux','transfert'].includes(e.target.id))ouverts[e.target.id]=e.target.open},true);
$('vue').addEventListener('input',e=>{if(e.target.id==='rep-libre'){jeu.txt=e.target.value;return}
 if(e.target.id==='chercher'){cherche=e.target.value;$('trouve').innerHTML=trouve(e.target.dataset.m);return}
 const{c,k}=e.target.dataset;if(k)(c!=null?brouillon.coupures[c]:brouillon)[k]=e.target.value});
addEventListener('hashchange',()=>{edite='';ouverts={};filtre='tous';onglet='cours';jeu=null;brouillon=null;cherche='';ouvre='';$('toast').hidden=true;
 if(apres){onglet=apres.onglet;ouvre=apres.fiche||'';apres=''}
 peindre();scrollTo(0,0);if(ouvre)$('f-'+ouvre)?.scrollIntoView()});

function recu(){ // données venues d'un autre appareil
 const r=route();
 if(r==='calendrier'||jeu?.l&&itemCourant())return;
 if(r!=='suivi'&&onglet==='cours'&&document.querySelector('.s')){S.filter(s=>s.m===r).forEach(majLigne);return}
 if(!jeu||!itemCourant())rafraichir()}
/* Une mise à jour reçue pendant un appui attend la fin du clic, sinon le bouton change sous le doigt. */
let appui=false,attente=false;
const rafraichir=()=>{if(appui)attente=true;else peindre()};
const lache=()=>setTimeout(()=>{appui=false;if(attente){attente=false;recu()}},60);
addEventListener('pointerdown',()=>appui=true,true);addEventListener('pointerup',lache,true);addEventListener('pointercancel',lache,true);
async function demarrer(){
 pret=true;
 try{localStorage.setItem(CLE+'essai','1');localStorage.removeItem(CLE+'essai')}catch{pret=false}
 relire();
 $('etat').className=pret?'note':'note bad';
 $('etat').textContent=pret?'Ta progression est enregistrée sur cet appareil, dans ce navigateur. Personne d\'autre ne la voit. Elle disparaît si tu effaces les données du navigateur.':'Ton navigateur ne permet pas d\'enregistrer ta progression. Essaie hors navigation privée.';
 peindre();
 // un fichier par matière, facultatif : contenu/hadith.json, contenu/droit.json, etc.
 const c=(await Promise.all(M.map(async m=>{try{const q=await fetch('contenu/'+m.id+'.json',{cache:'no-cache'});return q.ok?{m:m.id,...await q.json()}:null}catch{return null}}))).filter(Boolean);
 const l=(x,m)=>(Array.isArray(x)?x:[]).map(y=>({...y,matiere:m}));
 if(!c.length)return;
 fiches=c.flatMap(x=>l(x.fiches,x.m));quiz=c.flatMap(x=>l(x.quiz,x.m));devoirs=c.flatMap(x=>l(x.devoirs,x.m));
 themes=Object.fromEntries(c.map(x=>[x.m,{s:x.themes||{}}]));datesC=Object.assign({},DEPLACES,...c.map(x=>x.dates||{}));
 rafraichir()}
addEventListener('storage',e=>{if(e.key?.startsWith(CLE)&&route()!=='calendrier'&&!edite&&!jeu&&!$('vue').contains(document.activeElement)){relire();rafraichir()}});
demarrer();
}
