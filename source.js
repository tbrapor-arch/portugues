'use strict';
// Accès au contenu. Trois provenances, une seule interface :
//  - le dépôt privé, avec un jeton en lecture seule ;
//  - la copie gardée sur l’appareil, qui sert aussi sans réseau ;
//  - le dossier hors ligne (window.LOCAL), sans jeton.
const Source=(()=>{
 const DEPOT='https://api.github.com/repos/tbrapor-arch/portugues-private/contents/',CACHE='contenu-1',CLE='portugues.jeton';
 const local=window.LOCAL===true,urls=new Map();
 let jeton='',sommaire=null;
 try{jeton=localStorage.getItem(CLE)||''}catch{}
 const cle=p=>new URL('./_contenu/'+p+'?h='+(sommaire?.fichiers[p]?.[0]||''),location.href).href;
 const boite=()=>caches.open(CACHE);
 class Refus extends Error{}
 async function reseau(p){
  if(!jeton)throw new Refus('Cet appareil n’est pas connecté au contenu.');
  let r;
  try{r=await fetch(DEPOT+p.split('/').map(encodeURIComponent).join('/')+'?ref=main',{headers:{Accept:'application/vnd.github.raw+json',Authorization:'Bearer '+jeton},cache:'no-store',credentials:'omit',redirect:'error'})}
  catch{throw Error('Pas de réseau, et cette partie n’est pas encore gardée sur cet appareil.')}
  if(r.status===401)throw new Refus('Le jeton a expiré ou a été révoqué.');
  if(r.status===403||r.status===404)throw Error('Contenu inaccessible : le jeton doit donner la lecture de portugues-private.');
  if(!r.ok)throw Error('GitHub ne répond pas (erreur '+r.status+'). Réessaie dans un instant.');
  return r;
 }
 async function lire(p){
  const c=await boite(),k=cle(p),deja=await c.match(k);if(deja)return deja;
  const r=await reseau(p),copie=new Response(await r.blob());
  try{for(const x of await c.keys(k,{ignoreSearch:true}))await c.delete(x);await c.put(k,copie.clone())}catch{} // stockage plein : on lit quand même
  return copie;
 }
 return{
  local,Refus,
  get jeton(){return!!jeton},
  async ouvrir(){
   if(local)return sommaire=await window.LIRE('sommaire.json');
   const c=await boite(),k=new URL('./_contenu/sommaire.json',location.href).href;let refus;
   if(jeton)try{const t=await(await reseau('sommaire.json')).text();sommaire=JSON.parse(t);try{await c.put(k,new Response(t))}catch{}return sommaire}catch(e){refus=e}
   const r=await c.match(k);if(!r)throw refus||new Refus('');
   return sommaire=await r.json();
  },
  async connecter(t,rester){
   jeton=t;try{await reseau('sommaire.json');rester?localStorage.setItem(CLE,t):localStorage.removeItem(CLE)}catch(e){jeton='';throw e}
  },
  async quitter(){jeton='';sommaire=null;urls.forEach(u=>URL.revokeObjectURL(u));urls.clear();try{localStorage.removeItem(CLE);await caches.delete(CACHE)}catch{}},
  json:async p=>local?window.LIRE(p):(await lire(p)).json(),
  async media(p){
   if(local)return'../'+p;
   if(!urls.has(p))urls.set(p,URL.createObjectURL(new Blob([await(await lire(p)).blob()],{type:'video/mp4'})));
   return urls.get(p);
  },
  liste:l=>Object.keys(sommaire.fichiers).filter(p=>p==='recherche.json'||p.split('/').pop().startsWith(l+'-')||p.includes('_'+l+'_')),
  poids:ps=>ps.reduce((n,p)=>n+sommaire.fichiers[p][1],0),
  async manquants(ps){const c=await boite(),l=new Set((await c.keys()).map(r=>r.url));return ps.filter(p=>!l.has(cle(p)))},
  async garder(ps,avance){
   try{await navigator.storage?.persist?.()}catch{}
   let n=0;const c=await boite();
   for(const p of ps){await lire(p);if(!await c.match(cle(p)))throw Error('Il n’y a plus assez de place sur cet appareil.');avance(++n)}
  }
 };
})();
