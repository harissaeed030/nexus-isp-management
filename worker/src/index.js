// Staging entry point: the production Worker plus one E2E cleanup route.
import { createWorker } from "./production-worker.js";

export async function e2eCleanup({request,env,url,path,m,role,orgId,json,parseBody}){
 if(path!=='/api/e2e/tenant'||m!=='DELETE')return null;
 if(env.ENVIRONMENT!=='staging'||url.hostname!=='nexus-saas-api-staging.harissaeed030.workers.dev')return json({error:'Not Found'},404);
 if(role!=='owner')return json({error:'Owner access required'},403);
 const body=await parseBody(request),org=await env.DB.prepare('SELECT id,slug FROM organizations WHERE id=?').bind(orgId).first();
 if(!org||typeof body?.slug!=='string'||org.slug!==body.slug||!org.slug.startsWith('nexus-stage-'))return json({error:'Not Found'},404);
 const statements=[
  env.DB.prepare('DELETE FROM login_attempts WHERE email IN (SELECT email FROM users WHERE organization_id=?) OR email IN (SELECT email FROM customer_portal_accounts WHERE organization_id=?)').bind(orgId,orgId),
  env.DB.prepare('DELETE FROM ticket_messages WHERE ticket_id IN (SELECT id FROM support_tickets WHERE organization_id=?)').bind(orgId),
  env.DB.prepare('DELETE FROM refunds WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM payments WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM payment_promises WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM invoices WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM subscriptions WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM support_tickets WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM customer_portal_accounts WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM api_keys WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM password_resets WHERE user_id IN (SELECT id FROM users WHERE organization_id=?)').bind(orgId),
  env.DB.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE organization_id=?)').bind(orgId),
  env.DB.prepare('DELETE FROM user_permissions WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM notifications WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM settings WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM pppoe_accounts WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM onu_devices WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM network_devices WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM audit_log WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM customers WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM packages WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM users WHERE organization_id=?').bind(orgId),
  env.DB.prepare('DELETE FROM organizations WHERE id=? AND slug=?').bind(orgId,org.slug)
 ];
 await env.DB.batch(statements);
 return json({success:true,deletedTenant:org.slug})
}

export default createWorker(e2eCleanup);
