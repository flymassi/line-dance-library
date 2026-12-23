import crypto from "node:crypto";
import {redisCommand, redisPipeline, normalizeUsername} from "./catalano-store.js";

const PREFIX = "ws:line:access:v1:";
const COOKIE_SECONDS = 400 * 24 * 60 * 60; // Browser cap; extended on successful verification.
const HISTORY_SECONDS = 45 * 24 * 60 * 60;
const COOKIE = "ws_line_auth";
const usersKey = PREFIX + "users";
const activeKey = name => PREFIX + "active:" + name;
const deviceKey = name => PREFIX + "device:" + name;
const profileKey = name => PREFIX + "profile:" + name;
const historyKey = name => PREFIX + "events:" + name;
const dailyKey = day => PREFIX + "daily:" + day;
const userDailyKey = (name,day) => PREFIX + "user-daily:" + name + ":" + day;
const digest = input => crypto.createHash("sha256").update(String(input)).digest("hex");
const sessionKey = token => PREFIX + "session:" + digest(token);

export function normalizeLineUsername(input) {
  return normalizeUsername(String(input || "").replace(/\s+/g," "));
}
export function validLineUsername(value) {
  const name = normalizeLineUsername(value);
  return name.length >= 2 && name.length <= 30 &&
    /^[\p{L}\p{N}][\p{L}\p{N}._ -]*$/u.test(name);
}
function deviceHash(input) {
  const value = String(input || "").toLowerCase();
  if (!/^[a-f0-9]{32,64}$/.test(value)) {
    const error = new Error("Identificativo dispositivo mancante. Ricarica la pagina.");
    error.code = "BAD_DEVICE";
    throw error;
  }
  return digest(value);
}
function cookieToken(req) {
  const cookies = String(req?.headers?.cookie || "").split(";");
  for (const pair of cookies) {
    const [key,...parts] = pair.trim().split("=");
    if (key===COOKIE) return parts.join("=");
  }
  return "";
}
function setCookie(res, token, age = COOKIE_SECONDS) {
  res.setHeader("Set-Cookie",COOKIE+"="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+age);
}
export function refreshLineCookie(req,res) {
  const token=cookieToken(req);
  if(/^[a-f0-9]{64}$/.test(token))setCookie(res,token);
}
function romeDay(date) {
  const parts=new Intl.DateTimeFormat("en-GB",{
    timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"
  }).formatToParts(date);
  const field=t=>parts.find(p=>p.type===t)?.value||"";
  return field("year")+"-"+field("month")+"-"+field("day");
}
function previousRomeDays(count=30) {
  const today=romeDay(new Date());
  const start=new Date(today+"T12:00:00Z");
  return Array.from({length:count},(_,i)=>{
    const d=new Date(start);
    d.setUTCDate(d.getUTCDate()-i);
    return d.toISOString().slice(0,10);
  });
}
function eventJson(action,at,device="") {
  return JSON.stringify({event:action,at,device:device ? device.slice(-6) : ""});
}
async function appendEvent(name,action,device="") {
  const key=historyKey(name),at=new Date().toISOString();
  await redisCommand(["LPUSH",key,eventJson(action,at,device)]);
  await redisCommand(["LTRIM",key,"0","29"]);
  await redisCommand(["EXPIRE",key,String(HISTORY_SECONDS)]);
}
function getProfileObject(value) {
  if (Array.isArray(value)) {
    const o={};
    for(let i=0;i<value.length-1;i+=2)o[String(value[i])]=value[i+1];
    return o;
  }
  return value && typeof value==="object" ? value : {};
}
function parseEvents(value) {
  return (Array.isArray(value)?value:[]).flatMap(item=>{
    try {
      const e=JSON.parse(item);
      return e && e.at && e.event ? [e] : [];
    } catch { return []; }
  });
}
export async function limitLineLogin(ip,name) {
  const keys=[PREFIX+"ratelimit:ip:"+digest(ip||"unknown").slice(0,20),
    PREFIX+"ratelimit:user:"+digest(name).slice(0,20)];
  const counts=await Promise.all(keys.map(async(key)=>{
    const n=Number(await redisCommand(["INCR",key]));
    await redisCommand(["EXPIRE",key,"900","NX"]);
    return n;
  }));
  return counts[0]<=100 && counts[1]<=25;
}
async function issueLineSession(res, username, deviceId, mode) {
  const name=normalizeLineUsername(username);
  if (!validLineUsername(name)) {
    const e=new Error("Usa uno username di 2-30 caratteri: lettere, numeri, spazi, punto, trattino o underscore.");
    e.code="BAD_USER";throw e;
  }
  const device=deviceHash(deviceId);
  const token=crypto.randomBytes(32).toString("hex");
  const now=Date.now(), at=new Date(now).toISOString(), day=romeDay(new Date(now));
  const session={user:name,device,createdAt:now,expiresAt:null};

  // An active nickname belongs to its authorized browser until logout or admin revocation.
  // A different device cannot take over an already connected nickname.
  // All checks, session issuance and statistics are atomic inside Redis.
  const script=[
    "if ARGV[10] == 'resume' and redis.call('GET',KEYS[8]) ~= ARGV[9] then return 'DEVICE_CHANGED' end",
    "local previous = redis.call('GET',KEYS[2])",
    "local owner = redis.call('GET',KEYS[8])",
    "if previous and owner ~= ARGV[9] then return 'NAME_TAKEN' end",
    "if ARGV[10] == 'login' then redis.call('SET',KEYS[8],ARGV[9]) end",
    "redis.call('SET',KEYS[1],ARGV[1])",
    "redis.call('SET',KEYS[2],ARGV[2])",
    "redis.call('HSET',KEYS[3],'lastLoginAt',ARGV[4])",
    "redis.call('HSETNX',KEYS[3],'firstLoginAt',ARGV[4])",
    "redis.call('HINCRBY',KEYS[3],'totalLogins',1)",
    "redis.call('ZADD',KEYS[4],ARGV[5],ARGV[6])",
    "redis.call('INCR',KEYS[5])",
    "redis.call('EXPIRE',KEYS[5],ARGV[7])",
    "redis.call('INCR',KEYS[6])",
    "redis.call('EXPIRE',KEYS[6],ARGV[7])",
    "redis.call('LPUSH',KEYS[7],ARGV[10] == 'resume' and ARGV[11] or (previous and ARGV[12] or ARGV[8]))",
    "redis.call('LTRIM',KEYS[7],0,29)",
    "redis.call('EXPIRE',KEYS[7],ARGV[7])",
    "return previous or ''"
  ].join("\n");

  const previous=await redisCommand([
    "EVAL",script,"8",sessionKey(token),activeKey(name),profileKey(name),
    usersKey,dailyKey(day),userDailyKey(name,day),historyKey(name),deviceKey(name),
    JSON.stringify(session),digest(token),"0",
    at,String(now),name,String(HISTORY_SECONDS),
    eventJson("login",at,device),device,mode,
    eventJson("auto_resume",at,device),eventJson("login_replaced",at,device)
  ]);
  if (previous==="DEVICE_CHANGED") return null;
  if (previous==="NAME_TAKEN") {
    const e=new Error("Questo nickname è già connesso da un altro dispositivo. Scegline uno diverso oppure chiedi all’amministratore di liberarlo.");
    e.code="NAME_TAKEN";throw e;
  }
  setCookie(res,token);
  return {user:name,expiresAt:session.expiresAt,replaced:!!previous};
}
export async function loginLine(res,username,deviceId) {
  return issueLineSession(res,username,deviceId,"login");
}
export async function resumeLine(res,username,deviceId) {
  return issueLineSession(res,username,deviceId,"resume");
}
export async function inspectLineSession(req, deviceId, rememberDevice = false) {
  const token=cookieToken(req);
  if (!/^[a-f0-9]{64}$/.test(token)) return {session:null,reason:"NO_SESSION"};
  const raw=await redisCommand(["GET",sessionKey(token)]);
  if (!raw) return {session:null,reason:"EXPIRED"};
  let record;
  try {record=JSON.parse(raw);}catch{return{session:null,reason:"EXPIRED"};}
  if (!record?.user||(record.expiresAt&&record.expiresAt<=Date.now()))return{session:null,reason:"EXPIRED"};
  let device;
  try {device=deviceHash(deviceId);}catch{return{session:null,reason:"BAD_DEVICE"};}
  if (device!==record.device) return{session:null,reason:"BAD_DEVICE"};
  const active=await redisCommand(["GET",activeKey(record.user)]);
  if (active!==digest(token)) {
    // Two tabs of the SAME browser share storage/cookies. An in-flight
    // verification from an older cookie must not make the newer tab forget
    // the remembered username and device. Only a genuinely different
    // device (or an admin revoke) should force a new manual login.
    if (active) {
      const allowedDevice=await redisCommand(["GET",deviceKey(record.user)]);
      if (allowedDevice===device) return {session:null,reason:"SAME_DEVICE_STALE"};
    }
    return {session:null,reason:active?"REPLACED":"REVOKED"};
  }
  // One-time migration for sessions created before device remembering existed.
  // Re-check the active token atomically so an admin revoke cannot be undone.
  if (rememberDevice) {
    const script=[
      "if redis.call('GET',KEYS[1]) ~= ARGV[1] then return 0 end",
      "redis.call('SET',KEYS[2],ARGV[2],'NX')",
      "return 1"
    ].join("\n");
    const remembered=await redisCommand([
      "EVAL",script,"2",activeKey(record.user),deviceKey(record.user),digest(token),device
    ]);
    if (Number(remembered)!==1) return {session:null,reason:"REVOKED"};
  }
  // Upgrade still-valid legacy sessions without invalidating the user's login.
  if (record.expiresAt) {
    const script=[
      "if redis.call('GET',KEYS[2]) ~= ARGV[1] then return 0 end",
      "redis.call('SET',KEYS[1],ARGV[2])",
      "redis.call('PERSIST',KEYS[2])",
      "return 1"
    ].join("\n");
    const upgraded=await redisCommand(["EVAL",script,"2",sessionKey(token),activeKey(record.user),
      digest(token),JSON.stringify({...record,expiresAt:null})]);
    if(Number(upgraded)!==1)return {session:null,reason:"REVOKED"};
  }
  return {session:{user:record.user,expiresAt:null},reason:null};
}
export async function logoutLine(req,res) {
  const token=cookieToken(req);
  if (/^[a-f0-9]{64}$/.test(token)) {
    const raw=await redisCommand(["GET",sessionKey(token)]);
    let record;
    try {record=JSON.parse(raw||"null");}catch{}
    if (record?.user) {
      const script=[
        "redis.call('DEL',KEYS[1])",
        "if redis.call('GET',KEYS[2]) == ARGV[1] then",
        " redis.call('DEL',KEYS[2],KEYS[3])",
        " return 1",
        "end",
        "return 0"
      ].join("\n");
      const wasActive=await redisCommand([
        "EVAL",script,"3",sessionKey(token),activeKey(record.user),deviceKey(record.user),digest(token)
      ]);
      if (wasActive===1) await appendEvent(record.user,"logout",record.device);
    } else await redisCommand(["DEL",sessionKey(token)]);
  }
  setCookie(res,"",0);
}
export async function revokeLineUser(username) {
  const name=normalizeLineUsername(username);
  if (!validLineUsername(name)) return false;
  const prior=await redisCommand(["DEL",activeKey(name),deviceKey(name)]);
  if (Number(prior)>0) await appendEvent(name,"admin_revoked");
  return Number(prior)>0;
}
export async function lineAdminOverview() {
  const days=previousRomeDays(30);
  const [names, daily]=await Promise.all([
    redisCommand(["ZREVRANGE",usersKey,"0","-1"]),
    redisPipeline(days.map(day=>["GET",dailyKey(day)]))
  ]);
  const entries=Array.isArray(names)?names:[];
  const today=days[0], users=[];
  for(let i=0;i<entries.length;i+=10) {
    const batch=entries.slice(i,i+10);
    const records=await Promise.all(batch.map(async name=>{
      const [raw,active,todayRaw,events]=await Promise.all([
        redisCommand(["HGETALL",profileKey(name)]),
        redisCommand(["GET",activeKey(name)]),
        redisCommand(["GET",userDailyKey(name,today)]),
        redisCommand(["LRANGE",historyKey(name),"0","9"])
      ]);
      const profile=getProfileObject(raw);
      return {user:name,sessionActive:!!active,totalLogins:Number(profile.totalLogins||0),
        todayLogins:Number(todayRaw||0),
        firstLoginAt:String(profile.firstLoginAt||""),
        lastLoginAt:String(profile.lastLoginAt||""),
        events:parseEvents(events)};
    }));
    users.push(...records);
  }
  const timeline=days.map((day,i)=>({day,logins:Number(daily[i]||0)})).reverse();
  return {
    users,
    stats:{
      activeSessions:users.filter(u=>u.sessionActive).length,
      usersTracked:users.length,
      loginsToday:Number(daily[0]||0),
      logins30days:timeline.reduce((sum,d)=>sum+d.logins,0)
    },
    daily:timeline,
    period:"Europe/Rome",
    historyDays:45
  };
}
