import test from "node:test";
import assert from "node:assert/strict";
import { createGatewayServer, isPrivateWireGuardIPv4 } from "../server.js";
async function withServer(fn,options={}){
 const server=createGatewayServer({env:{NEXUS_WG_GATEWAY_TOKEN:"x".repeat(40),MIKROTIK_WG_HOST:"10.77.0.2",MIKROTIK_WG_USERNAME:"readonly",MIKROTIK_WG_PASSWORD:"test",...options.env},adapterFactory:options.adapterFactory});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 try{await fn("http://127.0.0.1:"+server.address().port)}finally{await new Promise(r=>server.close(r))}
}
test("rejects missing gateway credentials",async()=>withServer(async base=>{const r=await fetch(base+"/health");assert.equal(r.status,401)}));
test("serves authenticated health without opening router socket",async()=>withServer(async base=>{const r=await fetch(base+"/health",{headers:{authorization:"Bearer "+"x".repeat(40)}});assert.equal(r.status,200);assert.equal((await r.json()).ok,true)}));
test("rejects non-private router targets",async()=>withServer(async base=>{const r=await fetch(base+"/v1/router/status",{headers:{authorization:"Bearer "+"x".repeat(40)}});assert.equal(r.status,503)},{env:{MIKROTIK_WG_HOST:"8.8.8.8"}}));
test("returns read-only router and WireGuard status",async()=>withServer(async base=>{
 const calls=[];const adapterFactory=()=>({connect:async()=>calls.push("connect"),test:async()=>({identity:"NEXUS-RB750",version:"7.25.3",board:"hEX"}),command:async(path)=>{calls.push(path);return path.includes("peers")?[{"public-key":"public","last-handshake":"1m"}]:[{name:"wg-nexus","listen-port":"51821"}]},close:()=>calls.push("close")});
 const server=createGatewayServer({env:{NEXUS_WG_GATEWAY_TOKEN:"x".repeat(40),MIKROTIK_WG_HOST:"10.77.0.2",MIKROTIK_WG_USERNAME:"readonly",MIKROTIK_WG_PASSWORD:"test"},adapterFactory});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 try{const ok=await fetch("http://127.0.0.1:"+server.address().port+"/v1/router/status",{headers:{authorization:"Bearer "+"x".repeat(40)}});const body=await ok.json();assert.equal(ok.status,200);assert.equal(body.device.version,"7.25.3");assert.ok(calls.includes("connect"));}finally{await new Promise(resolve=>server.close(resolve))}
}));

test("accepts only RFC1918 IPv4 ranges",()=>{
 assert.equal(isPrivateWireGuardIPv4("10.77.0.2"),true);
 assert.equal(isPrivateWireGuardIPv4("172.31.1.2"),true);
 assert.equal(isPrivateWireGuardIPv4("192.168.1.1"),true);
 assert.equal(isPrivateWireGuardIPv4("172.15.1.1"),false);
 assert.equal(isPrivateWireGuardIPv4("8.8.8.8"),false);
 assert.equal(isPrivateWireGuardIPv4("10.999.0.1"),false);
});
