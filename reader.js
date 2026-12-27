'use strict';
const v=document.querySelector('#view'),s=document.querySelector('#status'),exit=document.querySelector('#exit');
const local=window.LOCAL===true;let activePack=null;let actes={};let token='',levels={},cards={},urls=[],rev=0;
function clear(){rev++;activePack=null;v.replaceChildren();s.textContent='';urls.forEach(x=>URL.revokeObjectURL(x));urls=[]}
function el(tag,text,parent=v,cls=''){let e=document.createElement(tag);e.className=cls;e.textContent=text;parent.append(e);return e}
function btn(label,fn,parent=v,cls=''){let e=el('button',label,parent,cls);e.onclick=fn;return e}
function link(text,url){if(new URL(url).origin!=='https://apprendre.jeveuxparler.cned.fr')return;let a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer'}
async function read(path){
 if(local)return window.LIRE(path);
 const r=await fetch('https://api.github.com/repos/tbrapor-arch/portugues-private/contents/'+path.split('/').map(encodeURIComponent).join('/')+'?ref=main',{headers:{Accept:'application/vnd.github.raw+json',Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'});
 if(!r.ok)throw Error(r.status===404?'Fichier absent ou dépôt inaccessible.':'GitHub · erreur '+r.status);return r
}
async function open_(){
 const [a,b,c]=await Promise.all(['B1.json','B2.json','fiches.json'].map(async p=>(await read(p)).json()));
 levels={B1:a,B2:b};cards=c;
 try{actes=await (await read('activites.json')).json()}catch{actes={}}
 home('B1')
}
function login(){clear();exit.hidden=true;let box=el('article','');el('small','PORTUGAL   /   B1 + B2',box);el('h1','Mon parcours',box);el('p','Utilise un jeton GitHub limité à portugues-private, avec Contents en lecture seule. Il reste en mémoire jusqu’à la déconnexion ou au rechargement.',box);
 let field=el('input','',box);field.type='password';field.placeholder='Jeton GitHub';field.autocomplete='off';field.setAttribute('aria-label',field.placeholder);
 let go=btn('Ouvrir mon parcours',async()=>{if(!field.value.trim())return;token=field.value.trim();field.value='';go.disabled=true;s.textContent='Chargement…';
 try{await open_();exit.hidden=false}
 catch(e){token='';s.textContent=e.message;go.disabled=false}},box,'blue');field.onkeydown=e=>{if(e.key==='Enter')go.click()}}
exit.onclick=()=>{token='';levels={};cards={};actes={};login()};
function home(l,opened){clear();el('h1','Programme complet');for(let k of Object.keys(levels))btn(k,()=>home(k),v,k===l?'blue':'');let last,box;
 levels[l].forEach((row,i)=>{let n=row.name.split('.')[0];if(last!==n){last=n;box=el('details','');box.open=opened===n;el('summary',row.module||'Module '+n,box)}
 btn(row.name,()=>lesson(l,i),box,'row')})}
function lesson(l,i){clear();let item=levels[l][i],key=l+'-'+i;btn('‹ '+l,()=>home(l,item.name.split('.')[0]));el('h1',item.name);link('Cours en ligne ↗',item.lesson);
 if(item.vocabulary)btn('Ouvrir les fiches avec audio',async()=>{
 const id=rev;s.textContent='Chargement des fiches…';
 try{
  const pack=await (await read('vocabulaire/'+key+'.json')).json();
  if(id!==rev)return;
  if(pack.id!==key||!pack.rows?.length||!pack.sounds)throw Error('Lot incomplet.');
  drawPack(l,i,pack,0)
 }catch(e){if(id===rev)s.textContent='Fiches audio indisponibles. '+e.message}
},v,'blue');
 if(cards[key])btn('Vocabulaire · '+cards[key].length+' fiches',()=>card(l,i,0),v,'blue');
 const act=actes[key]||{};
 if(act.regle)btn('Règle de grammaire',()=>regle(l,i),v,'blue');
 (act.exercices||[]).forEach((x,k,all)=>btn('Exercice'+(all.length>1?' '+(k+1):'')+' · '+x.questions+' question'+(x.questions>1?'s':''),()=>exercice(l,i,x),v,'blue'));
 if(act.test)btn('Test récapitulatif · '+act.test+' mots',()=>test(l,i),v,'blue');
 if(!item.media.length&&!act.regle)el('p','Grammaire · contenu disponible sur le site du cours.');
 item.media.forEach(m=>{let box=el('article',''),name=decodeURIComponent(new URL(m.url).pathname.split('/').pop()),video=name.endsWith('.mp4');el('b',m.label+' ',box);
 let play=btn(local?'Lire':'Lire depuis le dépôt privé',async()=>{let id=rev;play.disabled=true;try{
 if(local){let p=el(video?'video':'audio','',box);p.controls=true;p.src='../medias/'+name;p.onerror=()=>{s.textContent='Fichier absent du dossier medias.'};if(video)texteVideo(l,i,p,box);play.remove();p.play().catch(()=>{});return}
 let blob=await (await read('medias/'+name)).blob();if(id!==rev)return;
 let url=URL.createObjectURL(new Blob([blob],{type:video?'video/mp4':''}));urls.push(url);let player=el(video?'video':'audio','',box);player.controls=true;player.src=url;player.onerror=()=>{if(id===rev)s.textContent='Format non lisible.'};if(video)texteVideo(l,i,player,box);play.remove();player.play().catch(()=>{})}
 catch(e){if(id===rev){s.textContent=e.message+' Le lien CNED nécessite un accès actif.';play.disabled=false}}},box);
 link('Source CNED ↗',m.url);box.append(v.lastChild)})}
function card(l,i,n){clear();let set=cards[l+'-'+i],a=set[n];btn('‹ Revenir à la leçon',()=>lesson(l,i));el('b',(n+1)+' / '+set.length);let bar=el('progress','');bar.max=set.length;bar.value=n+1;el('h1','Révisez le vocabulaire');let box=el('article','');box.lang='pt-PT';el('h2',a[0],box);el('em',a[1],box);el('p',a[2],box);el('hr','',box);el('small','Exemple',box);el('p',a[3],box);
 if(n)btn('Précédent',()=>card(l,i,n-1));btn(n+1===set.length?'Terminer':'Continuer',()=>n+1===set.length?lesson(l,i):card(l,i,n+1),v,'blue')}
function drawPack(l,i,p,n){
 clear();activePack=p;
 const row=p.rows[n],size=p.rows.length;
 btn('‹ Revenir à la leçon',()=>lesson(l,i));el('b',(n+1)+' / '+size);
 let bar=el('progress','');bar.max=size;bar.value=n+1;
 el('h1','Révisez le vocabulaire');let box=el('article','');box.lang='pt-PT';
 function audio(k){
  const b=atob(p.sounds[row.files[k]]),bytes=Uint8Array.from(b,c=>c.charCodeAt(0));
  const mime=b.startsWith('OggS')?'audio/ogg':b.startsWith('RIFF')?'audio/wav':b.slice(4,8)==='ftyp'?'audio/mp4':b.startsWith('fLaC')?'audio/flac':b.startsWith('\x1aE')?'audio/webm':(bytes[1]&246)===240&&bytes[0]===255?'audio/aac':'audio/mpeg';
  const player=el('audio','',box),url=URL.createObjectURL(new Blob([bytes],{type:mime}));
  urls.push(url);player.controls=true;player.src=url;
  player.onerror=()=>{if(activePack===p&&player.isConnected)s.textContent='Format non lisible sur cet appareil.'};
  player.onplay=()=>box.querySelectorAll('audio').forEach(x=>{if(x!==player)x.pause()})
 }
 el('h2',row.text[0],box);el('em',row.text[1],box);audio(0);el('p',row.text[2],box);el('hr','',box);el('small','Exemple',box);el('p',row.text[3],box);audio(1);
 if(n)btn('Précédent',()=>drawPack(l,i,p,n-1));
 btn(n+1===size?'Terminer':'Continuer',()=>n+1===size?lesson(l,i):drawPack(l,i,p,n+1),v,'blue')
}
async function charger(path,texte,suite){
 const id=rev;s.textContent=texte;
 try{const d=await (await read(path)).json();if(id===rev){s.textContent='';suite(d)}}
 catch(e){if(id===rev)s.textContent=e.message}
}
let fr=false;
function regle(l,i){charger('regles/'+l+'-'+i+'.json','Chargement de la règle…',b=>drawRegle(l,i,b))}
function drawRegle(l,i,blocs){
 clear();btn('‹ Revenir à la leçon',()=>lesson(l,i));
 const box=el('article','',v,'regle'),b=btn('',()=>{fr=!fr;etat()},v);v.insertBefore(b,box);
 const etat=()=>{b.textContent=fr?'Masquer le français':'Afficher le français';b.setAttribute('aria-pressed',fr);box.classList.toggle('fr',fr)};
 for(const x of blocs){
  if(x.t==='table'){
   const w=el('div','',box,'defile'),t=el('table','',w);t.lang='pt-PT';
   for(const r of x.lignes){const tr=el('tr','',t);for(const [txt,h,c] of r){const td=el('td',txt,tr);if(h>1)td.rowSpan=h;if(c>1)td.colSpan=c}}
  }else el(x.t==='h'?'h1':x.t==='l'?'h3':'p',x.pt,box).lang='pt-PT';
  if(x.fr)el('p',x.fr,box,'trad').lang='fr';
 }
 el('small','Traductions automatiques du CNED (Google), parfois approximatives.',box);etat();
}
function exercice(l,i,x){charger('entrainement/'+x.nom+'.json','Chargement de l’exercice…',d=>drawExo(l,i,d,0))}
// Test recréé depuis les fiches : phrase d’exemple à trou, définition en indice.
const base=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function trou(mot,phrase){
 const jetons=[...phrase.matchAll(/[\p{L}\p{M}-]+/gu)],w=mot.split(/[\s….]+/).filter(Boolean);
 const pres=(a,b)=>{a=base(a);b=base(b);const n=Math.max(Math.min(3,a.length),Math.ceil(a.length*.6));return a===b||(a.length>2&&b.slice(0,n)===a.slice(0,n))};
 let best=null;
 for(let k=0;k+w.length<=jetons.length;k++){
  const ok=w.filter((x,j)=>pres(x,jetons[k+j][0])).length;
  if(ok>w.length*.6&&(!best||ok>best.ok)){const f=jetons[k+w.length-1];best={ok,a:jetons[k].index,b:f.index+f[0].length}}
 }
 return best&&{question:phrase.slice(0,best.a)+'____'+phrase.slice(best.b),bonne:phrase.slice(best.a,best.b)};
}
function test(l,i){charger('vocabulaire/'+l+'-'+i+'.json','Chargement du test…',p=>{
 const questions=p.rows.map(r=>{const [mot,cat,def,ex]=r.text,t=trou(mot,ex);
  return {consigne:'Écrivez la bonne réponse.',question:t?t.question:'____',indice:def+(cat?' ('+cat+')':''),saisie:true,bonnes:t?[t.bonne]:[mot],apres:t?ex:mot+' · '+ex,sons:r.files.map(f=>p.sounds[f]).filter(Boolean)}});
 for(let n=questions.length-1;n>0;n--){const k=Math.floor(Math.random()*(n+1));[questions[n],questions[k]]=[questions[k],questions[n]]}
 drawExo(l,i,{questions,medias:{}},0)
})}
function son(b64,type,box){
 const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:type||'audio/mpeg'}));urls.push(url);
 const e=el(type?.startsWith('image/')?'img':'audio','',box);if(e.tagName==='IMG')e.alt='';else e.controls=true;e.src=url
}
function drawExo(l,i,d,n){
 clear();const q=d.questions[n],size=d.questions.length;
 btn('‹ Revenir à la leçon',()=>lesson(l,i));el('b',(n+1)+' / '+size);
 const box=el('article','');box.lang='pt-PT';
 for(const m of q.medias||[])if(d.medias[m])son(d.medias[m].data,d.medias[m].type,box);
 const info=el('p','');info.setAttribute('role','status');
 const sait=(q.bonnes||[]).length>0;
 const fin=ok=>{
  info.textContent=!sait?'Pas de corrigé pour cette question.':(ok?'Correct.':'La bonne réponse est : '+q.bonnes.join(' · '))+(q.propose?' (réponse proposée par Claude, sans corrigé du CNED)':'');
  if(q.apres){el('p',q.apres,box);(q.sons||[]).forEach(x=>son(x,'',box))}
 };
 if(q.texte!==undefined)el('p',q.texte,box,'brut');
 else{
  if(q.consigne)el('small',q.consigne,box);if(q.question)el('h2',q.question,box);if(q.indice)el('p','Indice : '+q.indice,box);
  if(q.choix){
   const tous=q.choix.map(c=>btn(c,()=>{
    const ok=q.bonnes.includes(c);
    tous.forEach((b,k)=>{b.disabled=true;if(q.bonnes.includes(q.choix[k]))b.classList.add('juste');else if(sait&&q.choix[k]===c)b.classList.add('faux')});fin(ok)
   },box,'choix'));
  }else if(q.mots){
   const ligne=el('p','',box,'ligne'),pris=[];ligne.setAttribute('aria-label','Ta phrase');
   const reserve=el('div','',box);
   const dessine=()=>{
    ligne.replaceChildren();reserve.replaceChildren();
    if(!pris.length)ligne.textContent='Choisis les mots dans l’ordre.';
    pris.forEach((k,j)=>btn(q.mots[k],()=>{pris.splice(j,1);dessine()},ligne));
    q.mots.forEach((m,k)=>{if(!pris.includes(k))btn(m,()=>{pris.push(k);dessine()},reserve)});
    go.disabled=pris.length<q.mots.length
   };
   const go=btn('Vérifier',()=>{
    const dit=pris.map(k=>q.mots[k]).join(' '),ok=q.bonnes.includes(dit);
    [...ligne.children].forEach(b=>b.disabled=true);go.disabled=true;if(sait)ligne.classList.add(ok?'juste':'faux');fin(ok)
   },box,'blue');dessine();
  }else{
   const champs=(q.bonnes.length?q.bonnes:['']).map((_,k)=>{const f=el('input','',box);f.autocomplete='off';f.autocapitalize='off';f.spellcheck=false;f.setAttribute('aria-label','Réponse '+(k+1));return f});
   const plat=t=>t.trim().toLowerCase().replace(/\s+/g,' ').normalize('NFC');
   const go=btn('Vérifier',()=>{
    go.disabled=true;let ok=true;
    champs.forEach((f,k)=>{f.disabled=true;const j=sait&&plat(f.value)===plat(q.bonnes[k]);if(!j)ok=false;if(sait)f.classList.add(j?'juste':'faux')});fin(ok)
   },box,'blue');
   champs.forEach(f=>f.onkeydown=e=>{if(e.key==='Enter'&&!go.disabled)go.click()});champs[0].focus();
  }
 }
 if(n)btn('Précédent',()=>drawExo(l,i,d,n-1));
 btn(n+1===size?'Terminer':'Continuer',()=>n+1===size?lesson(l,i):drawExo(l,i,d,n+1),v,'blue')
}
// Répliques sous la vidéo : la réplique en cours, et tout le texte sur demande.
async function texteVideo(l,i,video,box){
 if(!actes[l+'-'+i]?.soustitres)return;
 let d;const id=rev;try{d=await (await read('soustitres/'+l+'-'+i+'.json')).json()}catch{return}
 if(id!==rev)return;
 const vu=el('p','',box,'replique');vu.lang='pt-PT';
 const tout=btn('Afficher tout le texte',()=>{liste.hidden=!liste.hidden;tout.textContent=liste.hidden?'Afficher tout le texte':'Masquer le texte'},box);
 const liste=el('div','',box,'texte');liste.hidden=true;liste.lang='pt-PT';
 const lignes=d.cues.map(c=>c.x?btn(c.x,()=>{video.currentTime=c.t+.05;video.play().catch(()=>{})},liste):null);
 const suit=()=>{let k=-1;d.cues.forEach((c,n)=>{if(c.t<=video.currentTime)k=n});vu.textContent=k<0?'':d.cues[k].x;lignes.forEach((b,n)=>b&&b.classList.toggle('en-cours',n===k))};
 video.addEventListener('timeupdate',suit);video.addEventListener('seeked',suit);suit()
}
if(local)open_().catch(e=>{s.textContent=e.message});else login();
