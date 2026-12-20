import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { createMikroTikAdapter } from "../backend/src/services/mikrotik-api.js";

const json=(res,status,body)=>{const data=JSON.stringify(body);res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","content-length":Buffer.byteLength(data)});res.end(data)};
export function isPrivateWireGuardIPv4(value){
 if(typeof value!=="string")return false;
 const parts=value.split(".");
 if(parts.length!==4||parts.some(p=>!/^\\d{1,3}$/.test(p)||Number(p)>255))return false;
 const [a,b]=parts.map(Number);
 return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);
}
function authorized(req,token){
 const supplied=(req.headers.authorization||"").replace(/^Bearer\\s+/i,"");
 if(typeof token!=="string"||!/^[A-Za-z0-9_-]{32,}$/.test(token)||supplied.length!==token.length)return false;
 const a=Buffer.from(supplied),b=Buffer.from(token);
 return a.length===b.length&&timingSafeEqual(a,b);
}
export function createGatewayServer({env=process.env,adapterFactory=createMikroTikAdapter}={}){
 const attempts=new Map();
 return http.createServer(async(req,res)=>{
  if(req.method!=="GET"||!["/health","/v1/router/status"].includes(new URL(req.url,"http://localhost").pathname))return json(res,404,{error:"Not found"});
  if(!authorized(req,env.NEXUS_WG_GATEWAY_TOKEN))return json(res,401,{error:"Unauthorized"});
  const now=Date.now(),ip=req.socket.remoteAddress||"unknown",bucket=attempts.get(ip)||{start:now,count:0};
  if(now-bucket.start>60000){bucket.start=now;bucket.count=0}bucket.count++;attempts.set(ip,bucket);
  if(bucket.count>30)return json(res,429,{error:"Rate limit exceeded"});
  if(new URL(req.url,"http://localhost").pathname==="/health")return json(res,200,{ok:true,service:"nexus-wireguard-router-gateway"});
  const required=["MIKROTIK_WG_HOST","MIKROTIK_WG_USERNAME","MIKROTIK_WG_PASSWORD","NEXUS_WG_GATEWAY_TOKEN"];
  if(required.some(k=>typeof env[k]!=="string"||!env[k]))return json(res,503,{error:"Gateway configuration incomplete"});
  const host=env.MIKROTIK_WG_HOST;
  if(!/^(?:10|172|192)\./.test(host)||/[\s/]/.test(host))return json(res,503,{error:"Router host must be a private WireGuard IPv4 address"});
  let api;
  try{
   api=adapterFactory({host,port:Number(env.MIKROTIK_WG_API_PORT||8729),username:env.MIKROTIK_WG_USERNAME,password:env.MIKROTIK_WG_PASSWORD,timeout:5000,tlsOptions:{rejectUnauthorized:true}});
   await api.connect();
   const device=await api.test();
   const [interfaces,peers]=await Promise.all([
    api.command("/interface/wireguard/print",{".proplist":".id,name,listen-port,mtu"}),
    api.command("/interface/wireguard/peers/print",{".proplist":".id,public-key,endpoint-address,endpoint-port,allowed-address,last-handshake,rx,tx"})
   ]);
   return json(res,200,{ok:true,checkedAt:new Date().toISOString(),device,wireguard:{interfaces:interfaces.map(x=>({name:x.name,listenPort:x["listen-port"],mtu:x.mtu})),peers:peers.map(x=>({publicKey:x["public-key"],endpointAddress:x["endpoint-address"],endpointPort:x["endpoint-port"],allowedAddress:x["allowed-address"],lastHandshake:x["last-handshake"],rx:x.rx,tx:x.tx}))}});
  }catch(error){
   return json(res,502,{ok:false,error:"Router connection or read-only status query failed",errorType:["Error","TypeError","RangeError","AbortError"].includes(error?.name)?error.name:"UnknownError"});
  }finally{try{api?.close()}catch{}}
 });
}
if(import.meta.url===`file://${process.argv[1]}`){
 const server=createGatewayServer();
 const port=Number(process.env.PORT||8787),host=process.env.BIND_HOST||"127.0.0.1";
 server.listen(port,host,()=>process.stdout.write(`NEXUS WireGuard gateway listening on ${host}:${port}\n`));
}
