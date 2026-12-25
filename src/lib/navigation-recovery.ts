const LAST_RELOAD = "bomgichul:navigation-reload";
const RETRY_WINDOW_MS = 60_000;

// Only retry a failed code download, never an arbitrary runtime error,
// form submission or server action. Limit retries across routes as well.
export function reserveNavigationReload(error: Error): boolean {
  if (!/ChunkLoadError|Loading (?:CSS )?chunk .+ failed|failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i.test(
    error.name + " " + error.message,
  )) return false;
  if (!navigator.onLine) return false;
  try {
    const storage = window.sessionStorage;
    const last = Number(storage.getItem(LAST_RELOAD));
    const now = Date.now();
    if (last && now - last < RETRY_WINDOW_MS) return false;
    storage.setItem(LAST_RELOAD, String(now));
    return storage.getItem(LAST_RELOAD) === String(now);
  } catch {
    // Cannot guarantee the retry limit in this browser.
    return false;
  }
}

/**
 * CSS 를 못 받으면 글자만 있는 화면이 남고 React 오류도 나지 않는다. head 에서 먼저 돌려 한 번만 새로 고친다.
 * iOS Safari 의 bfcache 복원(pageshow), DOMContentLoaded, 빈 스타일시트(cssRules 0개)까지 함께 확인하고,
 * 가능하면 cache:"reload" 로 새 HTML 을 받아 캐시를 덮어쓴 뒤 새로 고친다.
 * 새로고침 한도(LAST_RELOAD)는 reserveNavigationReload 와 함께 쓴다.
 */
export const stylesheetRecoveryScript = `(function(){
function ours(n){return n&&n.tagName==="LINK"&&n.rel==="stylesheet"&&n.href.indexOf("/_next/static/")>0}
function recover(){if(!navigator.onLine)return;try{var s=sessionStorage,k="${LAST_RELOAD}",t=Date.now(),l=Number(s.getItem(k));
if(l&&t-l<${RETRY_WINDOW_MS})return;s.setItem(k,String(t));if(s.getItem(k)!==String(t))return;
var done=false,go=function(){if(done)return;done=true;location.reload()};
if(typeof fetch==="function"&&location.href){setTimeout(go,2500);fetch(location.href,{cache:"reload",credentials:"same-origin"}).then(go,go)}else{go()}}catch(e){}}
function check(){var a=document.querySelectorAll("link");for(var i=0;i<a.length;i++){if(!ours(a[i]))continue;var h=a[i].sheet;if(!h)return recover();try{if(h.cssRules&&!h.cssRules.length)return recover()}catch(e){}}}
addEventListener("error",function(e){if(ours(e.target))recover()},true);
addEventListener("DOMContentLoaded",check);
addEventListener("load",check);
addEventListener("pageshow",function(e){if(e&&e.persisted)check()});
if(document.readyState==="complete")check();
})()`;
