/* Western Spritz Advent 2026 — verified, same-day badges and opt-in leaderboard. */
import {redisCommand,normalizeUsername} from "./catalano-store.js";

const PREFIX="ws:advent:2026:v1:";
const badgesKey=user=>PREFIX+"badges:"+normalizeUsername(user);
const scoresKey=PREFIX+"scores-public";
const participantsKey=PREFIX+"participants";
const YEAR=2026;
const TIMEZONE="Europe/Rome";

function romeDate(date=new Date()){
  const parts=new Intl.DateTimeFormat("en-GB",{
    timeZone:TIMEZONE,year:"numeric",month:"2-digit",day:"2-digit"
  }).formatToParts(date);
  const number=type=>Number(parts.find(p=>p.type===type)?.value||0);
  return {year:number("year"),month:number("month"),day:number("day")};
}
function dayNumber(value){
  const n=Number(value);
  return Number.isInteger(n)&&n>=1&&n<=24?n:0;
}
function listDays(value){
  const pairs=Array.isArray(value)?value:
    value&&typeof value==="object"?Object.entries(value).flat():[];
  const result=[];
  for(let i=0;i+1<pairs.length;i+=2){
    const day=dayNumber(pairs[i]);
    if(day && typeof pairs[i+1]==="string" && pairs[i+1].length>=10)result.push(day);
  }
  return [...new Set(result)].sort((a,b)=>a-b);
}
const CLAIM_SCRIPT=[
  "local awarded=redis.call('HSETNX',KEYS[1],ARGV[1],ARGV[2])",
  "local count=redis.call('HLEN',KEYS[1])",
  "if redis.call('SISMEMBER',KEYS[3],ARGV[3])==1 then",
  "  redis.call('ZADD',KEYS[2],count,ARGV[3])",
  "end",
  "return {awarded,count}"
].join("\n");
const VISIBILITY_SCRIPT=[
  "if ARGV[1]=='1' then",
  "  redis.call('SADD',KEYS[3],ARGV[2])",
  "  redis.call('ZADD',KEYS[2],redis.call('HLEN',KEYS[1]),ARGV[2])",
  "else",
  "  redis.call('SREM',KEYS[3],ARGV[2])",
  "  redis.call('ZREM',KEYS[2],ARGV[2])",
  "end",
  "return 1"
].join("\n");

export async function adventStatus(username){
  const user=normalizeUsername(username);
  const [stored,visible]=await Promise.all([
    redisCommand(["HGETALL",badgesKey(user)]),
    redisCommand(["SISMEMBER",participantsKey,user])
  ]);
  const days=listDays(stored);
  return {user,days,count:days.length,visible:Number(visible)===1};
}
export async function claimAdventBadge(username,day){
  const user=normalizeUsername(username);
  const requested=dayNumber(day);
  const today=romeDate();
  if(!requested)return {ok:false,code:"BAD_DAY",error:"Giorno non valido."};
  if(today.year!==YEAR||today.month!==12||today.day!==requested){
    return {ok:false,awarded:false,code:"NOT_TODAY",day:requested,today,
      error:"Il badge si conquista soltanto nella data indicata, secondo l'ora di Roma."};
  }
  const instant=new Date().toISOString();
  const outcome=await redisCommand([
    "EVAL",CLAIM_SCRIPT,"3",badgesKey(user),scoresKey,participantsKey,
    String(requested),instant,user
  ]);
  const awarded=Number(Array.isArray(outcome)?outcome[0]:0)===1;
  const status=await adventStatus(user);
  return {ok:true,awarded,day:requested,...status};
}
export async function setAdventVisibility(username,visible){
  const user=normalizeUsername(username);
  await redisCommand(["EVAL",VISIBILITY_SCRIPT,"3",badgesKey(user),scoresKey,participantsKey,
    visible?"1":"0",user]);
  return {ok:true,...await adventStatus(user)};
}
export async function adventLeaderboard(){
  const raw=await redisCommand(["ZREVRANGE",scoresKey,"0","49","WITHSCORES"]);
  const pairs=Array.isArray(raw)?raw:[];
  const entries=[];
  for(let i=0;i+1<pairs.length;i+=2){
    const name=String(pairs[i]||"").trim();
    const score=Number(pairs[i+1]);
    if(!name||!/^[\p{L}\p{N}][\p{L}\p{N}._ -]{1,29}$/u.test(name))continue;
    if(!Number.isInteger(score)||score<0||score>24)continue;
    entries.push({name,badges:score});
  }
  return {ok:true,year:YEAR,participants:entries.length,entries};
}
