// HSGQ publishes management protocol families but no public G04R API schema or MIB/OID list.
// This adapter intentionally performs no network calls or configuration writes.

/**
 * Classifies a numeric SNMP sysObjectID without making a network request.
 * A matching enterprise number is only a vendor-family hint; it does not
 * certify a particular HSGQ model, firmware, or writable operation.
 */
export function classifyHsgqSnmpIdentity(value) {
 const raw=String(value??"").trim();
 const oid=raw.startsWith(".")?raw.slice(1):raw;
 const arcs=oid.split(".");
 const isNumericOid=arcs.length>0&&arcs.every(arc=>arc.length>0&&[...arc].every(ch=>ch>="0"&&ch<="9"));
 if(!isNumericOid) {
  return {valid:false,vendorFamily:"unknown",enterpriseId:null,g04rDriverVerified:false,reason:"A numeric SNMP sysObjectID is required; a web/cloud URL is not an SNMP OID."};
 }
 const prefix=["1","3","6","1","4","1"];
 if(arcs.length<=prefix.length||!prefix.every((arc,index)=>arcs[index]===arc)) {
  return {valid:true,vendorFamily:"unknown",enterpriseId:null,g04rDriverVerified:false,reason:"The OID is numeric but does not use the standard enterprise OID prefix."};
 }
 const enterpriseId=arcs[prefix.length];
 if(enterpriseId==="50224") {
  return {valid:true,vendorFamily:"hsgq-enterprise",enterpriseId,g04rDriverVerified:false,reason:"HSGQ enterprise family detected. G04R firmware-specific OIDs remain unverified; allow read-only identity checks only."};
 }
 if(enterpriseId==="12170") {
  return {valid:true,vendorFamily:"oem-or-other",enterpriseId,g04rDriverVerified:false,reason:"This enterprise ID is outside the verified HSGQ enterprise family; do not select the experimental HSGQ driver."};
 }
 return {valid:true,vendorFamily:"unknown",enterpriseId,g04rDriverVerified:false,reason:"Enterprise ID is not in the currently documented HSGQ driver family."};
}

export class OltAdapterUnavailableError extends Error{constructor(message="Verified vendor interface details are required before live OLT access."){super(message);this.code="OLT_ADAPTER_UNAVAILABLE";}}
export class HsgqG04rAdapter{
 capabilities(){return{inventory:true,ponInventory:true,onuInventory:true,protocols:["CLI","WEB","SNMP/NMS","HSGQ Cloud"],apiSpecificationVerified:false,liveStatus:false,opticalLevels:false,alarms:false,configurationWrites:false};}
 async testConnection(){throw new OltAdapterUnavailableError("No verified HSGQ-G04R connection API/authentication specification is configured.");}
 async readPonStatus(){throw new OltAdapterUnavailableError("Requires official HSGQ MIB/OIDs or read-only CLI reference.");}
 async readOnuStatus(){throw new OltAdapterUnavailableError("Requires official HSGQ MIB/OIDs or read-only CLI reference.");}
 async readOpticalLevels(){throw new OltAdapterUnavailableError("Exact firmware optical diagnostic fields/OIDs are not verified.");}
 async readAlarms(){throw new OltAdapterUnavailableError("Alarm schema is not verified for this firmware.");}
 async configure(){throw new OltAdapterUnavailableError("Configuration writes are disabled by design.");}
}
const adapters=new Map([["HSGQ:HSGQ-G04R",()=>new HsgqG04rAdapter()]]);
export function registerOltAdapter(vendor,model,factory){if(typeof factory!=="function")throw new TypeError("Adapter factory required.");adapters.set(vendor+":"+model,factory);}
export function getOltAdapter(vendor,model){return adapters.get(vendor+":"+model)?.()||null;}
