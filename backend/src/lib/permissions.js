export const PERMISSIONS = [
  { key: "dashboard.read", group: "Dashboard", label: "View dashboard" },
  { key: "customers.read", group: "Customers", label: "View customers" },
  { key: "customers.create", group: "Customers", label: "Add customers" },
  { key: "customers.update", group: "Customers", label: "Edit customers" },
  { key: "customers.delete", group: "Customers", label: "Delete customers" },
  { key: "packages.read", group: "Packages", label: "View packages" },
  { key: "packages.manage", group: "Packages", label: "Create and edit packages" },
  { key: "subscriptions.read", group: "Subscriptions", label: "View subscriptions" },
  { key: "subscriptions.manage", group: "Subscriptions", label: "Create and change subscriptions" },
  { key: "billing.read", group: "Billing", label: "View invoices and payments" },
  { key: "invoices.create", group: "Billing", label: "Create invoices" },
  { key: "payments.create", group: "Billing", label: "Record payments" },
  { key: "billing.adjust", group: "Billing", label: "Create credit notes and reconcile payments" },
  { key: "refunds.manage", group: "Billing", label: "Record payment reversals and refunds" },
  { key: "billing.reconcile", group: "Billing", label: "Reconcile unallocated payments and financial records" },
  { key: "billing.generate", group: "Billing", label: "Generate monthly invoices" },
  { key: "reports.read", group: "Reports", label: "View financial reports" },
  { key: "tickets.read", group: "Support", label: "View complaints" },
  { key: "tickets.manage", group: "Support", label: "Create and update complaints" },
  { key: "routers.read", group: "Network", label: "View router inventory" },
  { key: "routers.manage", group: "Network", label: "Add, edit and delete router records" },
  { key: "routers.provision", group: "Network", label: "Manage PPPoE users and connections" },
  { key: "olts.read", group: "Network", label: "View OLT and ONU inventory" },
  { key: "olts.manage", group: "Network", label: "Manage OLT and ONU records" },
  { key: "acs.manage", group: "Network", label: "Manage ACS connections and TR-069 actions" },
  { key: "audit.read", group: "Administration", label: "View activity log" },
  { key: "notifications.manage", group: "Communication", label: "Manage notification templates and delivery" },
  { key: "operations.read", group: "ISP Operations", label: "View coverage, applications, collections and stock" },
  { key: "operations.manage", group: "ISP Operations", label: "Manage coverage, applications, partners, field work and stock" },
  { key: "collections.read", group: "Collections", label: "View field collections and payment promises" },
  { key: "collections.manage", group: "Collections", label: "Record collections and manage payment promises" },
  { key: "ai.chat", group: "AI Assistant", label: "Use the NEXUS AI assistant" }
];
export const permissionKeys = new Set(PERMISSIONS.map(item => item.key));
export const ROLE_PERMISSIONS = {
  owner: ["*"],
  admin: ["*"],
  billing: ["dashboard.read","customers.read","packages.read","subscriptions.read","billing.read","invoices.create","payments.create","billing.adjust","refunds.manage","billing.reconcile","billing.generate","reports.read","notifications.manage","operations.read","collections.read","collections.manage"],
  noc: ["dashboard.read","customers.read","packages.read","subscriptions.read","subscriptions.manage","tickets.read","tickets.manage","routers.read","routers.manage","routers.provision","olts.read","olts.manage","operations.read","operations.manage","collections.read"],
  support: ["dashboard.read","customers.read","packages.read","subscriptions.read","tickets.read","tickets.manage","operations.read"],
  technician: ["dashboard.read","customers.read","subscriptions.read","tickets.read","tickets.manage","routers.read","olts.read","operations.read"],
  staff: ["dashboard.read"]
};
export function roleHasPermission(role, permission) {
  const allowed=ROLE_PERMISSIONS[role]||[];
  return allowed.includes("*")||allowed.includes(permission);
}
export function hasPermission(db,user,permission) {
  if(!permission)return false;
  if(user.role==="owner")return true;
  const override=db.prepare("SELECT allowed FROM user_permissions WHERE tenant_id=? AND user_id=? AND permission=?").get(user.tenant_id,user.id,permission);
  return override?Number(override.allowed)===1:roleHasPermission(user.role,permission);
}
export function getEffectivePermissions(db,user) {
  const overrides=new Map(db.prepare("SELECT permission,allowed FROM user_permissions WHERE tenant_id=? AND user_id=?").all(user.tenant_id,user.id).map(row=>[row.permission,Number(row.allowed)===1]));
  return PERMISSIONS.map(item=>{
    const defaultAllowed=roleHasPermission(user.role,item.key),overridden=overrides.has(item.key);
    return {...item,defaultAllowed,allowed:overridden?overrides.get(item.key):defaultAllowed,overridden};
  });
}
export function permissionFor(path,method) {
  const verb=String(method||"GET").toUpperCase();
  const matches=base=>path===base||path.startsWith(base+"/");
  if(path==="/api/v1/dashboard")return verb==="GET"?"dashboard.read":null;
  if(matches("/api/v1/ai"))return ["GET","POST"].includes(verb)?"ai.chat":null;
  if(matches("/api/v1/exports")){
    if(verb!=="GET")return null;
    if(path==="/api/v1/exports/customers.csv")return "customers.read";
    if(path==="/api/v1/exports/invoices.csv"||path==="/api/v1/exports/payments.csv")return "billing.read";
    if(path==="/api/v1/exports/tickets.csv")return "tickets.read";
    return null;
  }
  if(matches("/api/v1/operations/collections")||matches("/api/v1/operations/payment-promises"))return verb==="GET"?"collections.read":["POST","PATCH"].includes(verb)?"collections.manage":null;
  if(matches("/api/v1/operations"))return verb==="GET"?"operations.read":["POST","PATCH"].includes(verb)?"operations.manage":null;
  if(matches("/api/v1/customers"))return ({GET:"customers.read",POST:"customers.create",PATCH:"customers.update",DELETE:"customers.delete"})[verb]||null;
  if(matches("/api/v1/packages"))return verb==="GET"?"packages.read":["POST","PATCH"].includes(verb)?"packages.manage":null;
  if(matches("/api/v1/subscriptions"))return verb==="GET"?"subscriptions.read":["POST","PATCH"].includes(verb)?"subscriptions.manage":null;
  if(matches("/api/v1/invoices"))return verb==="GET"?"billing.read":verb==="POST"?"invoices.create":null;
  if(matches("/api/v1/payments"))return verb==="GET"?"billing.read":verb==="POST"?"payments.create":null;
  if(matches("/api/v1/financial/ledger"))return verb==="GET"?"billing.read":null;
  if(path==="/api/v1/financial/aging")return verb==="GET"?"reports.read":null;
  if(path==="/api/v1/financial/reconciliation")return verb==="GET"?"billing.reconcile":null;
  if(path==="/api/v1/reports/financial")return verb==="GET"?"reports.read":null;
  if(matches("/api/v1/credit-notes"))return verb==="GET"?"billing.read":verb==="POST"?"billing.adjust":null;
  if(matches("/api/v1/payment-reversals"))return verb==="GET"?"billing.read":verb==="POST"?"refunds.manage":null;
  if(matches("/api/v1/unallocated-payments"))return verb==="GET"?"billing.read":verb==="POST"?"billing.adjust":null;
  if(path==="/api/v1/billing/generate")return verb==="POST"?"billing.generate":null;
  if(path==="/api/v1/billing/runs")return verb==="GET"?"billing.read":null;
  const ticketDraftId=path.startsWith("/api/v1/tickets/")&&path.endsWith("/ai-draft")?path.slice("/api/v1/tickets/".length,-"/ai-draft".length):"";
  if(ticketDraftId&&!ticketDraftId.includes("/"))return verb==="POST"?"tickets.read":null;
  if(matches("/api/v1/tickets"))return verb==="GET"?"tickets.read":["POST","PATCH"].includes(verb)?"tickets.manage":null;
  if(matches("/api/v1/routers")) {
    if(path === "/api/v1/routers") {
      return ({GET:"routers.read",POST:"routers.manage",PATCH:"routers.manage",DELETE:"routers.manage"})[verb] || null;
    }
    if(path.endsWith("/sync") && verb === "GET") return "routers.provision";
    if(verb === "GET") return "routers.read";
    if(["POST","PATCH"].includes(verb)) return "routers.provision";
    return null;
  }
  if(matches("/api/v1/acs")||matches("/api/v1/tr069"))return verb==="GET"?"olts.read":["POST","PATCH","DELETE"].includes(verb)?"olts.manage":null;
  if(matches("/api/v1/olts")||matches("/api/v1/onus")||matches("/api/v1/pons")||matches("/api/v1/olt-alarms"))return verb==="GET"?"olts.read":["POST","PATCH","DELETE"].includes(verb)?"olts.manage":null;
  if(matches("/api/v1/portal-admin"))return ["POST"].includes(verb)?"customers.update":null;
  if(matches("/api/v1/notifications"))return ["GET","POST","PATCH"].includes(verb)?"notifications.manage":null;
  if(path==="/api/v1/reports/summary")return verb==="GET"?"reports.read":null;
  if(path==="/api/v1/audit-logs")return verb==="GET"?"audit.read":null;
  return null;
}