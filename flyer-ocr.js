/* Client-side OCR for a reviewed monthly serate import. No image leaves the browser for OCR. */
(() => {
  "use strict";
  let loading=null;
  function loadEngine(){
    if(window.Tesseract?.recognize)return Promise.resolve(window.Tesseract);
    if(loading)return loading;
    loading=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
      script.async=true;
      script.onload=()=>window.Tesseract?.recognize?resolve(window.Tesseract):reject(Error("Motore OCR non disponibile."));
      script.onerror=()=>reject(Error("Non riesco a caricare il riconoscimento del testo. Verifica la connessione."));
      document.head.appendChild(script);
    }).catch(error=>{loading=null;throw error});
    return loading;
  }
  function parseDate(line,month){
    const [yearText,monthText]=month.split("-");
    const year=Number(yearText),mo=Number(monthText);
    const weekdays="lunedi|lunedì|martedi|martedì|mercoledi|mercoledì|giovedi|giovedì|venerdi|venerdì|sabato|domenica";
    const monthWords=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
    const normalized=line.toLowerCase();
    let day=0;
    const numeric=normalized.match(/\b([0-3]?\d)[\/.-]([01]?\d)(?:[\/.-](20\d{2}|\d{2}))?\b/);
    if(numeric){
      const m=Number(numeric[2]);
      const y=numeric[3]?Number(numeric[3].length===2?"20"+numeric[3]:numeric[3]):year;
      if(m===mo&&y===year)day=Number(numeric[1]);
    }
    if(!day){
      const explicit=new RegExp("\\b([0-3]?\\d)\\s+(?:"+monthWords[mo-1]+")\\b","i").exec(normalized);
      if(explicit)day=Number(explicit[1]);
    }
    if(!day){
      const weekday=new RegExp("\\b(?:"+weekdays+")\\s+(?:il\\s+)?([0-3]?\\d)\\b","i").exec(normalized);
      if(weekday)day=Number(weekday[1]);
    }
    if(!day)return null;
    const date=new Date(Date.UTC(year,mo-1,day));
    if(date.getUTCFullYear()!==year||date.getUTCMonth()!==mo-1||date.getUTCDate()!==day)return null;
    return month+"-"+String(day).padStart(2,"0");
  }
  function parseTime(text){
    const values=[...text.matchAll(/\b(?:ore\s*)?([01]?\d|2[0-3])[.:]([0-5]\d)\b/gi)]
      .map(x=>String(x[1]).padStart(2,"0")+":"+x[2]);
    return [values[0]||"",values[1]||""];
  }
  function extractRows(text,month){
    const lines=String(text||"").split(/\r?\n/).map(x=>x.replace(/[|]{2,}/g," ").trim()).filter(Boolean);
    const groups=[];
    for(const line of lines){
      const date=parseDate(line,month);
      if(date){groups.push({date,lines:[line]});continue;}
      if(groups.length && groups[groups.length-1].lines.length<5)groups[groups.length-1].lines.push(line);
    }
    return groups.slice(0,80).map((group,i)=>{
      const description=group.lines.join(" · ").replace(/\s+/g," ").slice(0,400);
      const [start,end]=parseTime(description);
      const clean=group.lines.map(s=>s.replace(/\b(?:ore\s*)?(?:[01]?\d|2[0-3])[.:][0-5]\d\b/gi,"")
        .replace(/\b(?:lunedi|lunedì|martedi|martedì|mercoledi|mercoledì|giovedi|giovedì|venerdi|venerdì|sabato|domenica)(?=\s|$)/gi,"")
        .replace(/\b\d{1,2}[\/.-]\d{1,2}(?:[\/.-](?:20)?\d{2})?\b/g,"")
        .replace(/^\s*\d{1,2}\s*(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b/gi,"")
        .replace(/[•·|]/g," ").trim()).filter(s=>s.length>2);
      const venue=clean.find(s=>!/(programma|western spirit|western spritz|2026|2027)/i.test(s))||"";
      const title=clean.slice(1).join(" · ")||venue||"Serata";
      return {
        id:"ws-"+crypto.randomUUID(),date:group.date,
        start:start||"",end,venue:venue.slice(0,100),title:title.slice(0,110),
        notes:description.slice(0,550),address:"",label:"Serata",sourceIndex:i
      };
    });
  }
  async function extract(file,month,onProgress=()=>{}){
    const tesseract=await loadEngine();
    onProgress("Riconoscimento testo della locandina…");
    const result=await tesseract.recognize(file,"ita+eng",{
      logger:message=>{
        if(message.status==="recognizing text")
          onProgress("Lettura locandina: "+Math.round((message.progress||0)*100)+"%");
      }
    });
    const text=result?.data?.text||"";
    return {text,events:extractRows(text,month)};
  }
  window.WSFlyerOCR={extract,extractRows};
})();
