'use strict';
const VERSION='051';
const SCOPE=self.registration.scope;
const PREFIX='trainlogplus-pwa:'+SCOPE+':';
const CACHE=PREFIX+VERSION;
const INDEX=new URL('index.html',SCOPE).href;
const FILES=['./','./index.html','./app.js?v=051','./db.js?v=051','./manifest.json','./icon-192.png','./icon-192.png?v=051','./icon-512.png'].map(p=>new URL(p,SCOPE).href);
const APP=new URL('app.js?v=051',SCOPE).href;
// An incomplete deployment must not replace the last working offline version.
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  try{
   const cache=await caches.open(CACHE);
   await cache.addAll(FILES.map(url=>new Request(url,{cache:'reload'})));
   const index=await cache.match(INDEX),app=await cache.match(APP);
   if(!index||!app||!(await index.text()).includes('app.js?v=051')||!(await app.text()).includes('const APP_VERSION=\'0.5.1\''))throw new Error('Incomplete TrainLog+ release');
   // Do not force activation while an existing version is in use.
  }catch(error){await caches.delete(CACHE);throw error}
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  // Scope-specific cache cleanup; never touch IndexedDB or other repositories.
  const names=await caches.keys();
  await Promise.all(names.filter(n=>n.startsWith(PREFIX)&&n!==CACHE).map(n=>caches.delete(n)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);
 const isHome=req.mode==='navigate'&&(url.origin+url.pathname===SCOPE||url.origin+url.pathname===INDEX);
 if(!isHome&&!FILES.includes(url.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const cached=await cache.match(isHome?INDEX:req);
  return cached||fetch(req);
 })());
});
