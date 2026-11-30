import test from "node:test";
import assert from "node:assert/strict";
process.env.ROUTER_CREDENTIAL_KEY="11".repeat(32);
const {credentialCrypto,routerWritesEnabled}=await import("../src/routes/mikrotik.routes.js");
const {safeRouterError}=await import("../src/services/mikrotik-api.js");
const {MockMikroTikApi}=await import("../src/services/mock-mikrotik-api.js");
const {permissionFor,roleHasPermission}=await import("../src/lib/permissions.js");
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

test("live PPPoE provisioning is disabled unless explicitly enabled",()=>{
 const previous=process.env.NEXUS_ROUTER_WRITES_ENABLED;
 try {
  delete process.env.NEXUS_ROUTER_WRITES_ENABLED;
  assert.equal(routerWritesEnabled(),false);
  process.env.NEXUS_ROUTER_WRITES_ENABLED="true";
  assert.equal(routerWritesEnabled(),true);
  process.env.NEXUS_ROUTER_WRITES_ENABLED="1";
  assert.equal(routerWritesEnabled(),false);
 } finally {
  if(previous===undefined) delete process.env.NEXUS_ROUTER_WRITES_ENABLED;
  else process.env.NEXUS_ROUTER_WRITES_ENABLED=previous;
 }
});
