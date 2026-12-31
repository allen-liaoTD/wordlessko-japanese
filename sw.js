/* 放到桌面用的 Service Worker。一律先抓網路最新版（network-first），沒有網路才用上次存的，所以遊戲更新不會被卡住。
   只管自己網域的網頁、程式、資料和圖示；雲端（Supabase）、聲音檔和寫入請求完全不經手。 */
const C='wk-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);
  if(q.method!=='GET'||u.origin!==location.origin||q.headers.has('range')||!(q.mode==='navigate'||/\.(js|css|json|png|svg|webmanifest)$/.test(u.pathname)))return;
  const key=u.origin+u.pathname;   // 帶不同參數的同一個檔只存一份
  e.respondWith(fetch(q).then(r=>{if(r.status===200&&r.type==='basic'){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(key,c)).catch(()=>{}))}return r},
    async err=>{const hit=await caches.match(key);if(hit)return hit;throw err}));
});
