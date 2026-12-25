import net from "node:net";
import test from "node:test";
import assert from "node:assert/strict";
process.env.ROUTER_CREDENTIAL_KEY="11".repeat(32);
const {credentialCrypto,routerWritesEnabled}=await import("../src/routes/mikrotik.routes.js");
const {MikroTikApi,safeRouterError}=await import("../src/services/mikrotik-api.js");
const {MockMikroTikApi}=await import("../src/services/mock-mikrotik-api.js");
const {permissionFor,roleHasPermission}=await import("../src/lib/permissions.js");
test("MikroTik provisioning is opt-in and disabled by default",()=>{assert.equal(routerWritesEnabled({}),false);assert.equal(routerWritesEnabled({NEXUS_ROUTER_WRITES_ENABLED:"false"}),false);assert.equal(routerWritesEnabled({NEXUS_ROUTER_WRITES_ENABLED:"true"}),true);});
test("router credentials encrypt and decrypt with authenticated encryption",()=>{const a=credentialCrypto.encrypt("secret-router-password");assert.notEqual(a,"secret-router-password");assert.equal(credentialCrypto.decrypt(a),"secret-router-password");});
test("router encryption rejects modified authentication tag",()=>{const [iv,tag,data]=credentialCrypto.encrypt("secret").split(".");const changedTag=(tag[0]==="A"?"B":"A")+tag.slice(1);assert.throws(()=>credentialCrypto.decrypt([iv,changedTag,data].join(".")));});
test("router encryption rejects modified ciphertext",()=>{const [iv,tag,data]=credentialCrypto.encrypt("secret").split(".");const changedData=(data[0]==="A"?"B":"A")+data.slice(1);assert.throws(()=>credentialCrypto.decrypt([iv,tag,changedData].join(".")));});
test("router credentials reject malformed segment counts and base64url",()=>{const valid=credentialCrypto.encrypt("secret");const [iv,tag,data]=valid.split(".");for(const payload of [valid+".extra",iv+"."+tag,iv+"."+tag+".",iv+"!."+tag+"."+data,"."+tag+"."+data,iv+"."+tag.slice(1)+"."+data])assert.throws(()=>credentialCrypto.decrypt(payload));});
test("router credentials reject invalid IV and authentication-tag lengths",()=>{const [iv,tag,data]=credentialCrypto.encrypt("secret").split(".");assert.throws(()=>credentialCrypto.decrypt([iv.slice(1),tag,data].join(".")));assert.throws(()=>credentialCrypto.decrypt([iv,tag.slice(1),data].join(".")));});
test("router errors redact password-like values",()=>{assert.match(safeRouterError(new Error("login password=hunter2 rejected")),/password=\[REDACTED\]/);});
test("mock adapter is deterministic and explicitly separate from live source",async()=>{const mock=new MockMikroTikApi({"/ppp/active/print":[{name:"demo"}]});await mock.connect();assert.deepEqual(await mock.command("/ppp/active/print"),[{name:"demo"}]);assert.equal((await mock.test()).source,"mock");assert.equal(mock.calls.length,1);mock.close();});

test("router inventory and live provisioning use distinct permissions",()=>{
 assert.equal(permissionFor("/api/v1/routers","GET"),"routers.read");
 assert.equal(permissionFor("/api/v1/routers","POST"),"routers.manage");
 assert.equal(permissionFor("/api/v1/routers/abc/logs","GET"),"routers.read");
 assert.equal(permissionFor("/api/v1/routers/abc/test","POST"),"routers.provision");
 assert.equal(permissionFor("/api/v1/routers/abc/pppoe/secrets","POST"),"routers.provision");
 assert.equal(permissionFor("/api/v1/routers/abc/sync","GET"),"routers.provision");
 assert.equal(roleHasPermission("noc","routers.provision"),true);
 assert.equal(roleHasPermission("technician","routers.provision"),false);
 assert.equal(roleHasPermission("billing","routers.provision"),false);
});


// Fake RouterOS server on loopback. reply(n) returns the sentences for the nth request.
const encode=words=>Buffer.concat([...words.map(w=>Buffer.concat([Buffer.from([Buffer.byteLength(w)]),Buffer.from(w)])),Buffer.from([0])]);
async function fakeRouter(t,reply){
 const sockets=new Set();let count=0;
 const server=net.createServer(socket=>{
  sockets.add(socket);socket.on("close",()=>sockets.delete(socket));socket.on("error",()=>{});
  socket.on("data",()=>{for(const words of reply(++count,socket)||[])socket.write(encode(words));});
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 t.after(async()=>{for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(resolve));});
 const api=new MikroTikApi({host:"127.0.0.1",port:server.address().port,username:"test",password:"test",timeout:60,secure:false});
 t.after(()=>api.close());
 const closed=async()=>{for(let i=0;i<50&&sockets.size;i++)await new Promise(r=>setTimeout(r,10));return sockets.size===0;};
 return {api,closed,port:server.address().port};
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const loginThen=sentences=>n=>n===1?[["!done"]]:sentences;

test("a TLS handshake that never completes times out and releases the socket",async t=>{
 const router=await fakeRouter(t,()=>[]);
 const api=new MikroTikApi({host:"127.0.0.1",port:router.port,username:"t",password:"t",timeout:60});
 await assert.rejects(api.connect(),/connection timed out/i);
 assert.equal(await router.closed(),true);
});
test("a connected router that stays silent at login times out and is closed",async t=>{
 const router=await fakeRouter(t,()=>[]);
 await assert.rejects(router.api.connect(),/operation timed out/i);
 assert.equal(await router.closed(),true);
});
test("a router that goes silent after login times out, and later commands fail at once",async t=>{
 const router=await fakeRouter(t,loginThen([]));
 await router.api.connect();
 await assert.rejects(router.api.command("/ppp/active/print"),/operation timed out/i);
 await assert.rejects(router.api.command("/ppp/active/print"),/operation timed out/i);
 assert.equal(await router.closed(),true);
});
test("connection refusal is propagated",async()=>{
 const server=net.createServer();await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const {port}=server.address();await new Promise(r=>server.close(r));
 const api=new MikroTikApi({host:"127.0.0.1",port,username:"t",password:"t",timeout:200,secure:false});
 await assert.rejects(api.connect(),{code:"ECONNREFUSED"});
});
test("successful responses are parsed and idling past the timeout is harmless",async t=>{
 const router=await fakeRouter(t,loginThen([["!re","=name=demo"],["!done"]]));
 await router.api.connect();
 await pause(150);
 assert.deepEqual(await router.api.command("/ppp/active/print"),[{name:"demo"}]);
});
test("a trap is reported and does not corrupt the next command",async t=>{
 const router=await fakeRouter(t,n=>n===2?[["!trap","=message=no such item"],["!done"]]:[["!done"]]);
 await router.api.connect();
 await assert.rejects(router.api.command("/bad"),/no such item/);
 assert.deepEqual(await router.api.command("/good"),[]);
});
test("a dropped connection is propagated",async t=>{
 const router=await fakeRouter(t,(n,socket)=>{if(n===1)return[["!done"]];socket.end();});
 await router.api.connect();
 await assert.rejects(router.api.command("/x"),/closed connection/i);
});
test("a slow trickle of bytes cannot outlast the whole-command deadline",async t=>{
 let drip;t.after(()=>clearInterval(drip));
 const router=await fakeRouter(t,(n,socket)=>{
  if(n===1)return[["!done"]];
  socket.write(Buffer.from([100]));drip=setInterval(()=>{if(!socket.destroyed)socket.write("x");},15);
 });
 const api=new MikroTikApi({host:"127.0.0.1",port:router.port,username:"t",password:"t",timeout:60,commandTimeout:200,secure:false});
 t.after(()=>api.close());
 await api.connect();
 await assert.rejects(api.command("/x"),/deadline exceeded/i);
 clearInterval(drip);
 assert.equal(await router.closed(),true);
});
