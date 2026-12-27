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
 (act.exercices||[]).forEach((x,k,all)=>btn((x.test?'Test récapitulatif':'Exercice'+(all.filter(y=>!y.test).length>1?' '+(k+1):''))+' · '+x.questions+' question'+(x.questions>1?'s':''),()=>exercice(l,i,x),v,'blue'));
 if(!item.media.length&&!act.regle)el('p','Grammaire · contenu disponible sur le site du cours.');
 item.media.forEach(m=>{let box=el('article',''),name=decodeURIComponent(new URL(m.url).pathname.split('/').pop()),video=name.endsWith('.mp4');el('b',m.label+' ',box);
 let play=btn(local?'Lire':'Lire depuis le dépôt privé',async()=>{let id=rev;play.disabled=true;try{
 if(local){let p=el(video?'video':'audio','',box);p.controls=true;p.src='../medias/'+name;p.onerror=()=>{s.textContent='Fichier absent du dossier medias.'};play.remove();p.play().catch(()=>{});return}
 let blob=await (await read('medias/'+name)).blob();if(id!==rev)return;
 let url=URL.createObjectURL(new Blob([blob],{type:video?'video/mp4':''}));urls.push(url);let player=el(video?'video':'audio','',box);player.controls=true;player.src=url;player.onerror=()=>{if(id===rev)s.textContent='Format non lisible.'};play.remove();player.play().catch(()=>{})}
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
function drawExo(l,i,d,n){
 clear();const q=d.questions[n],size=d.questions.length;
 btn('‹ Revenir à la leçon',()=>lesson(l,i));el('b',(n+1)+' / '+size);
 const box=el('article','');box.lang='pt-PT';
 for(const m of q.medias||[]){
  const f=d.medias[m];if(!f)continue;
  const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))],{type:f.type}));urls.push(url);
  if(f.type.startsWith('image/')){const g=el('img','',box);g.src=url;g.alt=''}else{const a=el('audio','',box);a.controls=true;a.src=url}
 }
 if(q.choix){
  if(q.consigne)el('small',q.consigne,box);el('h2',q.question,box);
  const info=el('p','');info.setAttribute('role','status');
  const tous=q.choix.map(c=>btn(c,()=>{
   tous.forEach((b,k)=>{b.disabled=true;if(q.bonnes.includes(q.choix[k]))b.classList.add('juste')});
   const ok=q.bonnes.includes(c);if(!ok)tous[q.choix.indexOf(c)].classList.add('faux');
   info.textContent=ok?'Correct.':'La bonne réponse est : '+q.bonnes.join(' · ');
  },box,'choix'));
 }else{const p=el('p','',box);p.textContent=q.texte;p.className='brut'}
 if(n)btn('Précédent',()=>drawExo(l,i,d,n-1));
 btn(n+1===size?'Terminer':'Continuer',()=>n+1===size?lesson(l,i):drawExo(l,i,d,n+1),v,'blue')
}
if(local)open_().catch(e=>{s.textContent=e.message});else login();
