/* Western Spirit Events — programme, calendar reminders and authorised editing. */
(() => {
  "use strict";
  const API="/api/visits?resource=events";
  const $=id=>document.getElementById(id);
  const el=(tag,cls="",value="")=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(value)node.textContent=value;
    return node;
  };
  const button=(label,cls,fn)=>{
    const node=el("button",cls,label);node.type="button";node.addEventListener("click",fn);return node;
  };
  const dateTime=new Intl.DateTimeFormat("it-IT",{
    timeZone:"Europe/Rome",weekday:"long",day:"numeric",month:"long",year:"numeric"
  });
  const monthFormat=new Intl.DateTimeFormat("it-IT",{timeZone:"Europe/Rome",month:"long",year:"numeric"});
  const offsetFormat=new Intl.DateTimeFormat("en-US",{timeZone:"Europe/Rome",timeZoneName:"shortOffset"});
  const dateISO=new Intl.DateTimeFormat("en-CA",{
    timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"
  });
  let state={revision:0,events:[],flyerMonths:[],updatedAt:null};
  let selectedMonth="";
  let programmeMonth="";
  let flyerMonth="";
  let showAllEvents=false;
  let currentTab="list";
  let isOpen=false;
  let adminMode=false;
  let editingId="";
  let flyerCache=new Map();
  let modalOrigin=null;
  let loading=false;
  const byDate=(a,b)=>(a.date+"T"+a.start).localeCompare(b.date+"T"+b.start);
  const str=value=>String(value??"");
  const trimmed=value=>str(value).trim();
  const pad=value=>String(value).padStart(2,"0");
  const monthOfEvent=event=>event.date.slice(0,7);
  const monthLabel=month=>monthFormat.format(new Date(month+"-01T12:00:00Z"));
  const readableDate=day=>dateTime.format(new Date(day+"T12:00:00Z"));
  function italianDate(){
    const parts=dateISO.formatToParts(new Date());
    const val=key=>parts.find(p=>p.type===key)?.value||"";
    return val("year")+"-"+val("month")+"-"+val("day");
  }
  function eventMs(date,time){
    if(!date||!time)return 0;
    const [y,m,d]=date.split("-").map(Number);
    const [h,min]=time.split(":").map(Number);
    const utc=Date.UTC(y,m-1,d,h,min,0);
    const tz=offsetFormat.formatToParts(new Date(utc)).find(x=>x.type==="timeZoneName")?.value||"GMT+1";
    const match=tz.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    const off=match?(match[1]==="-"?-1:1)*(Number(match[2])*60+Number(match[3]||0)):60;
    return utc-off*60000;
  }
  function eventEndMs(item){
    const from=eventMs(item.date,item.start);
    let to=item.end?eventMs(item.date,item.end):from+3*3600000;
    if(to<=from)to+=86400000;
    return to;
  }
  function eventStatus(item){
    const now=Date.now();
    const from=eventMs(item.date,item.start),to=eventEndMs(item);
    if(now>=from&&now<to)return "ongoing";
    return now>=to?"past":"upcoming";
  }
  function nextEvent(){
    return state.events.filter(x=>eventStatus(x)!=="past").sort(byDate)[0]||null;
  }
  function countdown(item){
    const delta=eventMs(item.date,item.start)-Date.now();
    if(delta<=0)return "🎶 Serata in corso!";
    const total=Math.ceil(delta/60000),days=Math.floor(total/1440);
    const hrs=Math.floor((total%1440)/60),minutes=total%60;
    if(days>0)return "Mancano "+days+" g, "+hrs+" h";
    return "Mancano "+hrs+" h e "+minutes+" min";
  }
  async function get(action="list",suffix=""){
    const response=await fetch(API+"&action="+encodeURIComponent(action)+suffix,{cache:"no-store"});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.ok)throw Error(data.error||"Impossibile caricare le serate");
    return data;
  }
  async function post(action,payload){
    const deviceId=window.WSCatalanoSession?.getDeviceId?.();
    const response=await fetch(API+"&action="+encodeURIComponent(action),{
      method:"POST",cache:"no-store",credentials:"same-origin",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({...payload,deviceId})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.ok){
      const error=new Error(data.error||"Operazione non riuscita");
      error.status=response.status;throw error;
    }
    return data;
  }
  function isAdmin(){return window.WSCatalanoSession?.isAdmin?.()===true}
  function chooseMonth(){
    const available=[...new Set([...state.events.map(monthOfEvent),...state.flyerMonths])].sort();
    const now=italianDate().slice(0,7);
    if(selectedMonth&&available.includes(selectedMonth))return selectedMonth;
    return available.find(m=>m>=now)||available[available.length-1]||now;
  }
  function clearAndAppend(parent,...children){parent.replaceChildren(...children)}
  function showMessage(message,isError=false){
    notice.textContent=message;
    notice.classList.toggle("ws-events-error",isError);
  }
  const hero=document.querySelector("header.hero");
  if(!hero)return;
  const banner=el("section","ws-events-banner");
  banner.id="wsEventsBanner";
  const bannerIcon=el("div","ws-events-icon","🤠");
  const bannerContent=el("div","ws-events-banner-copy");
  const bannerKicker=el("div","ws-events-kicker","WESTERN SPIRIT · PROSSIMA SERATA");
  const bannerTitle=el("strong","ws-events-banner-title","📅 Scopri dove balliamo");
  const bannerMeta=el("div","ws-events-banner-meta","Il programma mensile delle serate");
  const bannerCountdown=el("div","ws-events-countdown","");
  bannerContent.append(bannerKicker,bannerTitle,bannerMeta,bannerCountdown);
  const openButton=button("📅 Serate","ws-events-open",openModal);
  banner.append(bannerIcon,bannerContent,openButton);
  const anchor=hero.querySelector(".course-switch");
  if(anchor)anchor.insertAdjacentElement("beforebegin",banner);else hero.appendChild(banner);

  const modal=el("div","ws-events-overlay");
  modal.id="wsEventsModal";modal.hidden=true;
  modal.setAttribute("role","dialog");
  modal.setAttribute("aria-modal","true");
  modal.setAttribute("aria-labelledby","wsEventsHeading");
  const panel=el("section","ws-events-panel");
  const top=el("div","ws-events-top");
  const heading=el("div");
  heading.append(
    el("div","ws-events-eyebrow","✦ WESTERN SPIRIT EVENTS ✦"),
    el("h2","ws-events-heading","🤠 Dove balliamo?")
  );
  heading.querySelector("h2").id="wsEventsHeading";
  const close=button("✕ Chiudi","ws-events-close",closeModal);
  top.append(heading,close);
  const intro=el("p","ws-events-description","Le nostre serate, i dettagli e i promemoria: tutto in un solo posto.");
  const controls=el("div","ws-events-controls");
  const monthInput=el("input","ws-events-month");monthInput.type="month";
  monthInput.id="wsEventsMonth";monthInput.setAttribute("aria-label","Mese del programma");
  monthInput.addEventListener("change",()=>{showAllEvents=false;selectedMonth=monthInput.value;if(currentTab==="flyer")flyerMonth=selectedMonth;else programmeMonth=selectedMonth;renderCurrentMonth()});
  const listTab=button("📅 Programma","ws-events-tab is-active",()=>setTab("list"));
  const flyerTab=button("🖼️ Locandina","ws-events-tab",()=>setTab("flyer"));
  const adminButton=button("👑 Gestisci","ws-events-tab ws-events-admin-trigger",toggleAdmin);
  adminButton.hidden=true;
  controls.append(monthInput,listTab,flyerTab,adminButton);
  const monthShortcuts=el("div","ws-events-month-shortcuts");
  const notice=el("div","ws-events-notice");notice.setAttribute("role","status");
  const mainContent=el("div","ws-events-list");
  const flyerContent=el("div","ws-events-flyer");flyerContent.hidden=true;
  const adminContent=el("div","ws-events-admin");adminContent.hidden=true;
  panel.append(top,intro,controls,monthShortcuts,notice,mainContent,flyerContent,adminContent);
  modal.appendChild(panel);document.body.appendChild(modal);
  modal.addEventListener("click",event=>{if(event.target===modal)closeModal()});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&isOpen)closeModal()});

  function updateBanner(){
    const item=nextEvent();
    if(!item){
      bannerKicker.textContent="WESTERN SPIRIT · EVENTI";
      bannerTitle.textContent="📅 Consulta il programma delle serate";
      bannerMeta.textContent="Scopri le prossime date e le locandine";
      bannerCountdown.textContent="";
      banner.classList.remove("ws-events-urgent");
      return;
    }
    const now=Date.now(),start=eventMs(item.date,item.start);
    const hours=(start-now)/3600000;
    bannerKicker.textContent=hours<=0?"🎶 SI BALLA ORA":hours<=24?"🔥 CI VEDIAMO PRESTO":"WESTERN SPIRIT · PROSSIMA SERATA";
    bannerTitle.textContent=item.venue+" · "+readableDate(item.date);
    bannerMeta.textContent="🕘 "+item.start+(item.end?"–"+item.end:" in poi")+" · "+item.title;
    bannerCountdown.textContent=countdown(item);
    banner.classList.toggle("ws-events-urgent",hours<=24);
  }
  function renderEvent(item){
    const card=el("article","ws-events-card");
    card.classList.toggle("ws-events-past",eventStatus(item)==="past");
    const daybox=el("div","ws-events-daybox");
    daybox.append(el("strong","",item.date.slice(8)),el("span","",monthLabel(item.date.slice(0,7)).split(" ")[0].slice(0,3)));
    const copy=el("div","ws-events-eventcopy");
    copy.append(el("strong","ws-events-venue",item.venue),
      el("div","ws-events-eventtitle",item.title),
      el("div","ws-events-eventtime","🕘 "+item.start+(item.end?" – "+item.end:" in poi")+" · "+readableDate(item.date)));
    if(item.notes)copy.append(el("p","ws-events-notes",item.notes));
    if(item.address)copy.append(el("div","ws-events-address","📍 "+item.address));
    if(item.label)copy.append(el("span","ws-events-label",item.label));
    const actions=el("div","ws-events-card-actions");
    actions.append(button("🔔 Ricordamelo","ws-events-remind",()=>downloadICS(item)));
    actions.append(button("📤 Condividi","ws-events-remind",()=>shareEvent(item)));
    card.append(daybox,copy,actions);
    return card;
  }
  function preferredEventMonth(){
    const available=[...new Set(state.events.map(monthOfEvent))].sort();
    const now=italianDate().slice(0,7);
    if(programmeMonth&&available.includes(programmeMonth))return programmeMonth;
    return available.find(month=>month>=now)||available[available.length-1]||now;
  }
  function preferredFlyerMonth(){
    const available=state.flyerMonths.slice().sort();
    const now=italianDate().slice(0,7);
    if(flyerMonth&&available.includes(flyerMonth))return flyerMonth;
    return available.find(month=>month>=now)||available[available.length-1]||now;
  }
  function setTab(tab){
    if(tab==="flyer"&&currentTab==="list")programmeMonth=selectedMonth;
    if(tab==="list"&&currentTab==="flyer")flyerMonth=selectedMonth;
    currentTab=tab;
    showAllEvents=false;
    selectedMonth=tab==="flyer"?preferredFlyerMonth():preferredEventMonth();
    mainContent.hidden=tab!=="list";
    flyerContent.hidden=tab!=="flyer";
    listTab.classList.toggle("is-active",tab==="list");
    flyerTab.classList.toggle("is-active",tab==="flyer");
    renderCurrentMonth();
  }
  function isNewPublishedMonth(month){
    // Published monthly flyers are visible as NEW through the 10th of
    // their target month, using the calendar date in Europe/Rome.
    if(!state.flyerMonths.includes(month))return false;
    const today=italianDate();
    const currentMonth=today.slice(0,7);
    return month>currentMonth||(month===currentMonth&&Number(today.slice(8))<=10);
  }
  function renderMonthShortcuts(){
    monthShortcuts.replaceChildren();
    if(currentTab==="list"){
      const all=button("Tutte le serate ("+state.events.length+")",
        "ws-events-month-shortcut",()=>{showAllEvents=true;renderCurrentMonth()});
      all.setAttribute("aria-pressed",String(showAllEvents));
      if(showAllEvents)all.classList.add("is-active");
      monthShortcuts.append(all);
    }
    const months=(currentTab==="flyer"
      ?state.flyerMonths:[...new Set(state.events.map(monthOfEvent))]).slice().sort();
    if(!months.length)return;
    monthShortcuts.append(el("span","ws-events-muted",
      currentTab==="flyer"?"Locandine disponibili:":"Serate disponibili:"));
    for(const month of months){
      const count=currentTab==="list"
        ?" ("+state.events.filter(item=>monthOfEvent(item)===month).length+")":"";
      const choice=button(monthLabel(month)+count,"ws-events-month-shortcut",()=>{
        showAllEvents=false;
        selectedMonth=month;
        if(currentTab==="flyer")flyerMonth=month;else programmeMonth=month;
        renderCurrentMonth();
      });
      if(isNewPublishedMonth(month)){
        const tag=el("span","ws-events-new-badge","NEW");
        tag.setAttribute("aria-label","Nuova locandina");
        choice.append(tag);
      }
      choice.setAttribute("aria-pressed",String(month===selectedMonth&&!showAllEvents));
      if(month===selectedMonth&&!showAllEvents)choice.classList.add("is-active");
      monthShortcuts.append(choice);
    }
  }
  function renderCurrentMonth(){
    const month=selectedMonth||(currentTab==="flyer"?preferredFlyerMonth():preferredEventMonth());
    selectedMonth=month;
    monthInput.value=month;
    renderMonthShortcuts();
    const list=(showAllEvents&&currentTab==="list"?state.events:state.events.filter(x=>monthOfEvent(x)===month)).slice().sort(byDate);
    mainContent.replaceChildren();
    if(!list.length)mainContent.append(el("p","ws-events-empty",
      state.events.length?"Nessuna serata per "+monthLabel(month)+". Prova «Tutte le serate».":"Nessuna serata salvata nell’archivio pubblico. Le locandine non generano automaticamente le schede delle serate."));
    for(const item of list)mainContent.appendChild(renderEvent(item));
    if(currentTab==="flyer")showFlyer();
    if(adminMode)renderAdmin();
    updateBanner();
  }
  function digitalPoster(month){
    const poster=el("div","ws-events-digital-poster");
    poster.append(
      el("div","ws-events-poster-overline","COUNTRY LINE DANCE · WESTERN SPIRIT"),
      el("div","ws-events-poster-heading","DOVE BALLIAMO"),
      el("div","ws-events-poster-month",monthLabel(month).toUpperCase())
    );
    const list=state.events.filter(x=>monthOfEvent(x)===month).sort(byDate);
    for(const item of list){
      const row=el("div","ws-events-poster-row");
      row.append(el("strong","",readableDate(item.date)),
        el("div","",item.venue+" • "+item.start+(item.end?"–"+item.end:" in poi")),
        el("small","",item.title+(item.notes?" · "+item.notes:"")));
      poster.append(row);
    }
    if(!list.length)poster.append(el("p","","Programma in aggiornamento"));
    poster.append(el("div","ws-events-poster-footer","🤠 WESTERN SPIRIT EVENTS"));
    return poster;
  }
  async function showFlyer(){
    const month=selectedMonth;
    const frame=el("div","ws-events-flyer-frame");
    const exists=state.flyerMonths.includes(month);
    if(!exists){
      frame.append(digitalPoster(month),
        el("p","ws-events-flyer-caption","Locandina digitale ricavata dal programma. L'amministratore può caricare la locandina originale."));
      clearAndAppend(flyerContent,frame);
      return;
    }
    frame.append(el("p","ws-events-empty","Caricamento locandina…"));
    clearAndAppend(flyerContent,frame);
    let url=flyerCache.get(month);
    if(url===undefined){
      try{const response=await get("flyer","&month="+encodeURIComponent(month));url=response.dataUrl||null;flyerCache.set(month,url)}
      catch{url=null}
    }
    if(month!==selectedMonth||currentTab!=="flyer")return;
    if(url){
      const image=el("img","ws-events-original-flyer");
      image.alt="Locandina Western Spirit "+monthLabel(month);
      image.src=url;
      const link=button("🔎 Apri a tutto schermo","ws-events-fullscreen",()=>showImageFull(url));
      clearAndAppend(frame,image,link);
    }else{
      clearAndAppend(frame,digitalPoster(month),el("p","ws-events-flyer-caption","Locandina non disponibile. Riprova più tardi."));
    }
  }
  function showImageFull(url){
    const cover=el("div","ws-events-image-cover");
    const image=el("img");image.src=url;image.alt="Locandina ingrandita";
    const dismiss=button("✕ Chiudi","ws-events-close",()=>cover.remove());
    cover.append(dismiss,image);
    cover.addEventListener("click",e=>{if(e.target===cover)cover.remove()});
    document.body.append(cover);
  }
  function escapeICS(x){
    return str(x).replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,");
  }
  function nextLocal(day,time,hours){
    const [y,m,d]=day.split("-").map(Number);
    const [h,min]=time.split(":").map(Number);
    const x=new Date(Date.UTC(y,m-1,d,h+hours,min));
    return x.toISOString().slice(0,16).replace(/[-:T]/g,"")+"00";
  }
  function icsStamp(day,time){
    return (day+"T"+time+":00").replace(/[-:]/g,"");
  }
  function shareEvent(item){
    const text="🤠 Western Spirit · "+item.title+"\n"
      +readableDate(item.date)+" · "+item.start+(item.end?"–"+item.end:" in poi")
      +"\n📍 "+item.venue+(item.notes?"\n"+item.notes:"")
      +"\n📅 Programma: https://western-spritz.vercel.app";
    if(navigator.share){
      navigator.share({title:"Western Spirit · "+item.venue,text}).catch(()=>{});
      return;
    }
    window.open("https://wa.me/?text="+encodeURIComponent(text),"_blank","noopener,noreferrer");
  }
  function downloadICS(item){
    const start=icsStamp(item.date,item.start);
    const end=item.end
      ? icsStamp(item.date,item.end)
      : nextLocal(item.date,item.start,3);
    const endTime=item.end&&item.end<=item.start?nextLocal(item.date,item.end,24):end;
    const payload=[
      "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Western Spritz//Western Spirit Events//IT",
      "CALSCALE:GREGORIAN","METHOD:PUBLISH","BEGIN:VEVENT",
      "UID:"+item.id+"@western-spritz.vercel.app",
      "DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,""),
      "DTSTART;TZID=Europe/Rome:"+start,
      "DTEND;TZID=Europe/Rome:"+endTime,
      "SUMMARY:"+escapeICS("Western Spirit · "+item.venue),
      "LOCATION:"+escapeICS(item.address||item.venue),
      "DESCRIPTION:"+escapeICS(item.title+(item.notes?" — "+item.notes:"")+(item.end?"":" (orario di fine indicativo)")),
      "BEGIN:VALARM","TRIGGER:-P1D","ACTION:DISPLAY","DESCRIPTION:Western Spirit domani!","END:VALARM",
      "BEGIN:VALARM","TRIGGER:-PT3H","ACTION:DISPLAY","DESCRIPTION:Western Spirit tra 3 ore!","END:VALARM",
      "END:VEVENT","END:VCALENDAR"
    ].join("\r\n")+"\r\n";
    const uri=URL.createObjectURL(new Blob([payload],{type:"text/calendar;charset=utf-8"}));
    const a=el("a");a.href=uri;a.download="western-spirit-"+item.date+".ics";
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(uri),1500);
  }
  async function load(){
    if(loading)return;
    loading=true;
    try{
      const data=await get();
      state={revision:data.revision,events:data.events,flyerMonths:data.flyerMonths||[],updatedAt:data.updatedAt};
      selectedMonth=currentTab==="flyer"?preferredFlyerMonth():preferredEventMonth();
      showMessage("");
      updateBanner();
      if(isOpen)renderCurrentMonth();
    }catch(error){
      if(isOpen)showMessage("⚠️ "+error.message,true);
      bannerTitle.textContent="📅 Serate Western Spirit";
      bannerMeta.textContent="Apri per controllare il programma";
    }finally{loading=false}
  }
  function openModal(){
    if(isOpen)return;
    modalOrigin=document.activeElement;
    isOpen=true;modal.hidden=false;
    adminMode=false;adminContent.hidden=true;
    currentTab="list";
    showAllEvents=false;
    adminButton.hidden=!isAdmin();
    setTab("list");
    selectedMonth=preferredEventMonth();
    renderCurrentMonth();
    close.focus();
    load();
  }
  function closeModal(){
    if(!isOpen)return;
    isOpen=false;modal.hidden=true;adminMode=false;adminContent.hidden=true;
    document.querySelector(".ws-events-image-cover")?.remove();
    if(modalOrigin?.isConnected)modalOrigin.focus();
  }
  async function toggleAdmin(){
    if(adminMode){adminMode=false;adminContent.hidden=true;adminButton.classList.remove("is-active");return}
    const ok=await window.WSCatalanoSession?.refresh?.();
    if(!ok||!isAdmin()){showMessage("Accedi come amministratore nella sezione Catalano.",true);adminButton.hidden=true;return}
    adminMode=true;adminContent.hidden=false;adminButton.classList.add("is-active");
    renderAdmin();
  }
  function formRow(label,tag,type,value,maxLen){
    const wrap=el("label","ws-events-field");
    wrap.append(el("span","",label));
    const control=el(tag,"ws-events-control");
    if(type)control.type=type;
    if(value!==undefined)control.value=value;
    if(maxLen)control.maxLength=maxLen;
    wrap.append(control);return {wrap,control};
  }
  function renderAdmin(){
    if(!adminMode||!isAdmin()){adminMode=false;adminContent.hidden=true;return}
    adminContent.replaceChildren();
    adminContent.append(el("h3","","👑 Gestione serate"),
      el("p","ws-events-muted","Modifica gli eventi e pubblica senza GitHub Desktop. Le modifiche sono salvate sul server e visibili a tutti."));
    const selection=el("div","ws-events-admin-select");
    const choose=el("select","ws-events-control");
    const opt=el("option","","➕ Nuova serata");opt.value="";
    choose.append(opt);
    state.events.slice().sort(byDate).forEach(item=>{
      const option=el("option","",item.date+" · "+item.venue);option.value=item.id;choose.append(option);
    });
    choose.value=editingId&&state.events.some(x=>x.id===editingId)?editingId:"";
    editingId=choose.value;
    choose.addEventListener("change",()=>{editingId=choose.value;renderAdmin()});
    selection.append(choose);
    const item=state.events.find(e=>e.id===editingId)||{
      date:selectedMonth+"-01",start:"21:30",end:"",title:"Serata Western Spirit",
      venue:"",address:"",notes:"",label:"Serata"
    };
    const f=el("form","ws-events-editor");
    const fields=[
      ["Data","date","date",item.date],
      ["Inizio","start","time",item.start],
      ["Fine (facoltativa)","end","time",item.end],
      ["Locale","venue","text",item.venue,100],
      ["Titolo","title","text",item.title,110],
      ["Categoria","label","text",item.label,45],
      ["Indirizzo (facoltativo)","address","text",item.address,180],
      ["Note e dettagli","notes","textarea",item.notes,550]
    ];
    const controls={};
    const grid=el("div","ws-events-editor-grid");
    for(const [label,key,type,value,max] of fields){
      const row=formRow(label,type==="textarea"?"textarea":"input",type==="textarea"?"":type,value,max);
      if(key==="notes")row.wrap.classList.add("ws-events-wide");
      controls[key]=row.control;
      grid.append(row.wrap);
    }
    const actions=el("div","ws-events-editor-actions");
    const saveBtn=button("💾 Pubblica serata","ws-events-admin-save",()=>{});
    saveBtn.type="submit";
    actions.append(saveBtn);
    if(editingId){
      actions.append(button("🗑️ Elimina serata","ws-events-admin-delete",async()=>{
        if(!isAdmin()||!confirm("Eliminare questa serata dal calendario pubblico?"))return;
        try{
          const events=state.events.filter(x=>x.id!==editingId);
          const data=await post("save",{revision:state.revision,events});
          editingId="";state={...state,...data};showMessage("Serata eliminata.");
          renderCurrentMonth();renderAdmin();
        }catch(error){showMessage("⚠️ "+error.message,true);if(error.status===409)await load()}
      }));
    }
    f.append(grid,actions);
    f.addEventListener("submit",async e=>{
      e.preventDefault();
      if(!isAdmin())return showMessage("Sessione amministratore scaduta.",true);
      saveBtn.disabled=true;
      try{
        const id=editingId||("ws-"+crypto.randomUUID());
        const item={id};
        Object.keys(controls).forEach(key=>item[key]=trimmed(controls[key].value));
        const events=state.events.filter(x=>x.id!==id).concat(item);
        const data=await post("save",{revision:state.revision,events});
        state={...state,...data};
        editingId=id;selectedMonth=item.date.slice(0,7);programmeMonth=selectedMonth;
        renderCurrentMonth();
        showMessage("✅ Serata pubblicata con successo!");
      }catch(error){
        showMessage("⚠️ "+error.message,true);
        if(error.status===409)await load();
      }finally{saveBtn.disabled=false}
    });
    const flyerArea=el("div","ws-events-admin-flyer");
    flyerArea.append(el("h3","","🖼️ Nuova locandina e serate"),
      el("p","ws-events-muted","Seleziona il mese, carica la locandina e usa «Analizza». L’App riconosce le date e prepara la lista: controlla locali e orari prima di pubblicare tutto insieme."));
    const flyerMonthInput=formRow("Mese e anno della locandina","input","month",selectedMonth||italianDate().slice(0,7));
    const flyerFile=formRow("Scegli locandina (JPG, PNG, WebP)","input","file","");
    flyerFile.control.accept="image/jpeg,image/png,image/webp";
    const analyse=button("🔎 Analizza locandina e prepara le serate","ws-events-admin-save",async()=>{
      const file=flyerFile.control.files?.[0];
      const month=flyerMonthInput.control.value;
      if(!file||!month)return showMessage("Seleziona la locandina e il mese a cui appartiene.",true);
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return showMessage("Mese non valido.",true);
      if(!["image/jpeg","image/png","image/webp"].includes(file.type))return showMessage("Formato immagine non supportato.",true);
      analyse.disabled=true;
      analysisPanel.replaceChildren(el("p","ws-events-muted","Preparazione immagine…"));
      try{
        const dataUrl=await compressImage(file);
        let extracted={events:[],text:""};
        try{
          extracted=await window.WSFlyerOCR.extract(file,month,message=>{
            analysisPanel.replaceChildren(el("p","ws-events-muted",message));
          });
        }catch(error){
          showMessage("⚠️ Lettura automatica non riuscita: "+error.message+
            ". Puoi aggiungere le serate manualmente nella schermata di verifica.",true);
        }
        showFlyerReview(month,dataUrl,extracted.events,extracted.text);
      }catch(error){
        analysisPanel.replaceChildren();
        showMessage("⚠️ "+error.message,true);
      }finally{analyse.disabled=false;}
    });
    const analysisPanel=el("div","ws-events-import-preview");
    flyerArea.append(flyerMonthInput.wrap,flyerFile.wrap,analyse,analysisPanel);
    function showFlyerReview(month,dataUrl,recognized,textOCR){
      analysisPanel.replaceChildren();
      const image=el("img","ws-events-import-image");
      image.alt="Anteprima locandina "+monthLabel(month);
      image.src=dataUrl;
      analysisPanel.append(image,el("h4","", "Verifica serate · "+monthLabel(month)));
      const info=el("p","ws-events-muted",
        "Date individuate automaticamente: "+recognized.length+
        ". Correggi ogni riga prima di pubblicare. Nessuna serata viene inventata se il riconoscimento è incompleto.");
      analysisPanel.append(info);
      if(!recognized.length)analysisPanel.append(el("p","ws-events-empty",
        "Non ho riconosciuto date con sufficiente certezza. Usa «Aggiungi serata» oppure pubblica solo la locandina."));
      const rows=el("div","ws-events-import-rows");
      const entries=[];
      const addRow=(initial={})=>{
        const item={
          id:initial.id||("ws-"+crypto.randomUUID()),
          date:initial.date||month+"-01",start:initial.start||"",
          end:initial.end||"",venue:initial.venue||"",title:initial.title||"",
          address:initial.address||"",notes:initial.notes||"",label:initial.label||"Serata"
        };
        const frame=el("div","ws-events-import-row");
        const fields=[
          ["Data","date","date"],["Inizio","start","time"],["Fine","end","time"],
          ["Locale","venue","text"],["Titolo","title","text"],
          ["Note","notes","textarea"]
        ];
        const controls={};
        for(const [label,key,type] of fields){
          const field=formRow(label,type==="textarea"?"textarea":"input",
            type==="textarea"?"":type,item[key]);
          controls[key]=field.control;
          frame.append(field.wrap);
        }
        frame.append(button("✕ Escludi serata","ws-events-admin-delete",()=>{
          frame.remove();const i=entries.findIndex(e=>e.frame===frame);
          if(i>=0)entries.splice(i,1);
        }));
        entries.push({frame,controls,id:item.id});
        rows.append(frame);
      };
      recognized.forEach(addRow);
      analysisPanel.append(rows);
      analysisPanel.append(button("＋ Aggiungi serata","ws-events-month-shortcut",()=>addRow()));
      const importButton=button("✅ Pubblica locandina e serate verificate","ws-events-admin-save",async()=>{
        if(!isAdmin())return showMessage("Accedi come amministratore.",true);
        const events=entries.map(({controls,id})=>{
          const event={id,label:"Serata",address:""};
          for(const [key,control] of Object.entries(controls))event[key]=trimmed(control.value);
          return event;
        });
        if(events.some(e=>!e.date.startsWith(month+"-")||!e.start||!e.venue||!e.title))
          return showMessage("Correggi le righe: data nel mese scelto, orario d’inizio, locale e titolo sono obbligatori.",true);
        const exists=state.flyerMonths.includes(month);
        const existingCount=state.events.filter(e=>monthOfEvent(e)===month).length;
        const question=(exists||existingCount
          ?"ATTENZIONE: per "+monthLabel(month)+" esistono "+existingCount+
            " serate e/o una locandina. Saranno sostituite SOLO quelle di questo mese.\n\n"
          :"")+"Pubblicare la locandina e "+events.length+
            " serate per "+monthLabel(month)+"? Le serate degli altri mesi restano invariate.";
        if(!confirm(question))return;
        importButton.disabled=true;
        try{
          const data=await post("publish-month",{revision:state.revision,month,dataUrl,events});
          state={...state,...data,flyerMonths:[...new Set([...state.flyerMonths,month])]};
          flyerCache.set(month,dataUrl);
          flyerMonth=month;programmeMonth=month;
          showAllEvents=false;
          currentTab="list";selectedMonth=month;
          mainContent.hidden=false;flyerContent.hidden=true;
          listTab.classList.add("is-active");flyerTab.classList.remove("is-active");
          renderCurrentMonth();
          showMessage("✅ Pubblicati "+events.length+" appuntamenti e la locandina di "+monthLabel(month)+".");
        }catch(error){
          showMessage("⚠️ "+error.message,true);
          if(error.status===409)await load();
        }finally{importButton.disabled=false;}
      });
      analysisPanel.append(importButton);
      if(textOCR){
        const details=el("details","ws-events-ocr-details");
        const summary=el("summary","","Testo riconosciuto (per controllo)");
        const text=el("pre","",textOCR);details.append(summary,text);
        analysisPanel.append(details);
      }
    }
    if(state.flyerMonths.includes(selectedMonth)){
      flyerArea.append(button("🗑️ Rimuovi locandina di "+monthLabel(selectedMonth),"ws-events-admin-delete",async()=>{
        if(!isAdmin()||!confirm("Rimuovere la locandina di questo mese? Gli eventi restano pubblicati."))return;
        try{
          await post("delete-flyer",{month:selectedMonth});
          state.flyerMonths=state.flyerMonths.filter(x=>x!==selectedMonth);
          flyerCache.delete(selectedMonth);
          showMessage("Locandina rimossa, eventi conservati.");
          renderAdmin();if(currentTab==="flyer")showFlyer();
        }catch(error){showMessage("⚠️ "+error.message,true)}
      }));
    }
    adminContent.append(selection,f,flyerArea);
  }
  async function compressImage(file){
    if(file.size>8*1024*1024)throw Error("Immagine troppo grande (massimo 8 MB in ingresso).");
    const src=URL.createObjectURL(file);
    try{
      const img=new Image();
      await new Promise((resolve,reject)=>{
        img.onload=resolve;img.onerror=()=>reject(Error("Immagine non leggibile."));img.src=src;
      });
      const scale=Math.min(1,1050/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement("canvas");
      canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
      if(!canvas.width||!canvas.height)throw Error("Dimensioni immagine non valide.");
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#10100e";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      let result="";
      for(const q of [.78,.65,.52,.40]){
        result=canvas.toDataURL("image/jpeg",q);
        if(result.length<=620000)break;
      }
      if(result.length>620000)throw Error("La locandina è troppo grande anche dopo la compressione.");
      return result;
    }finally{URL.revokeObjectURL(src)}
  }
  function syncAdminVisibility(){
    if(!isOpen)return;
    const allowed=isAdmin();
    adminButton.hidden=!allowed;
    if(!allowed&&adminMode){adminMode=false;adminContent.hidden=true;adminButton.classList.remove("is-active")}
  }
  load();
  setInterval(()=>{
    updateBanner();
    syncAdminVisibility();
    if(isOpen)renderMonthShortcuts(); // Drops NEW automatically when the 10th ends.
  },30000);
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden){load();syncAdminVisibility()}
  });
  window.WSSpiritEvents={open:openModal,refresh:load};
})();
