import { timingSafeEqual } from "node:crypto";
const validKey = v => typeof v === "string" && /^[A-Za-z0-9+/]{43}=$/.test(v);
export const isValidWireGuardIPv4 = v => typeof v === "string" && /^(?:\d{1,3}\.){3}\d{1,3}$/.test(v) && v.split(".").every(part => Number(part) <= 255);
export const isValidWireGuardHost = v => typeof v === "string" && v.length <= 253 && (isValidWireGuardIPv4(v) || (!/^(?:\d+\.){3}\d+$/.test(v) && /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(v)));
export const isValidWireGuardPool = v => typeof v === "string" && /^10\.\d{1,3}\.\d{1,3}\.0\/24$/.test(v) && v.split("/")[0].split(".").every(part => Number(part) <= 255);
export function wireGuardGatewayAddress(pool) { if (!isValidWireGuardPool(pool)) throw new Error("A valid WireGuard /24 pool is required."); return pool.replace(/\.0\/24$/, ".1"); }
const validHost = isValidWireGuardHost;
export function nextWireGuardAddress(rows,pool="10.77.0.0/24") {
 const m=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(pool);
 if(!m||Number(m[5])!==24||m.slice(1,5).some(v=>Number(v)>255))throw new Error("Only a valid IPv4 /24 WireGuard pool is supported.");
 const base=m.slice(1,5).map(Number),used=new Set(rows.map(r=>r.assigned_ip));
 for(let n=2;n<255;n++){const ip=base.slice(0,3).join(".")+"."+n;if(!used.has(ip))return ip;}
 throw new Error("WireGuard address pool is exhausted.");
}
const safeEvent=v=>String(v??"").replace(/[\r\n\t]/g," ").slice(0,180);
function agentAuthorized(req){
 const expected=process.env.NEXUS_WG_AGENT_TOKEN||"",supplied=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(expected.length<32||supplied.length!==expected.length)return false;
 return timingSafeEqual(Buffer.from(supplied),Buffer.from(expected));
}
export function registerWireGuardRoutes(app,{db,auth,id,audit,fail}){
 const ownerOnly=(req,res,next)=>["owner","admin"].includes(req.user?.role)?next():fail(res,403,"WireGuard management is restricted to the NEXUS owner/admin.");
 const siteFor=tenant=>db.prepare("SELECT * FROM wireguard_sites WHERE tenant_id=?").get(tenant);
 const publicPeer=r=>({id:r.id,name:r.name,routerId:r.router_id,publicKey:r.public_key,assignedIp:r.assigned_ip,status:r.status,lastHandshakeAt:r.last_handshake_at,lastEndpoint:r.last_endpoint,provisioningApprovedAt:r.provisioning_approved_at,createdAt:r.created_at});
 const log=(tenant,peer,event,detail)=>db.prepare("INSERT INTO wireguard_events(id,tenant_id,peer_id,event_type,detail) VALUES(?,?,?,?,?)").run(id(),tenant,peer||null,event,safeEvent(detail));
 app.get("/api/v1/wireguard",auth,ownerOnly,(req,res)=>{
  const site=siteFor(req.user.tenant_id);if(!site)return res.json({success:true,configured:false,data:{peers:[]}});
  const now=Date.now(),peers=db.prepare("SELECT * FROM wireguard_peers WHERE tenant_id=? ORDER BY created_at DESC").all(req.user.tenant_id).map(r=>{
   const age=r.last_handshake_at?now-Date.parse(r.last_handshake_at):Infinity;
   const status=r.status==="revoked"?"revoked":age<180000?"online":r.status==="pending"?"pending":r.status==="approved"?"approved":"offline";
   return {...publicPeer(r),status};
  });
  res.json({success:true,configured:true,data:{endpointHost:site.endpoint_host,endpointPort:site.endpoint_port,serverPublicKey:site.server_public_key,addressPool:site.address_pool,enabled:Boolean(site.enabled),peers}});
 });
 app.put("/api/v1/wireguard/site",auth,ownerOnly,(req,res)=>{
  const b=req.body||{};
  if(!validHost(b.endpointHost)||!Number.isInteger(Number(b.endpointPort))||Number(b.endpointPort)<1||Number(b.endpointPort)>65535||!validKey(b.serverPublicKey)||(b.addressPool!==undefined&&!isValidWireGuardPool(b.addressPool)))return fail(res,400,"Provide a valid public endpoint, UDP port, WireGuard server public key and IPv4 /24 pool.");
  const tenant=req.user.tenant_id,old=siteFor(tenant);
  if(old)db.prepare("UPDATE wireguard_sites SET endpoint_host=?,endpoint_port=?,server_public_key=?,address_pool=?,updated_at=CURRENT_TIMESTAMP WHERE tenant_id=?").run(b.endpointHost,Number(b.endpointPort),b.serverPublicKey,b.addressPool||old.address_pool,tenant);
  else db.prepare("INSERT INTO wireguard_sites(id,tenant_id,endpoint_host,endpoint_port,server_public_key,address_pool) VALUES(?,?,?,?,?,?)").run(id(),tenant,b.endpointHost,Number(b.endpointPort),b.serverPublicKey,b.addressPool||"10.77.0.0/24");
  audit(req.user,"configure_wireguard_endpoint","wireguard_site",siteFor(tenant).id);res.json({success:true,data:{configured:true}});
 });
 app.post("/api/v1/wireguard/peers",auth,ownerOnly,(req,res)=>{
  const site=siteFor(req.user.tenant_id),b=req.body||{};if(!site)return fail(res,409,"Configure the public WireGuard endpoint before adding peers.");
  if(typeof b.name!=="string"||!b.name.trim()||b.name.trim().length>80||!validKey(b.publicKey))return fail(res,400,"A peer name and valid WireGuard public key are required.");
  if(b.routerId&&!db.prepare("SELECT id FROM routers WHERE id=? AND tenant_id=?").get(b.routerId,req.user.tenant_id))return fail(res,404,"Router not found in this workspace.");
  if(db.prepare("SELECT id FROM wireguard_peers WHERE site_id=? AND public_key=?").get(site.id,b.publicKey))return fail(res,409,"This public key is already registered.");
  let ip;try{ip=nextWireGuardAddress(db.prepare("SELECT assigned_ip FROM wireguard_peers WHERE site_id=?").all(site.id),site.address_pool)}catch(e){return fail(res,409,e.message)}
  const peerId=id();db.prepare("INSERT INTO wireguard_peers(id,tenant_id,site_id,router_id,name,public_key,assigned_ip) VALUES(?,?,?,?,?,?,?)").run(peerId,req.user.tenant_id,site.id,b.routerId||null,b.name.trim(),b.publicKey,ip);
  log(req.user.tenant_id,peerId,"peer_created","Peer registered; no router configuration was changed.");audit(req.user,"create_wireguard_peer","wireguard_peer",peerId);
  res.status(201).json({success:true,data:publicPeer(db.prepare("SELECT * FROM wireguard_peers WHERE id=?").get(peerId))});
 });
 app.get("/api/v1/wireguard/peers/:id/preview",auth,ownerOnly,(req,res)=>{
  const p=db.prepare("SELECT p.*,s.endpoint_host,s.endpoint_port,s.server_public_key,s.address_pool FROM wireguard_peers p JOIN wireguard_sites s ON s.id=p.site_id WHERE p.id=? AND p.tenant_id=?").get(req.params.id,req.user.tenant_id);
  if(!p)return fail(res,404,"WireGuard peer not found.");if(p.status==="revoked")return fail(res,409,"Revoked peers cannot be provisioned.");
  const safeName=p.name.replace(/[^a-zA-Z0-9 _.-]/g,"");
  const config=["# Preview only - no RouterOS commands executed","/interface wireguard add name=wg-nexus listen-port=51821 mtu=1420","/ip address add address="+p.assigned_ip+"/32 interface=wg-nexus comment=\"NEXUS VPN - "+safeName+"\"","/interface wireguard peers add interface=wg-nexus public-key=\""+p.server_public_key+"\" endpoint-address=\""+p.endpoint_host+"\" endpoint-port="+p.endpoint_port+" allowed-address="+wireGuardGatewayAddress(p.address_pool)+"/32 persistent-keepalive=25s"].join("\n");
  res.json({success:true,data:{peer:publicPeer(p),routerPublicKey:p.public_key,serverPublicKey:p.server_public_key,endpoint:p.endpoint_host+":"+p.endpoint_port,assignedIp:p.assigned_ip,configurationPreview:config,vpsPeerCommand:"wg set wg0 peer "+p.public_key+" allowed-ips "+p.assigned_ip+"/32",warning:"Preview only. No RouterOS command has been executed. Check for existing interfaces, addresses, peers and firewall rules before applying."}});
 });
 app.post("/api/v1/wireguard/peers/:id/approve",auth,ownerOnly,(req,res)=>{
  const p=db.prepare("SELECT * FROM wireguard_peers WHERE id=? AND tenant_id=?").get(req.params.id,req.user.tenant_id);if(!p)return fail(res,404,"WireGuard peer not found.");if(p.status==="revoked")return fail(res,409,"Revoked peer cannot be approved.");
  db.prepare("UPDATE wireguard_peers SET status='approved',provisioning_approved_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(p.id);log(req.user.tenant_id,p.id,"provisioning_approved","Owner/admin explicitly approved manual provisioning.");audit(req.user,"approve_wireguard_provisioning","wireguard_peer",p.id);
  res.json({success:true,data:{id:p.id,status:"approved"}});
 });
 app.delete("/api/v1/wireguard/peers/:id",auth,ownerOnly,(req,res)=>{
  const p=db.prepare("SELECT * FROM wireguard_peers WHERE id=? AND tenant_id=?").get(req.params.id,req.user.tenant_id);if(!p)return fail(res,404,"WireGuard peer not found.");
  db.prepare("UPDATE wireguard_peers SET status='revoked',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(p.id);log(req.user.tenant_id,p.id,"peer_revoked","Peer marked revoked; remove its public key from the VPS endpoint manually.");audit(req.user,"revoke_wireguard_peer","wireguard_peer",p.id);res.json({success:true,data:{id:p.id,status:"revoked"}});
 });
 // VPS-side observer callback. Accepts public-key/handshake metadata only, never private keys.
 app.post("/api/v1/wireguard/agent/handshake",(req,res)=>{
  if(!agentAuthorized(req))return fail(res,401,"Invalid WireGuard observer credential.");
  const b=req.body||{};if(!validKey(b.publicKey)||typeof b.handshakeAt!=="string"||!Number.isFinite(Date.parse(b.handshakeAt)))return fail(res,400,"Valid publicKey and handshakeAt are required.");
  const p=db.prepare("SELECT * FROM wireguard_peers WHERE public_key=? AND status IN ('approved','online','offline')").get(b.publicKey);if(!p)return fail(res,404,"Approved WireGuard peer not found.");
  const parsed=Date.parse(b.handshakeAt),at=new Date(parsed).toISOString();if(parsed>Date.now()+60000)return fail(res,400,"Handshake timestamp is too far in the future.");if(p.last_handshake_at&&parsed<Date.parse(p.last_handshake_at))return fail(res,409,"Stale handshake observation rejected.");
  db.prepare("UPDATE wireguard_peers SET last_handshake_at=?,last_endpoint=?,status='online',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(at,safeEvent(b.endpoint),p.id);
  log(p.tenant_id,p.id,"handshake_verified","VPS observer reported a WireGuard handshake.");res.json({success:true});
 });
 app.get("/api/v1/wireguard/events",auth,ownerOnly,(req,res)=>res.json({success:true,data:db.prepare("SELECT id,peer_id,event_type,detail,created_at FROM wireguard_events WHERE tenant_id=? ORDER BY created_at DESC LIMIT 100").all(req.user.tenant_id)}));
}
