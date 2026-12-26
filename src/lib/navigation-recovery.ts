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
 * CSS(특히 globals.css)를 못 받아 글자만 있는 화면이 남는 현상을 원천 복구한다.
 * - 단순 link.sheet 검사뿐 아니라 globals.css 전용 CSS 변수(--page-max-width) 실제 적용 여부까지 확인한다.
 * - 1단계(즉시 인플레이스 치유): 현재 경로의 최신 HTML 을 cache:"no-store" 로 받아(엣지 캐시 히트 유지)
 *   최신 /_next/static/css/*.css 링크를 <head> 에 직접 꽂아 깨진 화면을 ~150ms 만에 원복한다(깨진 구 link 제거 포함).
 * - 2단계(최후 폴백): 3.5초 뒤에도 여전히 미적용이면 60초 한도 안에서 한 번만 location.reload() 한다.
 * - 느린 모바일 망(3G/LTE)에서 다운로드 중인 CSS 를 1.2초 만에 성급히 끊지 않도록 load·error·pageshow·visibilitychange·online
 *   및 DOMContentLoaded+4.5초(여전히 미적용일 때만) 기준으로 안전하게 감시한다.
 */
export const stylesheetRecoveryScript = `(function(){
var healing=false;
function ours(n){return n&&n.tagName==="LINK"&&n.rel==="stylesheet"&&n.href.indexOf("/_next/static/")>0}
function isBrokenLink(n){
  var h=n.sheet;
  if(!h)return true;
  try{if(h.cssRules&&!h.cssRules.length)return true}catch(e){}
  return false;
}
function themeOk(){
  try{
    if(typeof getComputedStyle!=="function"||!document.documentElement)return true;
    return !!getComputedStyle(document.documentElement).getPropertyValue("--page-max-width").trim();
  }catch(e){return true}
}
function missingSheets(){
  var a=document.querySelectorAll("link");
  for(var i=0;i<a.length;i++){if(ours(a[i])&&isBrokenLink(a[i]))return true}
  return !themeOk();
}
function hardReload(){
  if(!navigator.onLine)return;
  try{
    var s=sessionStorage,k="${LAST_RELOAD}",t=Date.now(),l=Number(s.getItem(k));
    if(l&&t-l<${RETRY_WINDOW_MS})return;
    s.setItem(k,String(t));
    if(s.getItem(k)!==String(t))return;
    location.reload();
  }catch(e){}
}
function injectCss(urls,ts){
  var head=document.head||document.documentElement;
  if(!head||!document.createElement)return false;
  var existing=document.querySelectorAll("link"),healthy={};
  for(var j=0;j<existing.length;j++){
    if(!ours(existing[j]))continue;
    if(isBrokenLink(existing[j])){
      if(existing[j].parentNode)existing[j].parentNode.removeChild(existing[j]);
    }else{
      var m=existing[j].href.match(/\\/_next\\/static\\/css\\/[a-zA-Z0-9._-]+\\.css/);
      if(m)healthy[m[0]]=1;
    }
  }
  var needAll=!themeOk(),added=0;
  for(var i=0;i<urls.length;i++){
    var u=urls[i];
    var p=u.split("?")[0];
    if(!needAll&&healthy[p])continue;
    if(needAll&&healthy[p])continue;
    var sep=u.indexOf("?")>=0?"&":"?";
    var link=document.createElement("link");
    link.rel="stylesheet";
    link.href=u+sep+"_cssr="+ts;
    if(link.setAttribute)link.setAttribute("data-bom-healed","1");
    head.appendChild(link);
    added++;
  }
  return added>0;
}
function heal(){
  if(!navigator.onLine||healing)return;
  if(typeof fetch!=="function"||!location.href||!document.createElement){hardReload();return}
  healing=true;
  var ts=Date.now();
  var u=location.href.split("#")[0];
  fetch(u,{cache:"no-store",credentials:"same-origin"})
    .then(function(r){return r&&r.ok&&typeof r.text==="function"?r.text():""})
    .then(function(html){
      var m=html?html.match(/\\/_next\\/static\\/css\\/[a-zA-Z0-9._-]+\\.css(?:\\?[^"'\\s<>\\\\]*)?/g):null;
      var uniq=[],seen={};
      if(m){for(var i=0;i<m.length;i++){var item=m[i].replace(/&amp;/g,"&");if(!seen[item]){seen[item]=1;uniq.push(item)}}}
      if(uniq.length&&injectCss(uniq,ts)){
        setTimeout(function(){healing=false;if(missingSheets())hardReload()},3500);
      }else{
        healing=false;
        hardReload();
      }
    })
    .catch(function(){healing=false;hardReload()});
}
function check(){if(missingSheets())heal()}
addEventListener("error",function(e){if(ours(e.target))heal()},true);
addEventListener("load",check);
addEventListener("pageshow",function(){check()});
addEventListener("online",function(){if(document.readyState==="complete")check()});
if(document.addEventListener)document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="visible"&&document.readyState==="complete")check();
});
addEventListener("DOMContentLoaded",function(){
  setTimeout(function(){if(document.readyState==="complete"||!themeOk())check()},4500);
});
if(document.readyState==="complete")check();
})()`;
