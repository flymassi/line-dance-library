/* Western Spritz — Christmas Holiday Edition 2026. Purely cosmetic/optional fun. */
(() => {
  "use strict";
  const YEAR=2026;
  const PREFIX="ws_xmas_2026_";
  const STORAGE_OPEN=PREFIX+"opened_v1";
  const STORAGE_SOUND=PREFIX+"sound";
  const STORAGE_SNOW=PREFIX+"snow";
  const START=new Date("2026-11-30T00:00:00+01:00");
  const END=new Date("2027-01-07T00:00:00+01:00");
  const dateParts=new Intl.DateTimeFormat("en-GB",{
    timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"
  });
  const $=id=>document.getElementById(id);
  const messages=[
    {icon:"🎄",title:"Benvenuto, Santa Cowboy!",text:"La pista si illumina: comincia il nostro Avvento Western Spritz. Una sorpresa al giorno, senza fretta e con tanta voglia di ballare.",type:"wish"},
    {icon:"🎶",title:"Il ballo sotto l'albero",text:"Il primo regalo musicale è un ballo pescato dal nostro catalogo Line Dance. Pronto a provarlo?",type:"dance"},
    {icon:"👢",title:"Piccolo segreto da ballerino",text:"Non servono passi perfetti per regalare un sorriso. Bastano un ritmo condiviso e la voglia di riprovare.",type:"tip"},
    {icon:"⚔️",title:"Duello sotto la neve",text:"Missione festiva: invita un amico a un Duello. Chi perde offre un immaginario biscotto allo zenzero! I punteggi restano quelli ufficiali.",type:"game",target:"btnDuel",label:"Apri Duello"},
    {icon:"🧠",title:"Quiz dei cowboy",text:"Quale termine indica una breve sequenza aggiunta a una coreografia?",type:"quiz",choices:["Tag","Restart","Wall"],correct:0,explanation:"Esatto: un tag è una sequenza aggiuntiva. Il restart fa invece ricominciare la danza."},
    {icon:"🎁",title:"Un regalo in musica",text:"Cerca un nuovo ballo, scopri la sua canzone e regalati qualche minuto di pratica.",type:"dance"},
    {icon:"✨",title:"La regola d'oro",text:"Sulla pista c'è spazio per tutti: il miglior regalo è aiutare chi sta imparando un passo nuovo.",type:"tip"},
    {icon:"🏟️",title:"Una visita all'Arena",text:"Oggi si passa dall'Arena dei Cowboy: guarda le sfide pubbliche e applaudi chi si è messo in gioco.",type:"game",target:"btnDuelArena",label:"Apri Arena"},
    {icon:"🎵",title:"Ritmo delle feste",text:"Il calendario sceglie per te un altro ballo Line Dance dalla libreria Western Spritz.",type:"dance"},
    {icon:"🦌",title:"Il passo della renna",text:"Mini missione: prova quattro passi laterali e inventa un inchino da Santa Cowboy. Nessun punteggio, solo divertimento!",type:"tip"},
    {icon:"🌟",title:"La pista delle stelle",text:"Scegli qualcuno con cui non hai mai ballato e invitalo al prossimo giro. La magia comincia spesso da un sorriso.",type:"wish"},
    {icon:"❓",title:"Quiz sotto l'agrifoglio",text:"Nel linguaggio Line Dance, che cosa significa «Restart»?",type:"quiz",choices:["Cambiare scarpe","Ricominciare la coreografia","Alzare il volume"],correct:1,explanation:"Giusto! Un restart indica che la coreografia ricomincia in un punto stabilito."},
    {icon:"🎼",title:"Un ballo da riscoprire",text:"La tredicesima casella nasconde un altro consiglio pescato tra le schede Line Dance.",type:"dance"},
    {icon:"🏁",title:"Sfida Aperta, spirito natalizio",text:"Lancia una Sfida Aperta agli amici. Cinque domande, tante risate e una classifica che resta quella di sempre.",type:"game",target:"btnOpenChallenge",label:"Apri Sfida Aperta"},
    {icon:"❄️",title:"Una pausa sulla pista",text:"La pausa perfetta? Un bicchiere d'acqua, un sorriso e un nuovo giro. Anche i cowboy hanno bisogno di ricaricarsi.",type:"wish"},
    {icon:"🤠",title:"Country Christmas Pick",text:"Un nuovo consiglio dal repertorio: ascolta prima la canzone, poi ritrova i passi.",type:"dance"},
    {icon:"🎯",title:"Quiz dei passi",text:"Che cosa descrive la parola «Wall» nella Line Dance?",type:"quiz",choices:["La direzione di esecuzione","Un costume","Una playlist"],correct:0,explanation:"Esatto! Le «walls» indicano le direzioni/fronti in cui si balla la coreografia."},
    {icon:"🪕",title:"Un ballo per due generazioni",text:"Oggi scegli un ballo e insegnane un passaggio a qualcuno di età diversa dalla tua: questo è il vero regalo.",type:"dance"},
    {icon:"🎅",title:"Cowboy Christmas Cup",text:"Per gioco, prova a migliorare il tuo risultato al prossimo Duello. Nessun bonus numerico: solo la tua abilità!",type:"game",target:"btnDuel",label:"Vai al Duello"},
    {icon:"🎶",title:"La canzone della settimana",text:"Lasciati sorprendere da una scheda del catalogo e racconta agli amici perché ti piace.",type:"dance"},
    {icon:"❔",title:"Quiz di Natale",text:"Che cos'è un «grapevine» in una coreografia?",type:"quiz",choices:["Una sequenza di passi laterali incrociati","Un salto a due piedi","La fine del ballo"],correct:0,explanation:"Corretto! Il grapevine è un movimento laterale con passi e incroci."},
    {icon:"💚",title:"Regalo di gruppo",text:"Inventa un saluto natalizio di squadra prima di iniziare un ballo. Più sorrisi, meno competizione.",type:"tip"},
    {icon:"⭐",title:"La vigilia si avvicina",text:"Un ultimo suggerimento musicale del nostro catalogo per arrivare al Natale a passo di danza.",type:"dance"},
    {icon:"🎄",title:"Buon Natale, Western Spritz!",text:"Hai raggiunto la casella finale! Che le feste portino musica, amici, belle serate e tanti nuovi balli. Merry Christmas da Western Spritz! 🤠❤️",type:"finale"}
  ];
  const badgeNames=[
    "Pioniere dell'Avvento","Stella della Pista","Cowboy Gentile","Campione di Duello",
    "Mente Country","Esploratore Musicale","Amico della Pista","Guardiano dell'Arena",
    "Cuore in Musica","Renna Ballerina","Stella del Gruppo","Maestro del Restart",
    "Cercatore di Ritmi","Spirito di Sfida","Pausa Magica","Country Explorer",
    "Esperto dei Wall","Maestro di Famiglia","Santa Cowboy","Amico delle Canzoni",
    "Passo Perfetto","Regalo di Squadra","Stella della Vigilia","Leggenda di Natale"
  ];
  if(messages.length!==24||badgeNames.length!==24)return;
  const now=Date.now();
  if(now<START.getTime()||now>=END.getTime()){
    // Keep the normal intro after the festive period (or before it starts).
    const intro=document.getElementById("introMusic");
    const introSource=intro?.querySelector("source");
    if(introSource){
      introSource.src="./assets/audio/some_people.mp3";
      intro.load();
    }
    return;
  }
  const local={
    get(key){try{return localStorage.getItem(key)}catch{return null}},
    set(key,value){try{localStorage.setItem(key,value)}catch{}}
  };
  const parts=date=>{
    const list=dateParts.formatToParts(date);
    const number=type=>Number(list.find(part=>part.type===type)?.value||0);
    return {year:number("year"),month:number("month"),day:number("day")};
  };
  const stamp=date=>{
    const v=parts(date);
    return String(v.year)+"-"+String(v.month).padStart(2,"0")+"-"+String(v.day).padStart(2,"0");
  };
  const validDate=()=>parts(new Date());
  const unlockedUntil=()=>{
    const current=validDate();
    if(current.year<YEAR||(current.year===YEAR&&current.month<12))return 0;
    if(current.year>YEAR||(current.year===YEAR&&current.month>12))return 24;
    return Math.min(24,current.day);
  };
  const currentDoor=()=>{
    const current=validDate();
    return current.year===YEAR&&current.month===12&&current.day<=24?current.day:0;
  };
  const seenKey=()=>PREFIX+"popup_seen_"+stamp(new Date());
  const normalizeOpened=value=>{
    let raw=[];
    try{raw=JSON.parse(value||"[]")}catch{}
    return Array.isArray(raw)?[...new Set(raw.map(Number).filter(i=>Number.isInteger(i)&&i>=1&&i<=24))].sort((a,b)=>a-b):[];
  };
  let opened=normalizeOpened(local.get(STORAGE_OPEN)); // Historical view state only; NEVER a badge.
  let earnedDays=[],earnedVisible=false,earnedUser="",badgesLoaded=false,badgeRevision=0;
  let rankingOpen=false,rankingBusy=false;
  let soundEnabled=local.get(STORAGE_SOUND)!=="off";
  let snowEnabled=local.get(STORAGE_SNOW)!=="off";
  let sound=null,soundTimer=null;
  let songs=null,fetchSongs=null;
  let lastAutoDay="",isVisible=false;
  let adminPreview=false,previewSelectedDay=0;
  let lastFocused=null;
  const reducedMotion=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.body.classList.add("ws-holiday");

  function bell(){
    if(!soundEnabled)return;
    try{
      if(!sound){
        sound=new Audio("./assets/audio/jingle-bells_full.mp3");
        sound.preload="none";
        sound.volume=.32;
      }
      clearTimeout(soundTimer);
      sound.pause();
      sound.currentTime=0;
      const playback=sound.play();
      if(playback?.catch)playback.catch(()=>{});
      soundTimer=setTimeout(()=>{try{sound.pause();sound.currentTime=0}catch{}},8000);
    }catch{}
  }
  function make(tag,cls="",text=""){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text)el.textContent=text;
    return el;
  }
  function renderSnow(){
    let container=$("wsHolidaySnow");
    if(!container){container=make("div");container.id="wsHolidaySnow";container.setAttribute("aria-hidden","true");document.body.appendChild(container);}
    container.replaceChildren();
    if(!snowEnabled||reducedMotion)return;
    const glyphs=["❄️","🎅🏻","☃️","❅","🎁"];
    for(let i=0;i<60;i++){
      const glyph=glyphs[i%glyphs.length];
      const particle=make("span","ws-snowflake",glyph);
      const settings={
        "--x":(Math.random()*99).toFixed(1)+"%",
        "--size":(glyph==="🎅🏻"||glyph==="🎁"?17+Math.random()*14:9+Math.random()*14).toFixed(0)+"px",
        "--opacity":(.23+Math.random()*.49).toFixed(2),
        "--duration":(10+Math.random()*16).toFixed(1)+"s",
        "--delay":(-Math.random()*24).toFixed(1)+"s",
        "--drift":(Math.random()*160-80).toFixed(0)+"px"
      };
      Object.entries(settings).forEach(([key,value])=>particle.style.setProperty(key,value));
      container.appendChild(particle);
    }
  }
  function addStrip(){
    const hero=document.querySelector("header.hero");
    if(!hero||$("wsHolidayStrip"))return;
    const bar=make("div");
    bar.id="wsHolidayStrip";
    const copy=make("div","ws-holiday-strap","🎄 Western Spritz · Holiday Edition");
    const line=make("small","",unlockedUntil()===0?"Il Calendario dell'Avvento comincia il 1° dicembre!":"24 sorprese da scoprire, una casella alla volta");
    copy.append(line);
    const btn=make("button","","🎁 Calendario");
    btn.id="wsHolidayOpen";
    btn.type="button";
    btn.addEventListener("click",()=>openCalendar());
    bar.append(copy,btn);
    hero.insertBefore(bar,hero.firstChild);
  }
  const modal=make("div");
  modal.id="wsHolidayModal";
  modal.hidden=true;
  modal.setAttribute("role","dialog");
  modal.setAttribute("aria-modal","true");
  modal.setAttribute("aria-labelledby","wsHolidayHeading");
  const board=make("div","ws-holiday-board");
  const header=make("div","ws-holiday-top");
  const titleBox=make("div");
  titleBox.append(
    make("div","ws-holiday-overline","✦ WESTERN SPRITZ · CHRISTMAS 2026 ✦"),
    make("h2","ws-holiday-heading","🎁 Calendario dell'Avvento"),
    make("p","ws-holiday-intro","24 porticine, un pizzico di musica country e una piccola sorpresa ogni giorno. Le caselle già sbloccate restano disponibili.")
  );
  titleBox.querySelector("h2").id="wsHolidayHeading";
  const closeButton=make("button","ws-holiday-close","✕ Chiudi");
  closeButton.type="button";
  closeButton.addEventListener("click",closeCalendar);
  header.append(titleBox,closeButton);
  const progressTitle=make("div","ws-holiday-progress");
  const progressLabel=make("span","", "Badge conquistati nel giorno giusto");
  const progressCount=make("strong","", "— / 24 🏅");
  const rankingButton=make("button","ws-holiday-ranking-toggle","🏆 Classifica");
  rankingButton.type="button";
  progressTitle.append(progressLabel,progressCount,rankingButton);
  const track=make("div","ws-holiday-track");
  const fill=make("span");track.append(fill);
  const grid=make("div","ws-holiday-calendar");
  grid.setAttribute("aria-label","Calendario con ventiquattro caselle");
  const gift=make("section","ws-holiday-gift");
  gift.id="wsHolidayGift";
  gift.hidden=true;
  gift.setAttribute("aria-live","polite");
  const rankingPanel=make("section","ws-holiday-ranking");
  rankingPanel.hidden=true;
  const rankingHeading=make("h3","","🏆 Classifica dell'Avvento");
  const rankingDescription=make("p","",
    "Contano esclusivamente i badge ottenuti nel giorno previsto (ora di Roma). Sono visibili solo gli username di chi sceglie di partecipare.");
  const rankingMine=make("p","ws-holiday-ranking-mine","");
  const rankingList=make("div","ws-holiday-ranking-list");
  const rankingActions=make("div","ws-holiday-ranking-actions");
  const rankingJoin=make("button","ws-holiday-ranking-join","🏅 Partecipa alla classifica");
  rankingJoin.type="button";
  const rankingRefresh=make("button","ws-holiday-ranking-refresh","↻ Aggiorna");
  rankingRefresh.type="button";
  rankingActions.append(rankingJoin,rankingRefresh);
  rankingPanel.append(rankingHeading,rankingDescription,rankingMine,rankingList,rankingActions);
  // Only an authenticated Catalano administrator sees the inspection
  // controls. This is a read-only preview: it never unlocks doors for users.
  const adminBar=make("div","ws-holiday-adminbar");
  adminBar.hidden=true;
  const adminPreviewButton=make("button","ws-holiday-admin-toggle","👑 Anteprima admin · 24 caselle");
  adminPreviewButton.type="button";
  adminPreviewButton.setAttribute("aria-pressed","false");
  const adminCopyButton=make("button","ws-holiday-admin-copy","📋 Copia tutte le sorprese");
  adminCopyButton.type="button";
  const adminStatus=make("p","ws-holiday-admin-status","Controlla le caselle in anteprima senza alterare progressi o date di sblocco.");
  adminStatus.setAttribute("aria-live","polite");
  adminBar.append(adminPreviewButton,adminCopyButton,adminStatus);
  const footer=make("div","ws-holiday-bottom");
  const toggles=make("div","ws-holiday-options");
  const snowButton=make("button","ws-holiday-option");
  snowButton.type="button";
  const soundButton=make("button","ws-holiday-option");
  soundButton.type="button";
  const note=make("div","ws-holiday-note",
    "I badge sono certificati dal server: una casella aperta in ritardo resta consultabile, ma non dà il premio. La classifica è facoltativa e separata dai giochi.");
  toggles.append(soundButton,snowButton);
  footer.append(toggles,note);
  board.append(header,adminBar,progressTitle,track,grid,rankingPanel,gift,footer);
  modal.appendChild(board);
  document.body.appendChild(modal);
  modal.addEventListener("click",event=>{if(event.target===modal)closeCalendar()});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&isVisible)closeCalendar()});

  function syncOptions(){
    soundButton.textContent=soundEnabled?"🔔 Suoni ON":"🔕 Suoni OFF";
    snowButton.textContent=snowEnabled?"❄️ Neve ON":"❄️ Neve OFF";
    soundButton.setAttribute("aria-pressed",String(soundEnabled));
    snowButton.setAttribute("aria-pressed",String(snowEnabled));
  }
  soundButton.addEventListener("click",()=>{
    soundEnabled=!soundEnabled;
    local.set(STORAGE_SOUND,soundEnabled?"on":"off");
    if(!soundEnabled&&sound){try{sound.pause()}catch{}}
    syncOptions();
    if(soundEnabled)bell();
  });
  snowButton.addEventListener("click",()=>{
    snowEnabled=!snowEnabled;local.set(STORAGE_SNOW,snowEnabled?"on":"off");
    syncOptions();renderSnow();
  });
  function adminAllowed(){
    return window.WSCatalanoSession?.isAdmin?.()===true;
  }
  async function copyText(text){
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(text);
      return true;
    }
    // Fallback for older browsers/PWA environments.
    window.prompt("Seleziona e copia il testo:",text);
    return true;
  }
  function formatGiftForReview(day){
    const item=messages[day-1];
    const result=[
      "CASELLA "+day+" DICEMBRE",
      "Titolo: "+item.title,
      "Testo: "+item.text,
      "Badge: "+badgeNames[day-1],
      "Tipo: "+item.type
    ];
    if(item.type==="quiz"){
      result.push("Risposte: "+item.choices.join(" | "));
      result.push("Risposta corretta: "+item.choices[item.correct]);
      result.push("Spiegazione: "+item.explanation);
    }
    if(item.type==="game")result.push("Pulsante: "+item.label);
    if(item.type==="dance")result.push("Ballo: scelto automaticamente dal catalogo aggiornato");
    return result.join("\n");
  }
  function syncAdminControls(){
    const allowed=adminAllowed();
    if(!allowed&&adminPreview){adminPreview=false;previewSelectedDay=0;gift.hidden=true;renderDoors();}
    adminBar.hidden=!allowed;
    adminPreviewButton.textContent=adminPreview?"🔓 Termina anteprima":"👑 Anteprima admin · 24 caselle";
    adminPreviewButton.setAttribute("aria-pressed",String(adminPreview));
    adminStatus.textContent=adminPreview
      ?"👑 Solo anteprima: tutte le caselle sono consultabili; nulla viene registrato o sbloccato per i visitatori."
      :"Visualizza tutti i 24 contenuti senza aspettare dicembre. Puoi copiarli e chiedere una modifica.";
  }
  adminPreviewButton.addEventListener("click",()=>{
    if(!adminAllowed())return;
    adminPreview=!adminPreview;
    previewSelectedDay=0;
    gift.hidden=true;
    syncAdminControls();
    renderDoors();
  });
  adminCopyButton.addEventListener("click",async()=>{
    if(!adminAllowed())return;
    adminCopyButton.disabled=true;
    try{
      const text=messages.map((_,i)=>formatGiftForReview(i+1)).join("\n\n---\n\n");
      await copyText(text);
      adminStatus.textContent="✅ Contenuto delle 24 caselle copiato. Incollalo per proporti le modifiche.";
    }catch{
      adminStatus.textContent="⚠️ Copia non riuscita. Riprova o apri le caselle singolarmente.";
    }finally{
      adminCopyButton.disabled=false;
    }
  });

  const badgeSession=()=>window.WSLineAccess;
  const hasBadgeAccess=()=>badgeSession()?.isAuthenticated?.()===true;
  async function badgeRequest(action,extras={}){
    const session=badgeSession();
    const res=await fetch("/api/line-session",{
      method:"POST",credentials:"same-origin",cache:"no-store",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action,deviceId:session?.getDeviceId?.()||"",...extras})
    });
    const data=await res.json().catch(()=>({}));
    if(!res.ok&&!data.code)throw Error(data.error||"Servizio temporaneamente non disponibile.");
    return data;
  }
  async function loadBadgeStatus(){
    if(!hasBadgeAccess()){
      earnedDays=[];earnedVisible=false;earnedUser="";badgesLoaded=false;
      showProgress();renderDoors();
      return false;
    }
    const username=badgeSession().getUsername(),revision=badgeRevision;
    try{
      const data=await badgeRequest("advent-status");
      if(!data.ok||revision!==badgeRevision||!hasBadgeAccess()||badgeSession().getUsername()!==username)return false;
      earnedDays=Array.isArray(data.days)?data.days.filter(n=>Number.isInteger(n)&&n>=1&&n<=24):[];
      earnedVisible=data.visible===true;earnedUser=data.user||username;
      badgesLoaded=true;
      showProgress();renderDoors();
      return true;
    }catch{showProgress();return false;}
  }
  function showRankingMembership(){
    if(!hasBadgeAccess()){
      rankingMine.textContent="🔒 Per collezionare badge e partecipare alla classifica, accedi a Line Dance con il tuo username.";
      rankingJoin.textContent="🔐 Accedi a Line Dance";
      return;
    }
    rankingMine.textContent="👢 "+(earnedUser||badgeSession().getUsername())+
      " · "+(badgesLoaded?earnedDays.length+" badge":"verifica badge in corso")+
      (earnedVisible?" · Sei in classifica":" · Classifica non attivata");
    rankingJoin.textContent=earnedVisible?"🙈 Nascondimi dalla classifica":"🏅 Partecipa alla classifica";
  }
  async function showLeaderboard(){
    if(!rankingOpen||rankingBusy)return;
    rankingBusy=true;
    rankingList.replaceChildren(make("p","","Caricamento classifica…"));
    try{
      const data=await badgeRequest("advent-leaderboard");
      if(!rankingOpen)return;
      if(!data.ok)throw Error(data.error||"Classifica non disponibile.");
      rankingList.replaceChildren();
      if(!Array.isArray(data.entries)||!data.entries.length){
        rankingList.append(make("p","", "Ancora nessun partecipante. Puoi essere il primo!"));
      }else{
        data.entries.forEach((entry,index)=>{
          const item=make("div","ws-holiday-rank-row");
          item.append(
            make("span","ws-holiday-rank-number",String(index+1)+"."),
            make("span","ws-holiday-rank-name",String(entry.name||"")),
            make("strong","",String(Number(entry.badges)||0)+" 🏅")
          );
          rankingList.append(item);
        });
      }
    }catch{
      rankingList.replaceChildren(make("p","", "Classifica momentaneamente non disponibile. Riprova."));
    }finally{
      rankingBusy=false;showRankingMembership();
    }
  }
  function toggleLeaderboard(){
    rankingOpen=!rankingOpen;
    rankingPanel.hidden=!rankingOpen;
    rankingButton.textContent=rankingOpen?"✕ Chiudi classifica":"🏆 Classifica";
    if(rankingOpen){
      showRankingMembership();
      showLeaderboard();
      if(hasBadgeAccess())loadBadgeStatus().then(showRankingMembership);
    }
  }
  rankingButton.addEventListener("click",toggleLeaderboard);
  rankingRefresh.addEventListener("click",()=>{
    if(!rankingOpen||rankingBusy)return;
    if(hasBadgeAccess())loadBadgeStatus().then(showRankingMembership);
    showLeaderboard();
  });
  rankingJoin.addEventListener("click",async()=>{
    if(!hasBadgeAccess()){
      badgeSession()?.requireAccess?.();
      rankingMine.textContent="Accedi e riapri la classifica per partecipare.";
      return;
    }
    rankingJoin.disabled=true;
    try{
      const data=await badgeRequest("advent-visibility",{visible:!earnedVisible});
      if(!data.ok)throw Error(data.error||"Impossibile cambiare visibilità.");
      badgeRevision++;
      earnedVisible=data.visible===true;
      earnedDays=Array.isArray(data.days)?data.days:earnedDays;
      earnedUser=data.user||earnedUser;
      badgesLoaded=true;
      showProgress();renderDoors();showRankingMembership();
      await showLeaderboard();
    }catch{
      rankingMine.textContent="Impossibile modificare la partecipazione. Riprova.";
    }finally{rankingJoin.disabled=false;}
  });
  async function handleBadge(day,preview,badgeNotice){
    if(preview)return;
    const earned=()=>earnedDays.includes(day);
    const isToday=()=>currentDoor()===day;
    // Past and future doors may be read, but cannot receive a badge.
    if(!isToday()){
      if(!badgesLoaded&&hasBadgeAccess())await loadBadgeStatus();
      if(!badgeNotice.isConnected||Number(gift.dataset.day)!==day)return;
      badgeNotice.textContent=earned()
        ?"🏅 Badge conquistato puntualmente: "+badgeNames[day-1]
        :!badgesLoaded
          ?"🔐 Accedi a Line Dance per verificare i tuoi badge. Riaprire una casella in ritardo non assegna il premio."
          :"🔒 Badge non ottenuto: si poteva conquistare soltanto il "+day+" dicembre.";
      return;
    }
    if(!hasBadgeAccess()){
      badgeNotice.textContent="🔐 Per ottenere il badge oggi devi accedere alla sezione Line Dance con il tuo username.";
      const login=giftButton("👢 Accedi a Line Dance",()=>{
        badgeSession()?.requireAccess?.();
      });
      if(Number(gift.dataset.day)===day)gift.append(login);
      return;
    }
    badgeNotice.textContent="⏳ Verifico il badge del giorno…";
    try{
      const data=await badgeRequest("advent-claim",{day});
      if(data.ok){
        badgeRevision++;
        earnedDays=Array.isArray(data.days)?data.days:earnedDays;
        earnedVisible=data.visible===true;
        earnedUser=data.user||earnedUser;
        badgesLoaded=true;
        showProgress();renderDoors();showRankingMembership();
        if(rankingOpen)showLeaderboard();
        if(badgeNotice.isConnected&&Number(gift.dataset.day)===day)badgeNotice.textContent=
          (data.awarded?"🎉 Badge conquistato oggi: ":"🏅 Badge già conquistato: ")+badgeNames[day-1];
      }else if(badgeNotice.isConnected&&Number(gift.dataset.day)===day){
        badgeNotice.textContent=data.code==="NOT_TODAY"
          ?"🔒 Il giorno è terminato: il badge non può più essere ottenuto."
          :"🔐 Sessione non valida. Accedi e riapri la casella prima della mezzanotte.";
      }
    }catch{
      if(badgeNotice.isConnected&&Number(gift.dataset.day)===day)badgeNotice.textContent=
        "⚠️ Non riesco a registrare il badge. Riapri la casella oggi per riprovare.";
    }
  }

  function showProgress(){
    progressCount.textContent=badgesLoaded?earnedDays.length+" / 24 🏅":"— / 24 🏅";
    track.style.setProperty("--progress",(badgesLoaded?earnedDays.length/24*100:0).toFixed(1)+"%");
  }
  function renderDoors(){
    grid.replaceChildren();
    const previewActive=adminPreview&&adminAllowed();
    const max=previewActive?24:unlockedUntil(),today=currentDoor();
    for(let i=1;i<=24;i++){
      const unlocked=i<=max;
      const wasOpened=opened.includes(i);
      const day=messages[i-1];
      const button=make("button","ws-holiday-door");
      button.type="button";button.dataset.day=String(i);
      if(!unlocked)button.classList.add("is-locked");
      if(wasOpened)button.classList.add("is-opened");
      if(earnedDays.includes(i)&&!previewActive)button.classList.add("is-badge-earned");
      if(!earnedDays.includes(i)&&currentDoor()!==i&&i<max&&!previewActive)
        button.classList.add("is-badge-missed");
      if(today===i&&!previewActive)button.classList.add("is-today");
      if(previewActive)button.classList.add("is-admin-preview");
      if(previewActive&&previewSelectedDay===i)button.classList.add("is-preview-selected");
      button.disabled=!unlocked;
      button.setAttribute("aria-label",previewActive
        ? "Anteprima amministratore, casella "+i
        : unlocked
          ? "Apri casella "+i+(wasOpened?", sorpresa già scoperta":"")
          : "Casella "+i+" bloccata fino al "+i+" dicembre");
      button.setAttribute("aria-pressed",String(previewActive?previewSelectedDay===i:wasOpened));
      button.append(make("span","num",wasOpened&&!previewActive?day.icon:String(i)),
        make("span","symbol",previewActive?"👁️ anteprima":
          earnedDays.includes(i)?"🏅 Badge":wasOpened?"✓ Vista":(unlocked?"🎁":"🔒")));
      if(unlocked)button.addEventListener("click",()=>openDoor(i));
      grid.appendChild(button);
    }
    showProgress();
  }
  function clearGift(){
    gift.replaceChildren();
    gift.hidden=false;
  }
  function giftButton(text,onClick,cls=""){
    const button=make("button",cls,text);
    button.type="button";
    button.addEventListener("click",onClick);
    return button;
  }
  async function loadSongs(){
    if(songs)return songs;
    if(fetchSongs)return fetchSongs;
    fetchSongs=(async()=>{
      try{
        const res=await fetch("./data/songs.json",{cache:"no-store"});
        if(!res.ok)throw Error("catalogo non disponibile");
        const list=await res.json();
        songs=Array.isArray(list)?list.filter(item=>
          item&&Number(item.year)!==10&&
          item.danceTitle&&item.songTitle&&
          !/FUN WITH ASIA/i.test(String(item.danceTitle))):[];
      }catch{songs=[]}
      return songs;
    })();
    return fetchSongs;
  }
  function selectDance(song){
    closeCalendar();
    const field=$("fDance");
    const course=$("courseLine");
    if(course)course.click();
    if(field){
      field.value=String(song.danceTitle||"");
      field.dispatchEvent(new Event("input",{bubbles:true}));
      field.focus();
    }
    if(window.WSLineAccess?.isAuthenticated()!==true)window.WSLineAccess?.requireAccess();
    window.scrollTo?.({top:0,behavior:reducedMotion?"instant":"smooth"});
  }
  async function populateDance(day,container) {
    const target=make("p","","Cerco un ballo del catalogo…");
    container.append(target);
    const list=await loadSongs();
    if(!container.isConnected||Number(gift.dataset.day)!==day)return;
    if(!list.length){
      target.textContent="Il suggerimento musicale non è disponibile adesso. Puoi comunque scegliere una canzone dalla libreria!";
      return;
    }
    const song=list[((day*13)+7)%list.length];
    target.textContent="🎵 "+String(song.danceTitle)+" — "+String(song.singerName||"")+" · "+String(song.songTitle);
    const actions=make("div","ws-holiday-gift-actions");
    actions.append(giftButton("👢 Trova questo ballo",()=>selectDance(song)));
    container.append(actions);
  }
  function populateQuiz(day,data,container){
    const actions=make("div","ws-holiday-gift-actions");
    const result=make("div","ws-holiday-quiz-result","");
    const options=data.choices.map((answer,i)=>giftButton(answer,()=>{
      options.forEach(b=>b.disabled=true);
      result.textContent=i===data.correct
        ?"✅ Risposta giusta! "+data.explanation
        :"🌟 Buon tentativo! "+data.explanation;
    },"ws-answer"));
    actions.append(...options);
    container.append(actions,result);
  }
  function openDoor(day){
    const previewActive=adminPreview&&adminAllowed();
    if(!Number.isInteger(day)||day<1||day>(previewActive?24:unlockedUntil()))return;
    const data=messages[day-1];
    if(previewActive){
      previewSelectedDay=day;
    }else if(!opened.includes(day)){
      opened.push(day);opened.sort((a,b)=>a-b);
      local.set(STORAGE_OPEN,JSON.stringify(opened));
    }
    if(!previewActive)bell();
    renderDoors();
    clearGift();
    gift.dataset.day=String(day);
    if(previewActive){
      gift.append(make("p","ws-holiday-preview-note","👑 Anteprima amministratore: questa apertura non viene conteggiata e non modifica i calendari degli utenti."));
    }
    gift.append(make("div","ws-holiday-gift-icon",data.icon),
      make("h4","",day+" dicembre · "+data.title),
      make("p","",data.text));
    if(data.type==="dance")populateDance(day,gift);
    if(data.type==="quiz")populateQuiz(day,data,gift);
    if(data.type==="game"){
      const actions=make("div","ws-holiday-gift-actions");
      actions.append(giftButton("🎄 "+data.label,()=>{
        closeCalendar();
        $(data.target)?.click();
      }));
      gift.append(actions);
    }
    if(data.type==="finale"){
      gift.append(make("p","","🎉 Grazie per aver fatto parte di questa avventura. La pista è più bella quando la condividiamo!"));
    }
    const badgeNotice=make("div","ws-holiday-gift-badge",
      previewActive?"🏅 Badge previsto: "+badgeNames[day-1]:"⏳ Controllo badge…");
    gift.append(badgeNotice);
    if(!previewActive)handleBadge(day,false,badgeNotice);
    if(previewActive){
      const review=make("div","ws-holiday-gift-actions");
      const copy=giftButton("📋 Copia questa casella",async()=>{
        try{
          await copyText(formatGiftForReview(day));
          copy.textContent="✅ Testo copiato";
        }catch{copy.textContent="⚠️ Copia non riuscita";}
      });
      review.append(copy);
      gift.append(review);
    }
    if(!reducedMotion)gift.scrollIntoView?.({behavior:"smooth",block:"nearest"});
  }
  function openCalendar({auto=false}={}){
    if(isVisible)return;
    if(auto){
      const key=seenKey();
      if(local.get(key)==="1"||lastAutoDay===key)return;
      lastAutoDay=key;local.set(key,"1");
    }
    lastFocused=document.activeElement;
    isVisible=true;
    syncAdminControls();renderDoors();syncOptions();
    gift.hidden=true;
    rankingPanel.hidden=true;rankingOpen=false;
    rankingButton.textContent="🏆 Classifica";
    modal.hidden=false;
    loadBadgeStatus();
    // The splash button owns the intro jingle. Never interrupt it when
    // Advent opens automatically after "Avvia". Keep the calendar jingle
    // for deliberate/manual openings and the individual doors.
    if(soundEnabled && !auto){
      try{$("introMusic")?.pause()}catch{}
      bell();
    }
    closeButton.focus();
  }
  function closeCalendar(){
    if(!isVisible)return;
    isVisible=false;modal.hidden=true;gift.hidden=true;rankingPanel.hidden=true;rankingOpen=false;
    adminPreview=false;previewSelectedDay=0;
    if(lastFocused?.isConnected&&typeof lastFocused.focus==="function")lastFocused.focus();
  }
  function scheduleDailyWelcome(){
    if(local.get(seenKey())==="1")return;
    if(!document.body.classList.contains("ws-started"))return;
    // Let the original app and splash finish before showing the Advent.
    setTimeout(()=>{if(document.body.classList.contains("ws-started"))openCalendar({auto:true})},650);
  }
  function watchSplash(){
    if(document.body.classList.contains("ws-started")){scheduleDailyWelcome();return;}
    const observer=new MutationObserver(()=>{
      if(document.body.classList.contains("ws-started")){
        observer.disconnect();
        scheduleDailyWelcome();
      }
    });
    observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
    // Start the daily calendar directly from the user's "Avvia" gesture.
    // Browsers (particularly iOS) may block a jingle started only in a
    // delayed timer, even if the splash was opened by a tap.
    $("startApp")?.addEventListener("click",()=>{
      if(document.body.classList.contains("ws-started")){
        openCalendar({auto:true});
      }else{
        setTimeout(scheduleDailyWelcome,250);
      }
    },{once:true});
  }
  renderSnow();
  addStrip();
  syncOptions();
  watchSplash();
  // In an app left open through midnight, unlock the new day's door.
  let observedDate=stamp(new Date());
  setInterval(()=>{
    if(isVisible)syncAdminControls();
    const next=stamp(new Date());
    if(next===observedDate)return;
    observedDate=next;
    if(isVisible)renderDoors();
    const line=$("wsHolidayStrip")?.querySelector("small");
    if(line)line.textContent=unlockedUntil()===0
      ?"Il Calendario dell'Avvento comincia il 1° dicembre!"
      :"24 sorprese da scoprire, una casella alla volta";
  },60000);
  window.WSHoliday={open:()=>openCalendar(),getState:()=>({
    currentDate:stamp(new Date()),availableDoors:unlockedUntil(),
    opened:opened.slice(),earnedDays:earnedDays.slice(),badgesLoaded,ranked:earnedVisible,sounds:soundEnabled,snow:snowEnabled
  })};
})();
