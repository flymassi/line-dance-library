import {
  loginLine,resumeLine,inspectLineSession,logoutLine,limitLineLogin,refreshLineCookie,
  normalizeLineUsername,validLineUsername,lineAdminOverview,revokeLineUser
} from "../lib/line-access.js";
import crypto from "node:crypto";
import {normalizeUsername} from "../lib/catalano-store.js";
import {verifyCatalanoSession} from "../lib/catalano-access.js";
import {adventStatus,claimAdventBadge,adventLeaderboard} from "../lib/advent-badges.js";

function equal(a,b) {
  const aa=Buffer.from(String(a)),bb=Buffer.from(String(b));
  return aa.length===bb.length && crypto.timingSafeEqual(aa,bb);
}
function validAdmin(username,password) {
  const required=normalizeUsername(process.env.CATALANO_ADMIN_USER||"max");
  if(normalizeUsername(username)!==required||!password)return false;
  try{
    const configured=JSON.parse(process.env.CATALANO_USERS||process.env.SAGGIO_USERS||"[]");
    return Array.isArray(configured)&&configured.some(item=>
      normalizeUsername(item?.user)===required&&equal(item?.pass,password)
    );
  }catch{return false;}
}

export default async function handler(req,res) {
  res.setHeader("Cache-Control","no-store, no-cache, must-revalidate");
  if (req.method!=="POST") {
    res.setHeader("Allow","POST");
    return res.status(405).json({ok:false,error:"Metodo non consentito"});
  }
  const body=req.body && typeof req.body==="object" && !Array.isArray(req.body) ? req.body : {};
  const action=String(body.action||"");
  try {
    // Reuse the existing serverless endpoint (12-function Hobby limit).
    // The Advent leaderboard lists all signed-in calendar visitors and badge holders. Awarding/ownership requires
    // a verified Line Dance cookie and matching authorized browser device.
    if(action==="advent-leaderboard") {
      return res.status(200).json(await adventLeaderboard());
    }
    if(["advent-status","advent-claim","advent-visibility"].includes(action)) {
      const result=await inspectLineSession(req,body.deviceId);
      if(!result.session) {
        return res.status(401).json({ok:false,code:"AUTH_REQUIRED",
          error:"Accedi a Line Dance per conquistare i badge dell'Avvento."});
      }
      const user=result.session.user;
      if(action==="advent-status") {
        return res.status(200).json({ok:true,...await adventStatus(user)});
      }
      if(action==="advent-visibility") {
        // Compatibility with older cached clients: never hide an account.
        return res.status(200).json({ok:true,...await adventStatus(user)});
      }
      const claim=await claimAdventBadge(user,body.day);
      return res.status(claim.ok?200:409).json(claim);
    }
    if (action==="admin-list" || action==="admin-revoke") {
      const adminSession=await verifyCatalanoSession(req,body.deviceId);
      if(!adminSession?.admin||
         normalizeUsername(adminSession.user)!==normalizeUsername(body.adminUser)||
         !validAdmin(body.adminUser,String(body.adminPassword||""))) {
        return res.status(401).json({ok:false,error:"Autorizzazione amministratore non valida."});
      }
      if(action==="admin-list") {
        return res.status(200).json({ok:true,...await lineAdminOverview()});
      }
      const target=normalizeLineUsername(body.username);
      if(!validLineUsername(target))return res.status(400).json({ok:false,error:"Username non valido"});
      return res.status(200).json({ok:true,revoked:await revokeLineUser(target),username:target});
    }
    if (action==="login") {
      const username=normalizeLineUsername(body.username);
      if (!validLineUsername(username)) {
        return res.status(400).json({ok:false,error:"Inserisci uno username di 2-30 caratteri (lettere, numeri, spazi, punto, trattino o underscore)."});
      }
      const ip=String(req.headers?.["x-forwarded-for"]||req.headers?.["x-real-ip"]||"unknown").split(",")[0].trim();
      if (!await limitLineLogin(ip,username)) {
        return res.status(429).json({ok:false,error:"Troppi accessi ravvicinati. Riprova tra 15 minuti."});
      }
      const session=await loginLine(res,username,body.deviceId);
      return res.status(200).json({ok:true,authenticated:true,...session});
    }
    if (action==="resume") {
      const username=normalizeLineUsername(body.username);
      if (!validLineUsername(username)) {
        return res.status(400).json({ok:false,code:"BAD_USER",error:"Username memorizzato non valido."});
      }
      const ip=String(req.headers?.["x-forwarded-for"]||req.headers?.["x-real-ip"]||"unknown").split(",")[0].trim();
      if (!await limitLineLogin(ip,username)) {
        return res.status(429).json({ok:false,code:"RATE_LIMIT",error:"Troppi tentativi. Riprova tra 15 minuti."});
      }
      const session=await resumeLine(res,username,body.deviceId);
      if (!session) {
        return res.status(409).json({
          ok:false,authenticated:false,code:"DEVICE_CHANGED",
          error:"Questo username è stato usato da un altro dispositivo o disconnesso dall'amministratore. Inseriscilo di nuovo per accedere."
        });
      }
      return res.status(200).json({ok:true,authenticated:true,automatic:true,...session});
    }
    if (action==="verify") {
      const result=await inspectLineSession(req,body.deviceId,body.rememberDevice===true);
      if (!result.session) {
        const code=result.reason==="SAME_DEVICE_STALE" ? "SESSION_SAME_DEVICE_STALE" :
          result.reason==="REPLACED" ? "SESSION_REPLACED" :
          result.reason==="REVOKED" ? "SESSION_REVOKED" : "SESSION_EXPIRED";
        return res.status(401).json({ok:false,authenticated:false,code,
          error:code==="SESSION_REPLACED"
            ? "Un altro dispositivo ha effettuato l'accesso con lo stesso username."
            : "Sessione non attiva. Inserisci nuovamente lo username."});
      }
      refreshLineCookie(req,res);
      return res.status(200).json({ok:true,authenticated:true,...result.session});
    }
    if (action==="logout") {
      await logoutLine(req,res);
      return res.status(200).json({ok:true,authenticated:false});
    }
    return res.status(400).json({ok:false,error:"Azione non valida"});
  } catch(error) {
    if (error.code==="NAME_TAKEN") {
      return res.status(409).json({ok:false,code:error.code,error:error.message});
    }
    if (error.code==="BAD_USER"||error.code==="BAD_DEVICE") {
      return res.status(400).json({ok:false,error:error.message});
    }
    console.error("LINE access error",error);
    return res.status(503).json({ok:false,error:"Servizio di accesso Line Dance momentaneamente non disponibile."});
  }
}