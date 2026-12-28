'use strict';
// Garde le site lui-même (jamais le contenu privé) pour l’ouvrir sans réseau.
const NOM='site-2',PAGES=['./','style.css','source.js','app.js','icone.svg','manifest.webmanifest',...['alegreya-latin-400-normal','alegreya-latin-400-italic','alegreya-latin-700-normal','alegreya-sans-latin-400-normal','alegreya-sans-latin-700-normal'].map(f=>'polices/'+f+'.woff2')];
self.addEventListener('install',e=>e.waitUntil(caches.open(NOM).then(c=>c.addAll(PAGES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(n=>n.startsWith('site-')&&n!==NOM).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith((async()=>{
  const c=await caches.open(NOM);
  try{const r=await fetch(e.request,{cache:'no-cache'});if(r.ok)await c.put(e.request,r.clone());return r}
  catch(x){const r=await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'&&await c.match('./'));if(r)return r;throw x}
 })());
});
