/* 放到桌面：註冊 sw.js、遊戲裡的「放到桌面」按鈕和教學。英日兩版完全相同。已經從桌面打開就不顯示按鈕。 */
(()=>{
  const H=location.hostname;
  if('serviceWorker' in navigator&&(/(^|\.)wordlessko\.com$/.test(H)||H==='localhost'))addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
  const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),android=/Android/.test(ua),
    inApp=/Instagram|FBAN|FBAV|FB_IAB|Line\/|Barcelona|MicroMessenger|; wv\)/.test(ua),
    standalone=()=>matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true;
  let ev=null,done=false;
  const show=()=>!standalone()&&!done&&!!(ev||ios||android);
  const refresh=()=>document.querySelectorAll('[data-pwa]').forEach(b=>{b.hidden=!show()});
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;done=false;refresh()});
  addEventListener('appinstalled',()=>{done=true;ev=null;refresh()});

  const css=document.createElement('style');
  css.textContent=`.home .pwaRow{position:absolute;left:10px;top:calc(env(safe-area-inset-top) + 98px);z-index:4;margin:0}
.home button.pwaBtn{min-height:40px;padding:4px 12px;font-size:13px;font-weight:700;border-radius:999px;border:2px solid #ffd84d;background:#fff;color:#2a1a10;box-shadow:0 3px 10px #0005}.home button.pwaBtn[hidden]{display:none}
.pwaDlg{border:0;border-radius:18px;padding:18px;max-width:min(340px,calc(100vw - 32px));background:var(--bg,#fff);color:var(--ink,#222);box-shadow:0 12px 40px #0006}.pwaDlg::backdrop{background:#0008}
.pwaDlg h3{margin:0 0 10px;font-size:18px}.pwaDlg ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}.pwaDlg li{display:flex;gap:10px;align-items:center}.pwaDlg li svg{flex:0 0 36px;width:36px;height:36px;color:#0a7aff}
.pwaDlg p{margin:12px 0 0;font-size:13px;opacity:.85}.pwaDlg .pwaAct{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}.pwaDlg button{min-height:44px;padding:4px 18px}`;
  document.head.append(css);
  const ico=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
    SHARE=ico('<path d="M12 15V3m0 0L8 7m4-4 4 4"/><path d="M7 10H5v11h14V10h-2"/>'),PLUS=ico('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
    DOTS=ico('<circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/>');
  const step=(i,t)=>`<li>${i}<span>${t}</span></li>`;
  function guide(){
    let h,extra='';
    if(inApp){h=`<p style="margin:0">你現在用的是 App 內建瀏覽器（例如 IG、LINE），不能放到桌面。</p><ol style="margin-top:10px">${step(DOTS,'點右上角「⋯」')}${step(ico('<circle cx="12" cy="12" r="9"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>'),`選「用 ${ios?'Safari':'Chrome'} 開啟」，再按一次「放到桌面」`)}</ol>`;extra='<button type="button" data-pwa-copy>複製網址</button>'}
    else if(ios)h=`<ol>${step(SHARE,'1. 點瀏覽器的「分享」鈕（在畫面下方或網址列旁；找不到先點「⋯」）')}${step(PLUS,'2. 往下滑，點「加入主畫面」')}</ol><p>⚠️ iPhone 桌面版的紀錄和瀏覽器分開，第一次打開像新玩家。想保留進度：先在「我的資料」用 Email 登入存雲端，桌面版再用同一個 Email 登入。</p>`;
    else h=`<ol>${step(DOTS,'1. 點瀏覽器右上角「⋮」')}${step(PLUS,'2. 點「加到主畫面」或「安裝應用程式」')}</ol>`;
    let d=document.querySelector('.pwaDlg');if(d)d.remove();d=document.createElement('dialog');d.className='pwaDlg';d.setAttribute('aria-label','放到桌面');
    d.innerHTML=`<h3>📲 放到桌面</h3>${h}<div class="pwaAct">${extra}<button type="button" data-pwa-close class="pri">知道了</button></div>`;
    d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-pwa-close]'))d.close();const c=e.target.closest('[data-pwa-copy]');if(c)navigator.clipboard.writeText(location.origin+'/').then(()=>{c.textContent='✓ 已複製'},()=>{c.textContent=location.origin})});
    d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal()}
  document.addEventListener('click',async e=>{if(!(e.target.closest&&e.target.closest('[data-pwa]')))return;
    if(ev){const p=ev;ev=null;try{p.prompt();const r=await p.userChoice;if(r&&r.outcome==='accepted')done=true}catch(x){}refresh();return}
    guide()});
  window.HX_PWA={btn:()=>`<div class="pwaRow"><button type="button" class="pwaBtn" data-pwa${show()?'':' hidden'}>📲 放到桌面</button></div>`};
})();
