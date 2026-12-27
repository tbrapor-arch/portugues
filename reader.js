'use strict';
const v=document.querySelector('#view'),s=document.querySelector('#status'),exit=document.querySelector('#exit');
let activePack=null;let token='',levels={},cards={},urls=[],rev=0;
function clear(){rev++;activePack=null;v.replaceChildren();s.textContent='';urls.forEach(x=>URL.revokeObjectURL(x));urls=[]}
function el(tag,text,parent=v,cls=''){let e=document.createElement(tag);e.className=cls;e.textContent=text;parent.append(e);return e}
function btn(label,fn,parent=v,cls=''){let e=el('button',label,parent,cls);e.onclick=fn;return e}
function link(text,url){if(new URL(url).origin!=='https://apprendre.jeveuxparler.cned.fr')return;let a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer'}
async function read(path){
 const r=await fetch('https://api.github.com/repos/tbrapor-arch/portugues-private/contents/'+path.split('/').map(encodeURIComponent).join('/')+'?ref=main',{headers:{Accept:'application/vnd.github.raw+json',Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'});
 if(!r.ok)throw Error(r.status===404?'Fichier absent ou dépôt inaccessible.':'GitHub · erreur '+r.status);return r
}
function login(){clear();exit.hidden=true;let box=el('article','');el('small','PORTUGAL   /   B1 + B2',box);el('h1','Mon parcours',box);el('p','Utilise un jeton GitHub limité à portugues-private, avec Contents en lecture seule. Il reste en mémoire jusqu’à la déconnexion ou au rechargement.',box);
 let field=el('input','',box);field.type='password';field.placeholder='Jeton GitHub';field.autocomplete='off';field.setAttribute('aria-label',field.placeholder);
 let go=btn('Ouvrir mon parcours',async()=>{if(!field.value.trim())return;token=field.value.trim();field.value='';go.disabled=true;s.textContent='Chargement…';
 try{let [a,b,c]=await Promise.all(['B1.json','B2.json','fiches.json'].map(async path=>(await read(path)).json()));levels={B1:a,B2:b};cards=c;exit.hidden=false;home('B1')}
 catch(e){token='';s.textContent=e.message;go.disabled=false}},box,'blue');field.onkeydown=e=>{if(e.key==='Enter')go.click()}}
exit.onclick=()=>{token='';levels={};cards={};login()};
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
 if(!item.media.length)el('p','Grammaire · contenu disponible sur le site du cours.');
 item.media.forEach(m=>{let box=el('article',''),name=decodeURIComponent(new URL(m.url).pathname.split('/').pop()),video=name.endsWith('.mp4');el('b',m.label+' ',box);
 let play=btn('Lire depuis le dépôt privé',async()=>{let id=rev;play.disabled=true;try{let blob=await (await read('medias/'+name)).blob();if(id!==rev)return;
 let url=URL.createObjectURL(new Blob([blob],{type:video?'video/mp4':''}));urls.push(url);let player=el(video?'video':'audio','',box);player.controls=true;player.src=url;player.onerror=()=>{if(id===rev)s.textContent='Format non lisible.'};play.remove();player.play().catch(()=>{})}
 catch(e){if(id===rev){s.textContent=e.message+' Le lien CNED nécessite un accès actif.';play.disabled=false}}},box);
 link('Source CNED ↗',m.url);box.append(v.lastChild)})}
function card(l,i,n){clear();let set=cards[l+'-'+i],a=set[n];btn('‹ Revenir à la leçon',()=>lesson(l,i));el('b',(n+1)+' / '+set.length);let bar=el('progress','');bar.max=set.length;bar.value=n+1;el('h1','Révisez le vocabulaire');let box=el('article','');box.lang='pt-PT';el('h2',a[0],box);el('em',a[1],box);el('p',a[2],box);el('hr','',box);el('small','Exemple',box);el('p',a[3],box);
 if(n)btn('Précédent',()=>card(l,i,n-1));btn(n+1===set.length?'Terminer':'Continuer',()=>n+1===set.length?lesson(l,i):card(l,i,n+1),v,'blue')}
login();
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
