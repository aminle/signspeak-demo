const CACHE='signspeak-shell-v5-message';
const VERSION='20261208-message';
const SHELL=['./','./index.html','./style.css','./app.mjs','./engine.mjs','./hand-preview.mjs','./message-builder.mjs','./references.mjs','./references.json','./classifier.mjs','./features.mjs','./vocabulary.mjs','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./README.md',...['style.css','app.mjs','engine.mjs','hand-preview.mjs','message-builder.mjs','references.mjs','references.json','features.mjs','classifier.mjs','vocabulary.mjs'].map(name=>`./${name}?v=${VERSION}`)];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('signspeak-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  const url=new URL(event.request.url),base=new URL('./',self.location.href);
  if(!SHELL.some(path=>new URL(path,base).href===url.href))return;
  event.respondWith(fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}return response;}).catch(()=>caches.match(event.request)));
});
