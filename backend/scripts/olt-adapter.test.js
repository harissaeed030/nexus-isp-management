import test from "node:test";
import assert from "node:assert/strict";
process.env.OLT_CREDENTIAL_KEY="22".repeat(32);
const {oltCredentialCrypto}=await import("../src/routes/olt.routes.js");
const {HsgqG04rAdapter,OltAdapterUnavailableError,registerOltAdapter,getOltAdapter}=await import("../src/services/olt-adapters.js");
test("OLT management credentials use authenticated encryption",()=>{const encrypted=oltCredentialCrypto.encrypt("private-olt-password");assert.notEqual(encrypted,"private-olt-password");assert.equal(oltCredentialCrypto.decrypt(encrypted),"private-olt-password");});
test("OLT credential ciphertext tampering is rejected",()=>{const encrypted=oltCredentialCrypto.encrypt("secret"),parts=encrypted.split("."),ciphertext=Buffer.from(parts[2],"base64url");ciphertext[0]^=1;parts[2]=ciphertext.toString("base64url");assert.throws(()=>oltCredentialCrypto.decrypt(parts.join(".")));});
test("HSGQ adapter declares published protocol families without claiming live support",()=>{const a=new HsgqG04rAdapter(),c=a.capabilities();assert.deepEqual(c.protocols,["CLI","WEB","SNMP/NMS","HSGQ Cloud"]);assert.equal(c.apiSpecificationVerified,false);assert.equal(c.liveStatus,false);assert.equal(c.configurationWrites,false);});
test("HSGQ adapter refuses unverified reads and all writes",async()=>{const a=new HsgqG04rAdapter();await assert.rejects(()=>a.readOnuStatus(),OltAdapterUnavailableError);await assert.rejects(()=>a.readOpticalLevels(),OltAdapterUnavailableError);await assert.rejects(()=>a.configure(),OltAdapterUnavailableError);});
test("vendor adapter registry is extensible",()=>{registerOltAdapter("TEST","MODEL",()=>({capabilities:()=>({test:true})}));assert.deepEqual(getOltAdapter("TEST","MODEL").capabilities(),{test:true});});

test("HSGQ identity validation rejects cloud URLs as SNMP sysObjectID",()=>{
 const {classifyHsgqSnmpIdentity}=await import("../src/services/olt-adapters.js");
 const result=classifyHsgqSnmpIdentity("http://example.invalid:30064/#/login");
 assert.equal(result.valid,false);
 assert.equal(result.g04rDriverVerified,false);
});
test("HSGQ enterprise identity is only a family hint, not G04R certification",()=>{
 const {classifyHsgqSnmpIdentity}=await import("../src/services/olt-adapters.js");
 const result=classifyHsgqSnmpIdentity(".1.3.6.1.4.1.50224.1.1");
 assert.equal(result.valid,true);
 assert.equal(result.enterpriseId,"50224");
 assert.equal(result.vendorFamily,"hsgq-enterprise");
 assert.equal(result.g04rDriverVerified,false);
});
test("OEM enterprise identity is not accepted as HSGQ driver confirmation",()=>{
 const {classifyHsgqSnmpIdentity}=await import("../src/services/olt-adapters.js");
 const result=classifyHsgqSnmpIdentity("1.3.6.1.4.1.12170.2");
 assert.equal(result.vendorFamily,"oem-or-other");
 assert.equal(result.g04rDriverVerified,false);
});
