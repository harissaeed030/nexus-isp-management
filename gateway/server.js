import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createMikroTikAdapter } from "../backend/src/services/mikrotik-api.js";
const execFileAsync=promisify(execFile);

const json=(res,status,body)=>{const data=JSON.stringify(body);res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","content-length":Buffer.byteLength(data)});res.end(data)};
export function isPrivateWireGuardIPv4(value){
 if(typeof value!=="string")return false;
 const parts=value.split(".");
 if(parts.length!==4||parts.some(p=>! /^\d{1,3}$/.test(p)||Number(p)>255))return false;
 const [a,b]=parts.map(Number);
 return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);
}
function authorized(req,token){
 const supplied=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(typeof token!=="string"||!/^[A-Za-z0-9_-]{32,}$/.test(token)||supplied.length!==token.length)return false;
 const a=Buffer.from(supplied),b=Buffer.from(token);
 return a.length===b.length&&timingSafeEqual(a,b);
}

export async function readVpsWireGuardPeers(iface="wg0",exec=(command,args,options)=>execFileAsync("sudo",["-n","/usr/bin/wg",...args],options)){
 if(!/^[A-Za-z0-9_.-]{1,15}$/.test(iface))throw new Error("Invalid WireGuard interface name");
 const {stdout}=await exec("wg",["show",iface,"dump"],{timeout:3000,maxBuffer:65536});
 const lines=String(stdout).trim().split(/\r?\n/);
 return lines.slice(1).filter(Boolean).map(line=>{
  const p=line.split("\t");
  if(p.length<8||! /^[A-Za-z0-9+/]{43}=$/.test(p[0]))return null;
  const seconds=Number(p[4]),rx=Number(p[5]),tx=Number(p[6]);
  return {publicKey:p[0],endpoint:p[2]==="(none)"?null:p[2],allowedIps:p[3],lastHandshakeAt:Number.isFinite(seconds)&&seconds>0?new Date(seconds*1000).toISOString():null,rx:Number.isFinite(rx)?rx:0,tx:Number.isFinite(tx)?tx:0};
 }).filter(Boolean);
}
export async function publishHandshakeObservations(peers,env,fetchImpl=fetch){
 const url=env.NEXUS_WG_AGENT_URL,token=env.NEXUS_WG_AGENT_TOKEN;
 if(typeof url!=="string"||typeof token!=="string"||token.length<32)return 0;
 let target;try{target=new URL(url);if(target.protocol!=="https:"||!target.pathname.endsWith("/api/wireguard/agent/handshake"))return 0}catch{return 0}
 let sent=0;
 for(const peer of peers){
  if(!peer.lastHandshakeAt)continue;
  try{const r=await fetchImpl(target,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({publicKey:peer.publicKey,handshakeAt:peer.lastHandshakeAt,endpoint:peer.endpoint||""}),redirect:"error",signal:AbortSignal.timeout(5000)});if(r.ok||r.status===409)sent++}catch{}
 }
 return sent;
}
async function collectRouterStatus(env,adapterFactory,wgDump){
 const required=["MIKROTIK_WG_HOST","MIKROTIK_WG_USERNAME","MIKROTIK_WG_PASSWORD","NEXUS_WG_GATEWAY_TOKEN"];
 if(required.some(k=>typeof env[k]!=="string"||!env[k]))throw new Error("Gateway configuration incomplete");
 const host=env.MIKROTIK_WG_HOST;
 if(!isPrivateWireGuardIPv4(host))throw new Error("Router host must be a private WireGuard IPv4 address");
 const api=adapterFactory({host,port:Number(env.MIKROTIK_WG_API_PORT||8729),username:env.MIKROTIK_WG_USERNAME,password:env.MIKROTIK_WG_PASSWORD,timeout:5000,tlsOptions:{rejectUnauthorized:true}});
 try{
  await api.connect();
  const device=await api.test();
  const [interfaces,routerPeers]=await Promise.all([
   api.command("/interface/wireguard/print",{".proplist":".id,name,listen-port,mtu"}),
   api.command("/interface/wireguard/peers/print",{".proplist":".id,public-key,endpoint-address,endpoint-port,allowed-address,last-handshake,rx,tx"})
  ]);
  const vpsPeers=await wgDump(env.WG_INTERFACE||"wg0");
  return {ok:true,checkedAt:new Date().toISOString(),device,wireguard:{interfaces:interfaces.map(x=>({name:x.name,listenPort:x["listen-port"],mtu:x.mtu})),routerPeers:routerPeers.map(x=>({publicKey:x["public-key"],endpointAddress:x["endpoint-address"],endpointPort:x["endpoint-port"],allowedAddress:x["allowed-address"],lastHandshake:x["last-handshake"],rx:x.rx,tx:x.tx})),peers:vpsPeers}};
 }finally{try{api.close()}catch{}}
}
export function startHandshakeObserver({env=process.env,adapterFactory=createMikroTikAdapter,wgDump=readVpsWireGuardPeers,intervalMs=60000,fetchImpl=fetch}={}){
 let busy=false;
 const poll=async()=>{if(busy)return;busy=true;try{const peers=await wgDump(env.WG_INTERFACE||"wg0");await publishHandshakeObservations(peers,env,fetchImpl)}catch{}finally{busy=false}};
 const timer=setInterval(poll,intervalMs);timer.unref?.();void poll();
 return ()=>clearInterval(timer);
}

export function createGatewayServer({env=process.env,adapterFactory=createMikroTikAdapter,wgDump=readVpsWireGuardPeers}={}){
 const attempts=new Map();
 return http.createServer(async(req,res)=>{
  if(req.method!=="GET"||!["/health","/v1/router/status"].includes(new URL(req.url,"http://localhost").pathname))return json(res,404,{error:"Not found"});
  if(!authorized(req,env.NEXUS_WG_GATEWAY_TOKEN))return json(res,401,{error:"Unauthorized"});
  const now=Date.now(),ip=req.socket.remoteAddress||"unknown",bucket=attempts.get(ip)||{start:now,count:0};
  if(now-bucket.start>60000){bucket.start=now;bucket.count=0}bucket.count++;attempts.set(ip,bucket);
  if(bucket.count>30)return json(res,429,{error:"Rate limit exceeded"});
  if(new URL(req.url,"http://localhost").pathname==="/health")return json(res,200,{ok:true,service:"nexus-wireguard-router-gateway"});
  if(!isPrivateWireGuardIPv4(env.MIKROTIK_WG_HOST)||["MIKROTIK_WG_USERNAME","MIKROTIK_WG_PASSWORD","NEXUS_WG_GATEWAY_TOKEN"].some(k=>typeof env[k]!=="string"||!env[k]))return json(res,503,{ok:false,error:"Gateway configuration incomplete or router host is not private"});
  try{
   const data=await collectRouterStatus(env,adapterFactory,wgDump);
   await publishHandshakeObservations(data.wireguard.peers,env);
   return json(res,200,data);
  }catch(error){
   const message=String(error?.message||"");
   return json(res,502,{ok:false,error:"Router or VPS WireGuard status query failed",errorType:["Error","TypeError","RangeError","AbortError"].includes(error?.name)?error.name:"UnknownError"});
  }finally{}

 });
}
if(import.meta.url===`file://${process.argv[1]}`){
 const server=createGatewayServer();
 const stopObserver=startHandshakeObserver();
 process.on("SIGINT",()=>{stopObserver();server.close(()=>process.exit(0))});
 process.on("SIGTERM",()=>{stopObserver();server.close(()=>process.exit(0))});
 const port=Number(process.env.PORT||8787),host=process.env.BIND_HOST||"127.0.0.1";
 server.listen(port,host,()=>process.stdout.write(`NEXUS WireGuard gateway listening on ${host}:${port}\n`));
}
