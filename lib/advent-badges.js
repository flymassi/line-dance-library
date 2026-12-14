/* Western Spritz Advent 2026 — verified, same-day badges and automatic participation leaderboard. */
import {redisCommand,normalizeUsername} from "./catalano-store.js";

const PREFIX="ws:advent:2026:v1:";
const badgesKey=user=>PREFIX+"badges:"+normalizeUsername(user);
const scoresKey=PREFIX+"scores-public";
const participantsKey=PREFIX+"participants"; // Legacy opt-in set, retained without deletion.
const visitsKey=PREFIX+"calendar-visitors"; // Members who opened the calendar while authenticated.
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
  "redis.call('ZADD',KEYS[2],count,ARGV[3])",
  "redis.call('ZADD',KEYS[4],'NX',0,ARGV[3])",
  "return {awarded,count}"
].join("\n");

export async function adventStatus(username){
  const user=normalizeUsername(username);
  // A verified, signed-in calendar visitor is automatically included.
  // Never delete or reset legacy badge hashes or visibility records.
  const [stored]=await Promise.all([
    redisCommand(["HGETALL",badgesKey(user)]),
    redisCommand(["ZADD",visitsKey,"NX","0",user])
  ]);
  const days=listDays(stored);
  return {user,days,count:days.length,visible:true};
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
    "EVAL",CLAIM_SCRIPT,"4",badgesKey(user),scoresKey,participantsKey,visitsKey,
    String(requested),instant,user
  ]);
  const awarded=Number(Array.isArray(outcome)?outcome[0]:0)===1;
  const status=await adventStatus(user);
  return {ok:true,awarded,day:requested,...status};
}
export async function adventLeaderboard(){
  // Legacy public scores and all verified calendar visitors are retained.
  // Scan existing badge hashes to recover users who earned badges while hidden.
  const [publicScores,visitors]=await Promise.all([
    redisCommand(["ZRANGE",scoresKey,"0","-1"]),
    redisCommand(["ZRANGE",visitsKey,"0","-1"])
  ]);
  const names=new Set([...(Array.isArray(publicScores)?publicScores:[]),
    ...(Array.isArray(visitors)?visitors:[])]);
  let cursor="0";
  do{
    const result=await redisCommand(["SCAN",cursor,"MATCH",PREFIX+"badges:*","COUNT","200"]);
    if(!Array.isArray(result)||result.length<2)throw Error("Advent scan incomplete");
    cursor=String(result[0]);
    for(const key of (Array.isArray(result[1])?result[1]:[])){
      if(typeof key==="string"&&key.startsWith(PREFIX+"badges:"))
        names.add(key.slice((PREFIX+"badges:").length));
    }
  }while(cursor!=="0");
  const valid=[...names].filter(name=>
    /^[\\p{L}\\p{N}][\\p{L}\\p{N}._ -]{1,29}$/u.test(name));
  const entries=await Promise.all(valid.map(async name=>{
    const count=Number(await redisCommand(["HLEN",badgesKey(name)]));
    return {name,badges:Number.isInteger(count)?Math.min(24,Math.max(0,count)):0};
  }));
  entries.sort((a,b)=>b.badges-a.badges||a.name.localeCompare(b.name,"it"));
  return {ok:true,year:YEAR,participants:entries.length,entries};
}
