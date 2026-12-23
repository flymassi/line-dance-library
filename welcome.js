/* Western Spritz — persistent nickname label and one daily western welcome. */
(() => {
  "use strict";
  const chip=document.getElementById("wsNicknameChip");
  const toast=document.getElementById("wsHowdyWelcome");
  const heading=document.getElementById("wsHowdyTitle");
  const dismiss=document.getElementById("wsHowdyDismiss");
  if(!chip||!toast||!heading)return;
  let dismissTimer=null;
  const displayName=name=>String(name||"").replace(/^\p{L}/u,c=>c.toLocaleUpperCase("it-IT"));
  function account(){
    const line=window.WSLineAccess;
    const cat=window.WSCatalanoSession;
    const active=document.querySelector(".course-tab.active")?.dataset.course||"line";
    const lineName=line?.isAuthenticated?.() ? line.getUsername?.() : "";
    const catName=cat?.isAuthenticated?.() ? cat.getUsername?.() : "";
    if(active==="catalano"&&catName)return {kind:"catalano",name:catName,label:"Catalano"};
    if(active==="line"&&lineName)return {kind:"line",name:lineName,label:"Line Dance"};
    if(lineName)return {kind:"line",name:lineName,label:"Line Dance"};
    if(catName)return {kind:"catalano",name:catName,label:"Catalano"};
    return null;
  }
  function todayRome(){
    const parts=new Intl.DateTimeFormat("en-CA",{
      timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"
    }).formatToParts(new Date());
    const part=key=>parts.find(p=>p.type===key)?.value||"";
    return part("year")+"-"+part("month")+"-"+part("day");
  }
  function dismissWelcome(){
    if(dismissTimer){clearTimeout(dismissTimer);dismissTimer=null;}
    toast.hidden=true;
  }
  dismiss?.addEventListener("click",dismissWelcome);
  function refresh(){
    const current=account();
    if(!current){
      chip.hidden=true;
      dismissWelcome();
      return;
    }
    const name=displayName(current.name);
    chip.replaceChildren();
    const prefix=document.createElement("span");
    prefix.textContent="🤠 Collegato come ";
    const value=document.createElement("strong");
    value.textContent=name;
    const section=document.createElement("small");
    section.textContent=" · "+current.label;
    chip.append(prefix,value,section);
    chip.hidden=false;
    if(!document.body.classList.contains("ws-started"))return;
    const key="ws:howdy:v1:"+current.kind+":"+current.name.toLowerCase();
    const today=todayRome();
    let already=false;
    try{already=localStorage.getItem(key)===today;}catch{}
    if(already)return;
    // Remember just the last greeting date for this user, not one key per day.
    try{localStorage.setItem(key,today);}catch{}
    heading.textContent="Howdy, "+name+"! How ya doin’, buddy?";
    toast.hidden=false;
    if(dismissTimer)clearTimeout(dismissTimer);
    dismissTimer=setTimeout(dismissWelcome,6500);
  }
  const observer=new MutationObserver(()=>{
    if(document.body.classList.contains("ws-started")){
      refresh();
      observer.disconnect();
    }
  });
  if(!document.body.classList.contains("ws-started"))
    observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
  // Independent, low-frequency check: never call or modify the song-card renderer.
  const watcher=setInterval(refresh,2000);
  window.addEventListener("ws-session-view-change",refresh);
  window.addEventListener("focus",refresh);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
  refresh();
})();
