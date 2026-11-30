/* Western Spirit Events — programme, monthly flyer and safe admin persistence. */
import {redisCommand} from "./catalano-store.js";
import {verifyCatalanoSession} from "./catalano-access.js";
import crypto from "node:crypto";

const ROOT="ws:western-spirit:events:v1:";
const DATA_KEY=ROOT+"programme";
const FLYER_KEY=month=>ROOT+"flyer:"+month;
const FLYER_MONTHS=ROOT+"flyer-months";
const SEED=[
 {id:"ws-20261204",date:"2026-12-04",start:"21:30",end:"",title:"Serata Western Spirit",venue:"JÁ Club (Eschilo 2)",address:"",notes:"Dalle 21:30 in poi.",label:"Serata"},
 {id:"ws-20261208",date:"2026-12-08",start:"11:00",end:"17:30",title:"Giornata di ballo",venue:"Città del West",address:"",notes:"Dalle 11:00 alle 17:30.",label:"Serata"},
 {id:"ws-20261211",date:"2026-12-11",start:"21:30",end:"",title:"Serata solo avanzati!",venue:"Saturno Dancing",address:"",notes:"Quinto, Master e Catalan! Dalle 21:30.",label:"Avanzati"},
 {id:"ws-20261213",date:"2026-12-13",start:"11:00",end:"17:30",title:"Festa di Natale con pranzo",venue:"Salsedine",address:"",notes:"Welcome Beginners e mercatino. Dalle 11:00 alle 17:30.",label:"Festa di Natale"},
 {id:"ws-20261220",date:"2026-12-20",start:"18:00",end:"23:00",title:"Serata con cena",venue:"JÁ Club (Eschilo 2)",address:"",notes:"Con cena. Dalle 18:00 alle 23:00.",label:"Con cena"},
 {id:"ws-20261227",date:"2026-12-27",start:"14:30",end:"18:30",title:"Pomeriggio di ballo con Playlist",venue:"Salsedine",address:"",notes:"Dalle 14:30 alle 18:30.",label:"Playlist"}
];
const SEED_STATE={revision:0,events:SEED,updatedAt:null};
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
