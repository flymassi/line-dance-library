/* Western Spirit Events — programme, monthly flyer and safe admin persistence. */
import {redisCommand} from "./catalano-store.js";
import {verifyCatalanoSession} from "./catalano-access.js";
import crypto from "node:crypto";

const ROOT="ws:western-spirit:events:v2:";
const LEGACY_ROOT="ws:western-spirit:events:v1:";
const MIGRATED=ROOT+"initialized";
const DATA_KEY=ROOT+"programme";
const FLYER_KEY=month=>ROOT+"flyer:"+month;
const FLYER_MONTHS=ROOT+"flyer-months";
const SEED_STATE={revision:0,events:[],updatedAt:null};
const MONTH=/^20\d{2}-(0[1-9]|1[0-2])$/;
const DATE=/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME=/^([01]\d|2[0-3]):[0-5]\d$/;
function fail(message,code="BAD_INPUT"){
  const err=new Error(message);err.code=code;throw err;
}
function cleanText(value,max){
  return String(value??"").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,max);
}
function validDate(date){
  if(!DATE.test(date))return false;
  const [y,m,d]=date.split("-").map(Number);
  const x=new Date(Date.UTC(y,m-1,d));
  return x.getUTCFullYear()===y&&x.getUTCMonth()===m-1&&x.getUTCDate()===d;
}
function normalizeEvent(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))fail("Dati dell'evento non validi.");
  const date=String(raw.date||"");
  const start=String(raw.start||"");
  const end=String(raw.end||"");
  if(!validDate(date)||!TIME.test(start)||(end&&!TIME.test(end)))fail("Inserisci data e orari validi.");
  const venue=cleanText(raw.venue,100),title=cleanText(raw.title,110);
  if(!venue||!title)fail("Titolo e locale sono obbligatori.");
  const id=String(raw.id||"");
  if(!/^[a-zA-Z0-9_-]{8,55}$/.test(id))fail("Identificativo evento non valido.");
  return{
    id,date,start,end,title,venue,
    address:cleanText(raw.address,180),notes:cleanText(raw.notes,550),
    label:cleanText(raw.label,45)
  };
}
// One-time, atomic cleanup expressly requested for a fresh monthly programme.
// Only the legacy events namespace is touched, never other app data.
async function initializeCleanEvents(){
  const script=[
    "if redis.call('EXISTS',KEYS[1])==1 then return 0 end",
    "local months=redis.call('SMEMBERS',KEYS[3])",
    "for _,month in ipairs(months) do",
    " if string.match(month,'^20%d%d%-%d%d
  const raw=await redisCommand(["GET",DATA_KEY]);
  if(!raw)return SEED_STATE;
  let state;
  try{state=JSON.parse(raw)}catch{fail("Archivio serate non leggibile.","STORE_ERROR")}
  if(!state||!Array.isArray(state.events))fail("Archivio serate non valido.","STORE_ERROR");
  return{
    revision:Number(state.revision)||0,
    updatedAt:state.updatedAt||null,
    events:state.events
  };
}
async function adminSession(req,body){
  const session=await verifyCatalanoSession(req,body.deviceId);
  if(!session?.admin)fail("Accedi con l'account amministratore Catalano.","UNAUTHORIZED");
  return session;
}
function ip(req){
  return String(req.headers?.["x-forwarded-for"]||req.headers?.["x-real-ip"]||"unknown").split(",")[0].trim();
}
function safeRequest(req){
  const origin=String(req.headers?.origin||"");
  const host=String(req.headers?.host||"");
  if(origin){
    let u;try{u=new URL(origin)}catch{fail("Origine non valida.","UNAUTHORIZED")}
    if(!host||u.host!==host||!(u.protocol==="https:"||(u.protocol==="http:"&&host.startsWith("localhost"))))
      fail("Origine non autorizzata.","UNAUTHORIZED");
  }
}
function status(error){
  if(error.code==="UNAUTHORIZED")return 401;
  if(error.code==="CONFLICT")return 409;
  if(error.code==="BAD_INPUT")return 400;
  if(error.code==="TOO_MANY")return 429;
  return 503;
}
export async function eventsHandler(req,res){
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  res.setHeader("X-Content-Type-Options","nosniff");
  const action=String(req.query?.action||"list");
  try{
    await initializeCleanEvents();
    if(req.method==="GET"&&action==="list"){
      const [state,months]=await Promise.all([readState(),redisCommand(["SMEMBERS",FLYER_MONTHS])]);
      const flyers=Array.isArray(months)?months.filter(m=>MONTH.test(String(m))):[];
      return res.status(200).json({ok:true,...state,flyerMonths:flyers});
    }
    if(req.method==="GET"&&action==="flyer"){
      const month=String(req.query?.month||"");
      if(!MONTH.test(month))fail("Mese non valido.");
      const dataUrl=await redisCommand(["GET",FLYER_KEY(month)]);
      return res.status(200).json({ok:true,month,dataUrl:dataUrl||null});
    }
    if(req.method!=="POST"){
      res.setHeader("Allow","GET, POST");
      return res.status(405).json({ok:false,error:"Metodo non consentito."});
    }
    safeRequest(req);
    const body=req.body&&typeof req.body==="object"&&!Array.isArray(req.body)?req.body:{};
    await adminSession(req,body);
    const bucket=ROOT+"admin-rate:"+crypto.createHash("sha256").update(ip(req)).digest("hex").slice(0,20);
    const hits=Number(await redisCommand(["INCR",bucket]));
    if(hits===1)await redisCommand(["EXPIRE",bucket,"60"]);
    if(hits>30)fail("Troppe richieste: attendi un minuto.","TOO_MANY");
    if(action==="save"){
      if(!Array.isArray(body.events)||body.events.length>200)fail("Massimo 200 eventi.");
      const ids=new Set();
      const events=body.events.map(event=>{
        const item=normalizeEvent(event);
        if(ids.has(item.id))fail("Esistono eventi duplicati.");
        ids.add(item.id);return item;
      }).sort((a,b)=>(a.date+"T"+a.start).localeCompare(b.date+"T"+b.start));
      const expected=Number(body.revision);
      if(!Number.isInteger(expected)||expected<0)fail("Revisione non valida.");
      const state={revision:expected+1,updatedAt:new Date().toISOString(),events};
      const script=[
        "local raw=redis.call('GET',KEYS[1])",
        "local current=0",
        "if raw then",
        " local ok,data=pcall(cjson.decode,raw)",
        " if not ok then return -1 end",
        " current=tonumber(data.revision) or 0",
        "end",
        "if current ~= tonumber(ARGV[1]) then return 0 end",
        "redis.call('SET',KEYS[1],ARGV[2])",
        "return 1"
      ].join("\n");
      const result=Number(await redisCommand(["EVAL",script,"1",DATA_KEY,String(expected),JSON.stringify(state)]));
      if(result===0)fail("Un altro aggiornamento è stato pubblicato. Ricarica il programma e riprova.","CONFLICT");
      if(result!==1)fail("Impossibile salvare il programma.","STORE_ERROR");
      return res.status(200).json({ok:true,...state});
    }
    if(action==="publish-month"){
      const month=String(body.month||"");
      const image=String(body.dataUrl||"");
      if(!MONTH.test(month))fail("Mese non valido.");
      if(!/^data:image\\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>650000)
        fail("Locandina non valida o troppo grande (massimo 480 KB).");
      if(!Array.isArray(body.events)||body.events.length>80)fail("Massimo 80 serate per locandina.");
      const ids=new Set();
      const monthEvents=body.events.map(raw=>{
        const item=normalizeEvent(raw);
        if(!item.date.startsWith(month+"-"))fail("Una serata non appartiene al mese selezionato.");
        if(ids.has(item.id))fail("Esistono eventi duplicati.");ids.add(item.id);return item;
      });
      const expected=Number(body.revision);
      if(!Number.isInteger(expected)||expected<0)fail("Revisione non valida.");
      const current=await readState();
      if(current.revision!==expected)fail("Il programma è stato aggiornato da un altro dispositivo. Ricarica e riprova.","CONFLICT");
      const merged=current.events.filter(item=>!item.date.startsWith(month+"-")).concat(monthEvents)
        .sort((a,b)=>(a.date+"T"+a.start).localeCompare(b.date+"T"+b.start));
      if(merged.length>200)fail("Massimo 200 eventi complessivi.");
      const state={revision:expected+1,updatedAt:new Date().toISOString(),events:merged};
      const script=[
        "local raw=redis.call('GET',KEYS[1])",
        "local revision=0",
        "if raw then local ok,obj=pcall(cjson.decode,raw)",
        " if not ok then return -1 end",
        " revision=tonumber(obj.revision) or 0 end",
        "if revision~=tonumber(ARGV[1]) then return 0 end",
        "redis.call('SET',KEYS[1],ARGV[2])",
        "redis.call('SET',KEYS[2],ARGV[3])",
        "redis.call('SADD',KEYS[3],ARGV[4])",
        "return 1"
      ].join("\n");
      const saved=Number(await redisCommand(["EVAL",script,"3",DATA_KEY,FLYER_KEY(month),
        FLYER_MONTHS,String(expected),JSON.stringify(state),image,month]));
      if(saved===0)fail("Il programma è cambiato mentre pubblicavi. Ricarica e riprova.","CONFLICT");
      if(saved!==1)fail("Pubblicazione non riuscita.","STORE_ERROR");
      return res.status(200).json({ok:true,...state,month,flyerMonths:null});
    }
    if(action==="upload"){
      const month=String(body.month||"");
      const image=String(body.dataUrl||"");
      if(!MONTH.test(month))fail("Mese non valido.");
      // JPEG/PNG/WebP data URLs only; never SVG/HTML. Browser converts files to JPEG.
      if(!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>650000)
        fail("Locandina non valida o troppo grande (massimo 480 KB).");
      await redisCommand(["SET",FLYER_KEY(month),image]);
      await redisCommand(["SADD",FLYER_MONTHS,month]);
      return res.status(200).json({ok:true,month});
    }
    if(action==="delete-flyer"){
      const month=String(body.month||"");
      if(!MONTH.test(month))fail("Mese non valido.");
      await redisCommand(["DEL",FLYER_KEY(month)]);
      await redisCommand(["SREM",FLYER_MONTHS,month]);
      return res.status(200).json({ok:true,month});
    }
    return res.status(400).json({ok:false,error:"Operazione sconosciuta."});
  }catch(error){
    if(!error.code)console.error("[WS Events]",error);
    return res.status(status(error)).json({
      ok:false,error:error.code&&error.code!=="STORE_ERROR"?error.message:"Archivio serate momentaneamente non disponibile."
    });
  }
}
) then redis.call('DEL',ARGV[1]..'flyer:'..month) end",
    "end",
    "redis.call('DEL',KEYS[2],KEYS[3])",
    "redis.call('SET',KEYS[1],'1')",
    "return 1"
  ].join("\n");
  return redisCommand(["EVAL",script,"3",MIGRATED,LEGACY_ROOT+"programme",
    LEGACY_ROOT+"flyer-months",LEGACY_ROOT]);
}
async function readState(){
  const raw=await redisCommand(["GET",DATA_KEY]);
  if(!raw)return SEED_STATE;
  let state;
  try{state=JSON.parse(raw)}catch{fail("Archivio serate non leggibile.","STORE_ERROR")}
  if(!state||!Array.isArray(state.events))fail("Archivio serate non valido.","STORE_ERROR");
  return{
    revision:Number(state.revision)||0,
    updatedAt:state.updatedAt||null,
    events:state.events
  };
}
async function adminSession(req,body){
  const session=await verifyCatalanoSession(req,body.deviceId);
  if(!session?.admin)fail("Accedi con l'account amministratore Catalano.","UNAUTHORIZED");
  return session;
}
function ip(req){
  return String(req.headers?.["x-forwarded-for"]||req.headers?.["x-real-ip"]||"unknown").split(",")[0].trim();
}
function safeRequest(req){
  const origin=String(req.headers?.origin||"");
  const host=String(req.headers?.host||"");
  if(origin){
    let u;try{u=new URL(origin)}catch{fail("Origine non valida.","UNAUTHORIZED")}
    if(!host||u.host!==host||!(u.protocol==="https:"||(u.protocol==="http:"&&host.startsWith("localhost"))))
      fail("Origine non autorizzata.","UNAUTHORIZED");
  }
}
function status(error){
  if(error.code==="UNAUTHORIZED")return 401;
  if(error.code==="CONFLICT")return 409;
  if(error.code==="BAD_INPUT")return 400;
  if(error.code==="TOO_MANY")return 429;
  return 503;
}
export async function eventsHandler(req,res){
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  res.setHeader("X-Content-Type-Options","nosniff");
  const action=String(req.query?.action||"list");
  try{
    if(req.method==="GET"&&action==="list"){
      const [state,months]=await Promise.all([readState(),redisCommand(["SMEMBERS",FLYER_MONTHS])]);
      const flyers=Array.isArray(months)?months.filter(m=>MONTH.test(String(m))):[];
      return res.status(200).json({ok:true,...state,flyerMonths:flyers});
    }
    if(req.method==="GET"&&action==="flyer"){
      const month=String(req.query?.month||"");
      if(!MONTH.test(month))fail("Mese non valido.");
      const dataUrl=await redisCommand(["GET",FLYER_KEY(month)]);
      return res.status(200).json({ok:true,month,dataUrl:dataUrl||null});
    }
    if(req.method!=="POST"){
      res.setHeader("Allow","GET, POST");
      return res.status(405).json({ok:false,error:"Metodo non consentito."});
    }
    safeRequest(req);
    const body=req.body&&typeof req.body==="object"&&!Array.isArray(req.body)?req.body:{};
    await adminSession(req,body);
    const bucket=ROOT+"admin-rate:"+crypto.createHash("sha256").update(ip(req)).digest("hex").slice(0,20);
    const hits=Number(await redisCommand(["INCR",bucket]));
    if(hits===1)await redisCommand(["EXPIRE",bucket,"60"]);
    if(hits>30)fail("Troppe richieste: attendi un minuto.","TOO_MANY");
    if(action==="save"){
      if(!Array.isArray(body.events)||body.events.length>200)fail("Massimo 200 eventi.");
      const ids=new Set();
      const events=body.events.map(event=>{
        const item=normalizeEvent(event);
        if(ids.has(item.id))fail("Esistono eventi duplicati.");
        ids.add(item.id);return item;
      }).sort((a,b)=>(a.date+"T"+a.start).localeCompare(b.date+"T"+b.start));
      const expected=Number(body.revision);
      if(!Number.isInteger(expected)||expected<0)fail("Revisione non valida.");
      const state={revision:expected+1,updatedAt:new Date().toISOString(),events};
      const script=[
        "local raw=redis.call('GET',KEYS[1])",
        "local current=0",
        "if raw then",
        " local ok,data=pcall(cjson.decode,raw)",
        " if not ok then return -1 end",
        " current=tonumber(data.revision) or 0",
        "end",
        "if current ~= tonumber(ARGV[1]) then return 0 end",
        "redis.call('SET',KEYS[1],ARGV[2])",
        "return 1"
      ].join("\n");
      const result=Number(await redisCommand(["EVAL",script,"1",DATA_KEY,String(expected),JSON.stringify(state)]));
      if(result===0)fail("Un altro aggiornamento è stato pubblicato. Ricarica il programma e riprova.","CONFLICT");
      if(result!==1)fail("Impossibile salvare il programma.","STORE_ERROR");
      return res.status(200).json({ok:true,...state});
    }
    if(action==="upload"){
      const month=String(body.month||"");
      const image=String(body.dataUrl||"");
      if(!MONTH.test(month))fail("Mese non valido.");
      // JPEG/PNG/WebP data URLs only; never SVG/HTML. Browser converts files to JPEG.
      if(!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)||image.length>650000)
        fail("Locandina non valida o troppo grande (massimo 480 KB).");
      await redisCommand(["SET",FLYER_KEY(month),image]);
      await redisCommand(["SADD",FLYER_MONTHS,month]);
      return res.status(200).json({ok:true,month});
    }
    if(action==="delete-flyer"){
      const month=String(body.month||"");
      if(!MONTH.test(month))fail("Mese non valido.");
      await redisCommand(["DEL",FLYER_KEY(month)]);
      await redisCommand(["SREM",FLYER_MONTHS,month]);
      return res.status(200).json({ok:true,month});
    }
    return res.status(400).json({ok:false,error:"Operazione sconosciuta."});
  }catch(error){
    if(!error.code)console.error("[WS Events]",error);
    return res.status(status(error)).json({
      ok:false,error:error.code&&error.code!=="STORE_ERROR"?error.message:"Archivio serate momentaneamente non disponibile."
    });
  }
}
