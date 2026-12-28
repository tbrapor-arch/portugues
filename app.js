'use strict';
// Écrans du site. Quatre moments : reprendre, suivre une leçon, retrouver un mot, étudier sans réseau.
const page=document.querySelector('#page'),bulle=document.querySelector('#bulle'),annonce=document.querySelector('#annonce'),chercher=document.querySelector('#chercher'),champ=chercher.firstElementChild;
let som=null,tour=0,ici=null;
const memo={lire(k){try{return JSON.parse(localStorage.getItem('portugues.'+k))}catch{return null}},poser(k,v){try{localStorage.setItem('portugues.'+k,JSON.stringify(v))}catch{}}};

// ---- Petits outils ----
function h(balise,props,...enfants){
 const e=document.createElement(balise);
 for(const [k,v] of Object.entries(props||{}))if(v!=null&&v!==false)k==='on'?Object.entries(v).forEach(([t,f])=>e.addEventListener(t,f)):k in e&&k!=='list'?e[k]=v:e.setAttribute(k,v);
 e.append(...enfants.flat().filter(x=>x!=null&&x!==false));return e
}
const pt=(b,p,...x)=>h(b,{lang:'pt-PT',...p},...x);
const bouton=(texte,click,cls)=>h('button',{type:'button',className:cls||'',on:{click}},texte);
let minuteur;const dire=t=>{annonce.textContent=t;clearTimeout(minuteur);minuteur=setTimeout(()=>annonce.textContent='',5000)};
const pluriel=(n,m)=>n+' '+m+(n>1?'s':'');
const base=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const mo=n=>Math.max(1,Math.round(n/1e6))+' Mo';
const lecons=l=>som.niveaux[l].flatMap(m=>m.lecons.map(x=>({...x,l,module:m})));
const parId=id=>lecons(id.split('-')[0]).find(x=>x.id===id);
const vers=(x,suite)=>'#/'+x.l+'/'+x.num+(suite?'/'+suite:'');

// ---- Suivi : ce qui est fait, le dernier résultat, les questions ratées. Reste sur l’appareil. ----
const Suivi={
 tout:()=>memo.lire('suivi')||{},
 poser(id,part,val){const t=Suivi.tout(),x=t[id]||={};val?x[part]=val:delete x[part];memo.poser('suivi',t);document.dispatchEvent(new CustomEvent('suivi',{detail:id}))},
 lire:(id,part)=>Suivi.tout()[id]?.[part],
 rates:()=>memo.lire('rates')||[],
 noter(cle,ok){if(!cle)return;const l=Suivi.rates().filter(c=>c!==cle);if(!ok)l.push(cle);memo.poser('rates',l)},
 parts:x=>[x.video&&'video',x.regle&&'regle',x.mots&&'mots',x.exercices&&'exercices',x.mots&&'test'].filter(Boolean),
 fait:(x,p)=>p==='exercices'?x.exercices.every(e=>Suivi.lire(x.id,'e:'+e.nom)):!!Suivi.lire(x.id,p)
};
const jour=t=>new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'long'});
const bilanDe=v=>v.j+' sur '+v.t+', le '+jour(v.d);
const COCHE='<svg class="coche-ok" viewBox="0 0 16 16" role="img" aria-label="terminé"><path d="M2.5 8.5l3.6 3.6 7.4-8.2"/></svg>';
function vuBouton(x,part){
 const b=bouton('',()=>{Suivi.poser(x.id,part,!Suivi.lire(x.id,part));dit()}),dit=()=>b.textContent=Suivi.lire(x.id,part)?'Terminé (annuler)':'Marquer comme terminé';
 dit();return h('p',{className:'fin-partie'},b)
}

// ---- Son : un seul à la fois ----
const son=new Audio();let actif=null,url='',fini=null;
const FL='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5v13l11-6.5z"/></svg>';
function stop(){son.pause();actif?.classList.remove('joue');actif=null;const f=fini;fini=null;f?.(false)}
function jouer(b64,b){
 stop();document.querySelectorAll('video').forEach(v=>v.pause());
 URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:'audio/mpeg'}));
 actif=b;b?.classList.add('joue');son.src=url;
 return new Promise(ok=>{fini=ok;son.play().catch(e=>{if(e.name!=='AbortError'){dire('Ce son ne se lit pas sur cet appareil.');stop()}})})
}
son.onended=()=>{actif?.classList.remove('joue');actif=null;const f=fini;fini=null;f?.(true)};
son.onerror=()=>{if(son.src)stop()};
function lire(b64,nom){const b=h('button',{type:'button',className:'lire','aria-label':'Écouter : '+nom,on:{click:e=>{e.stopPropagation();b===actif?stop():jouer(b64,b)}}});b.innerHTML=FL;return b}

// ---- Retrouver un mot de la leçon dans une phrase ----
const jetons=s=>[...s.matchAll(/[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu)];
function proche(a,b,strict){a=base(a);b=base(b);if(a===b)return true;if(a.length<3)return false;const n=Math.max(Math.min(strict?4:3,a.length),Math.ceil(a.length*(strict?.65:.6)));return b.slice(0,n)===a.slice(0,n)&&(!strict||a.length>3&&b.length<=a.length+4)}
function situer(mot,phrase,strict){
 const j=jetons(phrase),w=mot.split(/[\s….()]+/).filter(Boolean);let best=null;
 for(let k=0;k+w.length<=j.length;k++){
  const ok=w.filter((x,n)=>proche(x,j[k+n][0],strict)).length;
  if((strict?ok===w.length:ok>w.length*.6)&&(!best||ok>best.ok)){const f=j[k+w.length-1];best={ok,a:j[k].index,b:f.index+f[0].length}}
 }
 return best
}

// ---- Définition au toucher ----
function fermer(rendre){if(bulle.hidden)return;bulle.hidden=true;if(rendre)bulle.source?.focus()}
function definir(source,r,p,x,k){
 bulle.source=source;bulle.replaceChildren(
  pt('div',{className:'t'},lire(p.sounds[r.files[0]],r.text[0]),r.text[0]),h('span',{className:'sourd',lang:'pt'},r.text[1]),pt('p',{},r.text[2]),pt('p',{className:'e'},lire(p.sounds[r.files[1]],r.text[3]),h('span',{},r.text[3])),h('a',{href:vers(x,'mots/'+(k+1))},'Voir dans la liste'));
 bulle.hidden=false;const c=source.getBoundingClientRect(),w=bulle.offsetWidth,H=bulle.offsetHeight;
 bulle.style.left=Math.max(16,Math.min(c.left,document.documentElement.clientWidth-w-16))+scrollX+'px';
 bulle.style.top=(c.bottom+H+12<innerHeight?c.bottom+6:Math.max(60,c.top-H-6))+scrollY+'px';
 bulle.querySelector('button').focus({preventScroll:true})
}
addEventListener('click',e=>{if(!bulle.contains(e.target)&&!e.target.closest('.mot'))fermer()});
addEventListener('keydown',e=>{if(e.key==='Escape')fermer(true)});
bulle.onclick=e=>{if(e.target.closest('a'))fermer()};

// ---- Navigation ----
function ecran(titre,...x){tour++;stop();fermer();page.replaceChildren(...x.flat().filter(Boolean));document.title=titre?titre+' – Português':'Português';return tour}
async function aller(){
 if(!som)return;
 const [,a,b,c,d]=decodeURIComponent(location.hash).split('/');
 if(a!=='chercher')champ.value='';
 try{
  if(a==='reglages')return reglages();
  if(a==='chercher')return resultats(b||'');
  if(a==='reprendre')return await reprendre();
  if(som.niveaux[a]&&b){
   const x=lecons(a).find(x=>x.num===b);
   if(x){if(ici!==x.id)await lecon(x);return viser(c,d)}
  }
  accueil(som.niveaux[a]?a:null)
 }catch(e){echec(e)}
}
function echec(e){
 if(e instanceof Source.Refus)return connexion(e.message);
 ici=null;ecran('',h('div',{className:'message'},h('p',{},e.message),bouton('Réessayer',()=>{ici=null;som?aller():demarrer()},'plein')))
}

// ---- Première visite ----
function connexion(motif){
 ici=null;chercher.hidden=document.querySelector('#reglages').hidden=true;
 const f=h('input',{type:'password',autocomplete:'off','aria-label':'Jeton GitHub',placeholder:'Jeton GitHub'}),r=h('input',{type:'checkbox',checked:true}),etat=h('p',{role:'status'});
 const go=bouton('Connecter cet appareil',async()=>{
  if(!f.value.trim())return f.focus();
  go.disabled=true;etat.textContent='Connexion…';
  try{await Source.connecter(f.value.trim(),r.checked);f.value='';await demarrer()}catch(e){etat.textContent=e.message;go.disabled=false;f.focus()}
 },'plein');
 f.onkeydown=e=>{if(e.key==='Enter')go.click()};
 ecran('Connexion',h('div',{className:'calcada'}),h('div',{className:'message'},pt('h1',{},'Português'),motif&&h('p',{},motif),
  h('p',{},'Le cours est dans ton dépôt privé. Colle un jeton GitHub limité à portugues-private, avec la permission Contents en lecture seule.'),f,
  h('label',{className:'coche'},r,'Rester connecté sur cet appareil'),go,etat))
}

// ---- Accueil ----
const resume=x=>x.mots?pluriel(x.mots,'mot'):'grammaire';
function etatDe(x){
 const p=Suivi.parts(x),n=p.filter(k=>Suivi.fait(x,k)).length,s=h('span',{});
 if(n===p.length)s.innerHTML=COCHE;else s.textContent=n?n+' sur '+p.length:resume(x);return s
}
function accueil(l){
 ici=null;const d=memo.lire('derniere'),x=d&&som.niveaux[d.split('-')[0]]&&parId(d);
 l=l||x?.l||Object.keys(som.niveaux)[0];const prem=x||lecons(l)[0],nr=Suivi.rates().length;
 ecran('',h('div',{className:'calcada'}),
  h('a',{className:'reprise',href:vers(prem)},h('span',{},x?'Reprendre la leçon':'Commencer par la première leçon'),pt('strong',{},prem.titre)),
  nr?h('p',{className:'areprendre'},h('a',{href:'#/reprendre'},'Reprendre '+(nr>1?'les '+nr+' questions ratées':'la question ratée'))):null,
  h('nav',{className:'barre niveaux','aria-label':'Niveau'},Object.keys(som.niveaux).map(k=>h('a',{href:'#/'+k,'aria-current':k===l?'page':null},k))),
  h('div',{className:'programme'},som.niveaux[l].map(m=>h('div',{className:'module'},pt('h2',{},+m.n+'. '+m.titre),
   h('ul',{},m.lecons.map(y=>h('li',{},h('a',{href:vers({...y,l})},pt('span',{},y.titre),etatDe(y)))))))))
 scrollTo(0,0)
}

// ---- Leçon ----
async function lecon(x){
 const id=ecran(x.titre,h('p',{className:'message'},'Ouverture de la leçon…'));ici=x.id;scrollTo(0,0);
 const [pack,dial,regle]=await Promise.all([x.mots&&Source.json('vocabulaire/'+x.id+'.json'),x.dialogue&&Source.json('dialogues/'+x.id+'.json'),x.regle&&Source.json('regles/'+x.id+'.json')]);
 if(id!==tour)return;
 memo.poser('derniere',x.id);
 const parts=[x.video&&['video','Vidéo',video(x,dial,pack)],regle&&['regle','Règle',[...laRegle(regle),vuBouton(x,'regle')]],pack&&['mots','Mots',[...mots(x,pack),vuBouton(x,'mots')]],x.exercices&&['exercices','Exercices',exercices(x)],pack&&['test','Test',test(x,pack)]].filter(Boolean);
 const nav=h('nav',{className:'barre etapes','aria-label':'Parties de la leçon'},parts.map(([k,t])=>h('a',{href:vers(x,k),'data-k':k,on:{click:e=>{if(location.hash===e.currentTarget.getAttribute('href')){e.preventDefault();viser(k)}}}},t)));
 const tout=lecons(x.l),n=tout.findIndex(y=>y.id===x.id),av=tout[n-1],ap=tout[n+1];
 page.replaceChildren(h('div',{className:'tete-lecon'},h('p',{},h('a',{href:'#/'+x.l},x.l),' ',pt('span',{className:'sourd'},x.module.titre)),pt('h1',{},x.titre)),nav,
  ...parts.map(([k,t,corps])=>h('section',{id:'p-'+k,'aria-label':t},corps)),
  h('nav',{className:'suite','aria-label':'Autres leçons'},av&&h('a',{href:vers(av)},'Leçon précédente',h('br'),pt('span',{},av.titre)),ap&&h('a',{href:vers(ap)},'Leçon suivante',h('br'),pt('span',{},ap.titre))));
 const cocher=e=>{if(id!==tour)return document.removeEventListener('suivi',cocher);nav.querySelectorAll('a').forEach(a=>{const ok=Suivi.fait(x,a.dataset.k),c=a.querySelector('svg');if(ok&&!c)a.insertAdjacentHTML('beforeend',COCHE);if(!ok)c?.remove()})};
 document.addEventListener('suivi',cocher);cocher();
 const suivre=()=>{if(id!==tour)return removeEventListener('scroll',suivre);let k=parts[0][0];for(const [n] of parts)if(document.getElementById('p-'+n).getBoundingClientRect().top<innerHeight*.4)k=n;nav.querySelectorAll('a').forEach(a=>a.dataset.k===k?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'))};
 addEventListener('scroll',suivre,{passive:true});suivre()
}
function viser(part,detail){
 if(!part)return;const s=document.getElementById('p-'+part);if(!s)return;
 if(part==='mots'&&detail){const li=s.querySelectorAll('.mots>li')[detail-1];if(li){s.querySelectorAll('.vise').forEach(e=>e.classList.remove('vise'));li.classList.add('vise','vu');return li.scrollIntoView({block:'center'})}}
 s.scrollIntoView();if(part==='video'&&detail)s.querySelector('.scene').dispatchEvent(new CustomEvent('moment',{detail:+detail}))
}

function video(x,dial,pack){
 const v=h('video',{controls:true,playsInline:true,preload:'metadata'}),etat=h('p',{className:'sourd'},'Chargement de la vidéo…');
 Source.media(x.video).then(u=>{v.src=u;etat.remove()},e=>{etat.textContent=e.message});
 v.addEventListener('error',()=>{if(v.src)etat.textContent='La vidéo ne se lit pas sur cet appareil.',v.after(etat)});
 v.addEventListener('play',stop);
 v.addEventListener('ended',()=>Suivi.poser(x.id,'video',true));
 if(!dial)return[h('div',{className:'scene'},h('div',{className:'ecran'},v,etat),h('p',{className:'sourd'},'Le texte de cette vidéo n’est pas encore importé.'))];
 const rel=pack?pack.rows.map((r,k)=>({r,k})):[],vus=new Set();
 const lignes=dial.map(c=>{
  if(!c.x)return null;
  const li=pt('li',{}),txt=h('span',{}),z=[];
  for(const {r,k} of rel){const s=situer(r.text[0],c.x,true);if(s&&!z.some(o=>s.a<o.b&&o.a<s.b))z.push({...s,r,k})}
  z.sort((a,b)=>a.a-b.a);let p=0;
  const joue=h('button',{type:'button',className:'lire','aria-label':'Écouter cette réplique',on:{click:()=>{v.currentTime=c.t+.05;v.play().catch(()=>{})}}});joue.innerHTML=FL;li.append(joue,txt);
  for(const o of z){vus.add(o.k);const b=h('button',{type:'button',className:'mot',on:{click:()=>{v.pause();definir(b,o.r,pack,x,o.k)}}},c.x.slice(o.a,o.b));txt.append(c.x.slice(p,o.a),b);p=o.b}
  txt.append(c.x.slice(p));return li
 });
 const ol=h('ol',{className:'dialogue'},lignes);let cours=-1;
 const suit=()=>{
  let k=-1;dial.forEach((c,n)=>{if(c.t<=v.currentTime+.02)k=n});if(k===cours)return;
  lignes[cours]?.classList.remove('ici');cours=k;const li=lignes[k];if(!li)return;li.classList.add('ici');
  if(!v.paused)if(ol.scrollHeight>ol.clientHeight+4)ol.scrollTo({top:li.offsetTop-ol.offsetTop-ol.clientHeight/3});else li.scrollIntoView({block:'nearest'})
 };
 v.addEventListener('timeupdate',suit);v.addEventListener('seeked',suit);
 const cache=bouton('Masquer le texte',()=>{ol.hidden=!ol.hidden;cache.textContent=ol.hidden?'Afficher le texte':'Masquer le texte'});
 const scene=h('div',{className:'scene'},h('div',{className:'ecran'},v,etat,h('div',{className:'barre'},cache,vus.size?h('span',{className:'sourd'},'Touche un mot souligné pour sa définition.'):null)),ol);
 scene.addEventListener('moment',e=>{const va=()=>{v.currentTime=e.detail+.05};v.readyState?va():v.addEventListener('loadedmetadata',va,{once:true})});
 return[scene]
}

function mots(x,p){
 const ul=h('ul',{className:'mots'},p.rows.map(r=>{
  const [m,cat,def,ex]=r.text;
  return h('li',{on:{click:e=>{if(!e.target.closest('button'))e.currentTarget.classList.add('vu')}}},pt('div',{className:'t'},lire(p.sounds[r.files[0]],m),h('span',{},h('b',{},m),h('small',{lang:'pt'},cat))),
   h('div',{},pt('p',{className:'d'},def),pt('p',{className:'e'},lire(p.sounds[r.files[1]],ex),h('span',{},ex))))}));
 const mode=(cls,montrer,cacher)=>{const b=bouton(cacher,()=>{const on=!ul.classList.contains(cls);ul.classList.remove('cache-sens','cache-mot');ul.querySelectorAll('.vu').forEach(e=>e.classList.remove('vu','vise'));bs.forEach(o=>o.textContent=o.repos);if(on){ul.classList.add(cls);b.textContent=montrer;dire('Touche une ligne pour voir la réponse.')}});b.repos=cacher;return b};
 const bs=[mode('cache-sens','Montrer les définitions','Cacher les définitions'),mode('cache-mot','Montrer les mots','Cacher les mots')];
 let marche=0;
 const tout=bouton('Écouter toute la liste',async()=>{
  if(marche){marche=0;return stop()}
  const moi=marche=Math.random(),lis=[...ul.children];tout.textContent='Arrêter l’écoute';
  for(let k=0;k<lis.length&&marche===moi;k++){const bb=lis[k].querySelectorAll('.lire');lis[k].scrollIntoView({block:'center'});
   for(let n=0;n<2&&marche===moi;n++){if(!await jouer(p.sounds[p.rows[k].files[n]],bb[n])){if(marche===moi)marche=0;break}await new Promise(z=>setTimeout(z,500));if(!ul.isConnected)marche=0}}
  if(marche===moi)marche=0;if(!marche)tout.textContent='Écouter toute la liste'
 });
 return[h('h2',{},pluriel(p.rows.length,'mot')),h('div',{className:'barre'},tout,...bs),ul]
}

function laRegle(blocs){
 const box=h('div',{className:'regle'}),b=bouton('',()=>{memo.poser('fr',!memo.lire('fr'));etat()});
 const etat=()=>{const on=!!memo.lire('fr');box.classList.toggle('avec-fr',on);b.textContent=on?'Masquer le français':'Afficher le français'};
 blocs.forEach((x,k)=>{
  if(!k&&x.t==='h')return x.fr&&box.append(h('p',{className:'fr'},x.fr));
  const c=x.t==='table'?h('div',{className:'defile'},pt('table',{},h('tbody',{},x.lignes.map(r=>h('tr',{},r.map(([t,rs,cs])=>h('td',{rowSpan:rs,colSpan:cs},t))))))):pt(x.t==='l'?'h3':'p',{},x.pt);
  box.append(h('div',{},c,x.fr&&h('p',{className:'fr'},x.fr)))
 });
 etat();return[h('div',{className:'barre'},b,h('span',{className:'sourd'},'La traduction est automatique, parfois approximative.')),box]
}

// ---- Exercices et test ----
const ACCENTS=[...'áàâãçéêíóôõú'];
// juste, presque (un accent près) ou faux. Pour les mots très courts, l’accent change le mot : é n’est pas e.
function comparer(v,b){const a=plat(v),c=plat(b);if(a===c)return'juste';return c.length>3&&base(a)===base(c)?'presque':'faux'}
function clavier(fs){
 let f=fs[0];fs.forEach(x=>x.addEventListener('focus',()=>f=x));
 return h('div',{className:'accents',role:'group','aria-label':'Lettres accentuées'},ACCENTS.map(c=>h('button',{type:'button',lang:'pt-PT',on:{pointerdown:e=>e.preventDefault(),click:()=>{if(f.disabled)return;const d=f.selectionStart??f.value.length;f.setRangeText(c,d,f.selectionEnd??d,'end');f.focus({preventScroll:true})}}},c)))
}
const plat=t=>t.trim().toLowerCase().replace(/\s+/g,' ').replace(/[’]/g,"'").normalize('NFC');
function serie(titre,qs,medias,opt={}){
 const box=h('div',{className:'exo'});
 const lancer=(l,refait)=>{const rates=[];let justes=0,notees=0;
  const montre=n=>{
   const q=l[n],info=h('p',{className:'verdict',role:'status'}),sait=(q.bonnes||[]).length>0,corps=[];let repondu=false;
   const suite=bouton(n+1<l.length?'Question suivante':'Terminer',()=>n+1<l.length?montre(n+1):bilan(),'plein');suite.hidden=true;
   const passer=bouton('Passer',()=>{if(sait){notees++;rates.push(q);Suivi.noter(q.cle,false)}n+1<l.length?montre(n+1):bilan()},'nu');
   const fin=(ok,presque)=>{
    repondu=true;suite.hidden=false;passer.hidden=true;if(sait){notees++;ok?justes++:rates.push(q);Suivi.noter(q.cle,ok)}
    info.replaceChildren(...!sait?['Cette question n’a pas de corrigé.']:presque?['Juste, à un accent près. On écrit : ',pt('b',{},q.bonnes.join(' … '))]:ok?['Correct.']:['La bonne réponse : ',pt('b',{},q.bonnes.join(q.saisie?' … ':' / '))],q.propose?' Ce corrigé vient de Claude, pas du CNED.':'');
    if(q.apres)info.after(pt('p',{className:'enonce'},lire(q.son,q.apres),' ',q.apres));
    suite.focus({preventScroll:true})
   };
   if(q.choix)corps.push(pt('div',{className:'choix'},q.choix.map(c=>bouton(c,e=>{const ok=(q.bonnes||[]).includes(c);[...e.currentTarget.parentNode.children].forEach((b,k)=>{b.disabled=true;if((q.bonnes||[]).includes(q.choix[k]))b.classList.add('juste')});if(sait&&!ok)e.currentTarget.classList.add('faux');fin(ok)}))));
   else if(q.mots){
    const ligne=pt('div',{className:'ligne','aria-label':'Ta phrase'}),res=pt('div',{className:'reserve','aria-label':'Mots à placer'}),pris=[];
    const ok=bouton('Vérifier',()=>{const juste=(q.bonnes||[]).includes(pris.map(k=>q.mots[k]).join(' '));[...ligne.children].forEach(b=>b.disabled=true);ok.hidden=true;if(sait)ligne.classList.add(juste?'juste':'faux');fin(juste)});
    const pose=()=>{ligne.replaceChildren(...pris.map((k,j)=>bouton(q.mots[k],()=>{pris.splice(j,1);pose()})));res.replaceChildren(...q.mots.map((m,k)=>pris.includes(k)?'':bouton(m,()=>{pris.push(k);pose()})).filter(Boolean));ok.disabled=pris.length<q.mots.length};
    pose();corps.push(ligne,res,ok)
   }else if(q.saisie){
    const fs=(q.bonnes?.length?q.bonnes:['']).map((_,k,t)=>pt('input',{autocomplete:'off',autocapitalize:'off',spellcheck:false,'aria-label':t.length>1?'Réponse '+(k+1):'Réponse'}));
    const ok=bouton('Vérifier',()=>{let juste=true,presque=false;fs.forEach((f,k)=>{f.disabled=true;const j=sait?comparer(f.value,q.bonnes[k]):'faux';if(j==='faux')juste=false;if(j==='presque')presque=true;if(sait)f.classList.add(j)});ok.hidden=touches.hidden=true;fin(juste,juste&&presque)}),touches=clavier(fs);
    fs.forEach(f=>f.onkeydown=e=>{if(e.key==='Enter'&&!repondu){e.preventDefault();ok.click()}});corps.push(...fs,touches,ok);if(n||refait)setTimeout(()=>fs[0].focus({preventScroll:true}))
   }else corps.push(pt('p',{className:'enonce'},q.texte||''));
   box.replaceChildren(h('div',{className:'barre'},h('h2',{},titre),h('span',{className:'sourd'},'Question '+(n+1)+' sur '+l.length)),q.consigne&&pt('p',{className:'sourd'},q.consigne)||'',
    ...(q.medias||[]).filter(m=>medias?.[m]).map(m=>lire(medias[m].data,'la question')),
    q.question?pt('p',{className:'enonce'},q.question):'',q.indice?pt('p',{},q.indice):'',...corps,info,h('div',{className:'barre'},suite,passer))
  };
  const bilan=()=>{
   const r=rates.length;if(l===qs)opt.fini?.({j:justes,t:notees,d:Date.now()});box.replaceChildren(h('h2',{},titre),h('p',{},justes+' sur '+notees+'. ',r?pluriel(r,'question')+' à revoir :':'Tout est juste.'),
    r?pt('ul',{className:'trouve'},rates.map(q=>h('li',{},q.question?h('span',{},q.question.replace(/____/,'…')):'',h('b',{},(q.bonnes||[]).join(' / '))))):'',
    h('div',{className:'barre'},r?bouton('Refaire ces questions',()=>lancer(rates.slice(),true),'plein'):'',bouton('Tout recommencer',()=>lancer(qs,true))));
  };
  montre(0)};
 lancer(qs);return box
}
function dernier(x,part,qs,refaire){ // dernier résultat, et reprise des questions ratées de cet exercice
 const p=h('div',{className:'barre dernier'}),dit=()=>{const v=Suivi.lire(x.id,part),l=qs.filter(q=>Suivi.rates().includes(q.cle));p.replaceChildren(...[v&&h('span',{className:'sourd'},'Dernier résultat : '+bilanDe(v)+'.'),l.length&&refaire&&bouton('Reprendre '+pluriel(l.length,'question')+(l.length>1?' ratées':' ratée'),()=>refaire(l),'nu')].filter(Boolean))};
 dit();p.dit=dit;return p
}
const questionsDuTest=(id,p)=>p.rows.map((r,k)=>{const [m,cat,def,ex]=r.text,s=situer(m,ex);return{cle:'t:'+id+':'+k,question:s?ex.slice(0,s.a)+'____'+ex.slice(s.b):'____',indice:def+(cat?' ('+cat+')':''),saisie:true,bonnes:[s?ex.slice(s.a,s.b):m],apres:ex,son:p.sounds[r.files[1]]}});
const melanger=q=>{for(let n=q.length-1;n>0;n--){const k=Math.floor(Math.random()*(n+1));[q[n],q[k]]=[q[k],q[n]]}return q};
function exercices(x){
 const zone=h('div',{},h('p',{className:'sourd'},'Chargement des exercices…'));
 Promise.all(x.exercices.map(e=>Source.json('entrainement/'+e.nom+'.json'))).then(l=>zone.replaceChildren(...l.map((d,k)=>{
  const nom=x.exercices[k].nom,part='e:'+nom,titre=l.length>1?'Exercice '+(k+1):'Exercice',qs=d.questions.map((q,n)=>({...q,cle:'e:'+nom+':'+n}));
  const bloc=h('div',{className:'bloc-exo'}),opt={fini:v=>{Suivi.poser(x.id,part,v);tete.hidden=true}},pose=(l,o)=>bloc.replaceChildren(serie(titre,l,d.medias,o),tete),tete=dernier(x,part,qs,l=>pose(l,{}));
  pose(qs,opt);return bloc
 })),e=>{zone.firstChild.textContent=e.message});
 return[zone]
}
function test(x,p){
 const bloc=h('div',{className:'bloc-exo'}),qs=questionsDuTest(x.id,p),tete=dernier(x,'test',qs,l=>bloc.replaceChildren(serie('Test',melanger(l)),tete));
 bloc.append(h('div',{className:'exo'},h('h2',{},'Test'),h('p',{},'Retrouve chaque mot de la leçon dans sa phrase, à partir de sa définition.'),bouton('Commencer le test',()=>bloc.replaceChildren(serie('Test',melanger(qs.slice()),null,{fini:v=>{Suivi.poser(x.id,'test',v);tete.hidden=true}}),tete),'plein')),tete);return[bloc]
}
// Toutes les questions ratées, leçons confondues. Une bonne réponse les retire de la liste.
async function reprendre(){
 ici=null;const id=ecran('Questions à reprendre',h('p',{className:'message'},'Chargement des questions…'));scrollTo(0,0);
 const par=new Map();for(const c of Suivi.rates()){const [t,n,k]=c.split(':');par.set(t+':'+n,[...(par.get(t+':'+n)||[]),+k])}
 const qs=[];let absents=0;
 for(const [s,ks] of par){const [t,n]=s.split(':');try{
  const src=t==='t'?questionsDuTest(n,await Source.json('vocabulaire/'+n+'.json')):(await Source.json('entrainement/'+n+'.json')).questions.map((q,k)=>({...q,cle:s+':'+k}));
  for(const k of ks)src[k]?qs.push(src[k]):Suivi.noter(s+':'+k,true)
 }catch(e){absents+=ks.length}}
 if(id!==tour)return;
 page.replaceChildren(h('div',{className:'tete-lecon'},h('h1',{},'Questions à reprendre')),absents?h('p',{className:'sourd'},pluriel(absents,'question')+' à retrouver avec du réseau.'):'',
  qs.length?h('section',{},serie('Reprise',melanger(qs))):h('p',{className:'message'},absents?'':'Rien à reprendre pour l’instant. Les questions ratées dans les exercices et les tests arrivent ici.'),h('p',{className:'fin-partie'},h('a',{href:'#/'},'Retour au programme')))
}

// ---- Recherche ----
let index=null;
function eclairer(t,q){const b=base(t),k=b.length===t.length?b.indexOf(q):-1;return k<0?[t]:[t.slice(0,k),h('mark',{},t.slice(k,k+q.length)),t.slice(k+q.length)]}
async function resultats(q){
 const net=base(q.trim()),debut=t=>(' '+t.replace(/[^\p{L}\p{N}]+/gu,' ')).includes(' '+net);if(document.activeElement!==champ)champ.value=q;
 if(ici!=='chercher'){ecran('Recherche',h('p',{className:'message'},'Recherche…'));ici='chercher';scrollTo(0,0)}
 const id=tour;if(!index)index=(await Source.json('recherche.json')).map(e=>({e,t:e.slice(3).map(z=>base(String(z)))}));
 if(id!==tour)return;
 if(net.length<2)return page.replaceChildren(h('p',{className:'message'},'Écris au moins deux lettres. La recherche couvre les mots, les phrases d’exemple, les dialogues et les règles, en portugais comme en français pour les règles.'));
 const m=[],d=[],r=[];
 for(const {e,t} of index){const k=t.findIndex(z=>z.includes(net));if(k<0)continue;
  if(e[0]==='m')m.push([t[0]===net?0:t[0].startsWith(net)?1:debut(t[0])?2:debut(t[3])?3:debut(t[2])?4:5+k,e]);else(e[0]==='d'?d:r).push([t.some(debut)?0:1,e])}
 for(const l of [m,d,r])l.sort((a,b)=>a[0]-b[0]);
 const groupe=(titre,l,f,max=40)=>{if(!l.length)return null;const ul=h('ul',{className:'trouve'},l.slice(0,max).map(z=>h('li',{},f(z[1],parId(z[1][1])))));const s=h('section',{},h('h2',{},titre),ul);if(l.length>max){const b=bouton('Voir les '+(l.length-max)+' autres',()=>{ul.append(...l.slice(max).map(z=>h('li',{},f(z[1],parId(z[1][1])))));b.remove()});s.append(b)}return s};
 const lieu=x=>h('small',{},x.l+', ',pt('i',{},x.titre));
 const tout=[groupe('Mots',m,(e,x)=>h('a',{href:vers(x,'mots/'+(e[2]+1))},pt('b',{},eclairer(e[3],net)),pt('span',{},eclairer(e[5],net)),pt('span',{},h('i',{},eclairer(e[6],net))),lieu(x))),
  groupe('Dialogues',d,(e,x)=>h('a',{href:vers(x,'video/'+e[2])},pt('span',{},eclairer(e[3],net)),lieu(x)),15),
  groupe('Règles',r,(e,x)=>h('a',{href:vers(x,'regle')},pt('span',{},eclairer(e[3],net)),e[4]?h('small',{},eclairer(e[4],net),h('br')):null,lieu(x)),15)].filter(Boolean);
 page.replaceChildren(...tout.length?tout:[h('p',{className:'message'},'Aucun résultat pour « '+q.trim()+' ». Essaie le début du mot, sans la terminaison.')])
}
let attente;champ.oninput=()=>{clearTimeout(attente);attente=setTimeout(()=>{const u='#/chercher/'+encodeURIComponent(champ.value);if(location.hash.startsWith('#/chercher')){history.replaceState(null,'',u);aller()}else if(champ.value.trim())location.hash=u},180)};
chercher.onsubmit=e=>{e.preventDefault();clearTimeout(attente);const u='#/chercher/'+encodeURIComponent(champ.value);if(location.hash===u)aller();else location.hash=u;champ.blur()};

// ---- Réglages ----
async function reglages(){
 ici=null;const id=ecran('Réglages',h('div',{className:'tete-lecon'},h('h1',{},'Réglages')));scrollTo(0,0);
 if(Source.local)return page.append(h('p',{},'Cette version lit le dossier de ton ordinateur. Elle marche sans réseau et sans jeton.'));
 for(const l of Object.keys(som.niveaux)){
  const ps=Source.liste(l),manque=await Source.manquants(ps);if(id!==tour)return;
  const p=h('p',{}),bar=h('progress',{max:manque.length||1,value:0,hidden:true});
  const fait=()=>{p.textContent='Tout le '+l+' est gardé sur cet appareil et s’ouvre sans réseau.';go.hidden=bar.hidden=true};
  const go=bouton('Garder le '+l+' sur cet appareil',async()=>{go.disabled=true;bar.hidden=false;try{await Source.garder(manque,n=>{bar.value=n;p.textContent=n+' fichiers sur '+manque.length});fait()}catch(e){p.textContent=e.message+' Ce qui est déjà gardé le reste.';go.disabled=false}});
  page.append(h('div',{className:'reglage'},h('h2',{},l+' sans réseau'),p,bar,go));
  manque.length?p.textContent='Reste à télécharger : '+mo(Source.poids(manque))+', vidéos comprises. Les leçons déjà ouvertes sont gardées automatiquement.':fait()
 }
 page.append(h('div',{className:'reglage'},h('h2',{},'Connexion'),h('p',{},Source.jeton?'Cet appareil est connecté à portugues-private.':'Cet appareil n’est pas connecté : seul le contenu déjà gardé s’ouvre.'),
  h('p',{},'Se déconnecter efface aussi le cours gardé sur cet appareil. Ton suivi reste.'),bouton(Source.jeton?'Se déconnecter et effacer':'Effacer et connecter',async()=>{await Source.quitter();som=index=null;location.hash='#/';connexion()})))
}

async function demarrer(){
 try{som=await Source.ouvrir();index=null;ici=null;chercher.hidden=document.querySelector('#reglages').hidden=false;await aller()}catch(e){echec(e)}
}
addEventListener('hashchange',aller);
if(!Source.local&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
demarrer();
