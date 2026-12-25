(() => {
const $=(s,r=document)=>r.querySelector(s),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let api=(()=>{const local=["localhost","127.0.0.1"].includes(location.hostname),saved=(localStorage.getItem("nexus_api")||sessionStorage.getItem("nexus_api"));if(local&&saved)return saved;if(!local){localStorage.removeItem("nexus_api");sessionStorage.removeItem("nexus_api")}return location.port==="4000"?location.origin:(local?"http://127.0.0.1:4000":"https://nexus-saas-api.harissaeed030.workers.dev")})();
// Explicit login link: clear any previously remembered browser session once.
if(new URLSearchParams(location.search).get("login")==="1"){
  localStorage.removeItem("nexus_token");
  sessionStorage.removeItem("nexus_token");
  history.replaceState(null,"",location.pathname+location.hash);
}
// Keep authentication per browser session; discard stale persistent tokens from older builds.
localStorage.removeItem("nexus_token");
let token=sessionStorage.getItem("nexus_token")||"";
let view="dashboard";
let tr069Search="",tr069Status="";
const shell=$(".app-shell"),content=$(".content"),toast=$("#toast");
const menuButton=$("#menuBtn"),sidebar=$("#sidebar");
// Logout is delegated from document so it still works if the sidebar is re-rendered.
document.addEventListener("click",event=>{
  const target=event.target instanceof Element?event.target:null;
  const button=target?.closest("#nxLogout");
  if(!button)return;
  event.preventDefault();
  event.stopPropagation();
  if(button.disabled)return;
  button.disabled=true;
  const activeToken=token;
  // Revoke the server session in the background; local sign-out remains immediate.
  try{
    if(activeToken){
      fetch(api.replace(/\/$/,"")+"/api/v1/auth/logout",{
        method:"POST",
        headers:{Authorization:"Bearer "+activeToken},
        keepalive:true
      }).catch(()=>{});
    }
  }catch(_){}
  localStorage.removeItem("nexus_token");
  sessionStorage.removeItem("nexus_token");
  token="";
  document.querySelector(".nx-ai-launch")?.remove();
  document.querySelector(".nx-ai-panel")?.remove();
  // Force a clean navigation through the dedicated login route. This also
  // replaces any stale dashboard DOM restored by the mobile PWA cache.
  window.location.replace("/?login=1");
});
let menuBackdrop=null;
function closeMenu(){
  if(!sidebar)return;
  sidebar.classList.remove("open");
  menuButton?.setAttribute("aria-expanded","false");
  menuBackdrop?.remove();
  menuBackdrop=null;
}
function openMenu(){
  if(!sidebar||!menuButton)return;
  sidebar.classList.add("open");
  menuButton.setAttribute("aria-expanded","true");
  if(!menuBackdrop){
    menuBackdrop=document.createElement("button");
    menuBackdrop.type="button";
    menuBackdrop.className="nx-menu-backdrop";
    menuBackdrop.setAttribute("aria-label","Close navigation");
    menuBackdrop.addEventListener("click",closeMenu);
    document.body.append(menuBackdrop);
  }
}
if(menuButton&&sidebar){
  menuButton.type="button";
  menuButton.setAttribute("aria-controls","sidebar");
  menuButton.setAttribute("aria-expanded","false");
  menuButton.addEventListener("click",()=>sidebar.classList.contains("open")?closeMenu():openMenu());
  sidebar.querySelectorAll(".nav-item").forEach(link=>link.addEventListener("click",closeMenu));
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMenu()});
  window.addEventListener("resize",()=>{if(window.innerWidth>760)closeMenu()});
}
const menuStyle=document.createElement("style");
menuStyle.textContent=".nx-menu-backdrop{position:fixed;inset:0;z-index:40;border:0;background:rgba(3,18,31,.48);touch-action:manipulation}@media(min-width:761px){.nx-menu-backdrop{display:none}}@media(max-width:760px){.sidebar{z-index:50}.menu-btn{position:relative;z-index:60;display:grid;place-items:center;width:42px;height:42px;min-width:42px;border-radius:10px;background:#eaf5f3;color:#0b756d;font-size:21px}.menu-btn:focus-visible{outline:3px solid #24c6b4;outline-offset:2px}}";
document.head.append(menuStyle);

const st=document.createElement("style");st.textContent=".nx-auth{position:fixed;inset:0;z-index:99;background:#f4f8f6;display:grid;place-items:center;padding:18px}.nx-card,.nx-panel,.nx-kpi{background:white;border:1px solid #e5eeea;border-radius:12px;padding:16px;margin:12px 0}.nx-card{width:min(100%,430px);padding:24px}.nx-form,.nx-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.nx-form{display:grid}.nx-form input,.nx-row input,.nx-row select{padding:10px;border:1px solid #dce7e2;border-radius:7px;min-width:120px}.nx-btn{border:0;border-radius:7px;background:#137e62;color:white;padding:10px 14px;font-weight:700}.nx-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.nx-kpi small{display:block;color:#82918e}.nx-kpi b{font-size:22px}.nx-table{border-collapse:collapse;width:100%;min-width:520px}.nx-table th,.nx-table td{text-align:left;padding:10px;border-bottom:1px solid #edf2ef;font-size:11px}.nx-table th{color:#82918e;font-size:9px}@media(max-width:650px){.nx-grid{grid-template-columns:repeat(2,1fr)}}.nx-customer-name{border:0;background:transparent;color:#287fb4;font:700 12px Arial;padding:2px 0;cursor:pointer;text-align:left}.nx-customer-name span{color:#87949b;margin-left:5px}.nx-customer-menu{position:relative;z-index:3;background:#fff;border:1px solid #e1e9ed;border-radius:8px;box-shadow:0 8px 24px #20374418;padding:5px;margin-top:7px;min-width:190px}.nx-customer-menu[hidden]{display:none}.nx-customer-menu button{display:block;width:100%;text-align:left;border:0;background:#fff;padding:9px 10px;border-radius:5px;color:#42545d;font-size:11px;cursor:pointer}.nx-customer-menu button:hover{background:#f0f6fa;color:#1684c4}.nx-customer-menu button.danger{color:#c34f4f}.nx-customer-overlay{position:fixed;inset:0;background:#142a3580;z-index:120;display:grid;place-items:center;padding:16px}.nx-customer-dialog{width:min(100%,620px);max-height:85vh;overflow:auto;background:#fff;border-radius:12px;box-shadow:0 20px 70px #102b3a40}.nx-customer-dialog-head{position:sticky;top:0;background:#fff;padding:15px 18px;border-bottom:1px solid #e8edf0;display:flex;justify-content:space-between;align-items:center}.nx-customer-dialog-head button{border:0;background:#f2f5f7;border-radius:6px;font-size:20px;width:30px;height:30px}.nx-customer-dialog-body{padding:16px}.nx-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.nx-detail-grid div{background:#f6f8fa;border-radius:7px;padding:11px}.nx-detail-grid small,.nx-detail-grid b{display:block}.nx-detail-grid small{font-size:9px;color:#819099;margin-bottom:5px}.nx-detail-grid b{font-size:12px;overflow-wrap:anywhere}";document.head.append(st);const acsStyle=document.createElement("style");acsStyle.textContent=".nx-acs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.nx-acs-device{padding:13px;border:1px solid #e6edf0;border-radius:9px;background:#fff}.nx-acs-device b,.nx-acs-device small{display:block}.nx-acs-device small{margin-top:5px;color:#81919a;font-size:10px}.nx-acs-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.nx-acs-actions button{border:1px solid #dce7eb;border-radius:6px;background:#f7fafb;padding:7px 9px;color:#315263;font-size:10px}.nx-acs-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.nx-acs-form input{min-width:0;width:100%;padding:10px;border:1px solid #dce5ea;border-radius:7px}.nx-acs-wide{grid-column:1/-1}@media(max-width:650px){.nx-acs-grid,.nx-acs-form{grid-template-columns:1fr}}";document.head.append(acsStyle);
function msg(t){if(toast){toast.textContent=t;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2400)}}
async function call(path,opt={}){let h={"Content-Type":"application/json",...(opt.headers||{})};if(token)h.Authorization="Bearer "+token;const method=String(opt.method||"GET").toUpperCase();let r;try{r=await fetch(api.replace(/\/$/,"")+path,{...opt,headers:h});}catch(error){if(method==="GET"&&window.NexusOffline){const cacheKey=api+"|"+(token||"anonymous")+"|"+path;const cached=await window.NexusOffline.get(cacheKey);if(cached){cached._offline=true;return cached;}}const detail=(error&&typeof error.message==="string"&&error.message.trim())?error.message.trim():(error?.name||"Network request failed");throw Error(method==="GET"?"Could not reach the API ("+detail+"). Check your internet connection and API address.":"API connection failed ("+detail+"). App: "+location.origin+" · API: "+api+". Check internet, API address, and browser connection permissions.");}let d=await r.json().catch(()=>({error:"Invalid server response"}));if(!r.ok||d.success===false)throw Error(d.error||"Request failed");if(method==="GET"&&window.NexusOffline){const cacheKey=api+"|"+(token||"anonymous")+"|"+path;window.NexusOffline.put(cacheKey,d).catch(()=>{});}return d;}
function resetForm(){
 let p=$("#nxAuth");if(!p){auth(false);p=$("#nxAuth")}
 const apiHost=(()=>{try{return new URL(api).hostname}catch{return ""}})();
 if(["localhost","127.0.0.1","::1"].includes(apiHost)){
  p.innerHTML='<div class="nx-card"><h1>NEXUS</h1><p>Local SQLite account recovery</p><p>Local mode mein email reset service configured nahin hai. Owner password ko safely reset karne ke liye Termux mein project folder se yeh command chalayein:</p><pre style="white-space:pre-wrap;background:#f3f7f5;padding:12px;border-radius:8px">cd backend && npm run auth:reset -- owner@example.com</pre><p>Email ki jagah apna registered owner email likhein. Tool password ko hidden prompt mein lega aur existing sessions sign out karega.</p><button id="nxResetBack" class="nx-btn" type="button">Back to sign in</button></div>';
  $("#nxResetBack").onclick=()=>auth(false);
  return;
 }
 const linkedToken=new URLSearchParams(location.hash.slice(1)).get("reset")||"";
 if(linkedToken){
  p.innerHTML='<div class="nx-card"><h1>NEXUS</h1><p>Set a new password</p><form id="nxResetConsume" class="nx-form"><input type="hidden" name="token" value="'+esc(linkedToken)+'"><label>New password (10–256 characters)<input name="newPassword" type="password" required minlength="10" maxlength="256" autocomplete="new-password"></label><button class="nx-btn">Update password</button></form><p id="nxResetErr" role="status" style="color:#b64e3b"></p><button id="nxResetBack" class="nx-btn" type="button">Back to sign in</button></div>';
  $("#nxResetBack").onclick=()=>{history.replaceState(null,"",location.pathname+location.search);auth(false)};
  $("#nxResetConsume").onsubmit=async e=>{
   e.preventDefault();const button=e.currentTarget.querySelector("button");button.disabled=true;
   try{
    await call("/api/v1/auth/reset-password",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});
    history.replaceState(null,"",location.pathname+location.search);
    p.innerHTML='<div class="nx-card"><h1>Password updated</h1><p>Ab naye password se sign in karein. Aapke purane sessions band kar diye gaye hain.</p><button id="nxResetDone" class="nx-btn" type="button">Back to sign in</button></div>';
    $("#nxResetDone").onclick=()=>auth(false);
   }catch(error){$("#nxResetErr").textContent=error.message;button.disabled=false}
  };
  return;
 }
 p.innerHTML='<div class="nx-card"><h1>NEXUS</h1><p>Account recovery</p><p>Apna registered email enter karein. Agar account active hai aur email service configured hai to one-time reset link bheja jayega.</p><form id="nxResetRequest" class="nx-form"><label>Email<input name="email" type="email" required maxlength="254" autocomplete="email"></label><label>Workspace slug (agar same email multiple ISPs par hai)<input name="workspaceSlug" maxlength="60" autocomplete="organization"></label><button class="nx-btn">Send reset link</button></form><p id="nxResetErr" role="status" style="color:#b64e3b"></p><button id="nxResetBack" class="nx-btn" type="button">Back to sign in</button></div>';
 $("#nxResetBack").onclick=()=>auth(false);
 $("#nxResetRequest").onsubmit=async e=>{
  e.preventDefault();const button=e.currentTarget.querySelector("button");button.disabled=true;
  try{const result=await call("/api/v1/auth/password-reset/request",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});$("#nxResetErr").textContent=result.message||"If an active account matches, reset instructions will be sent."}
  catch(error){$("#nxResetErr").textContent=error.message}
  finally{button.disabled=false}
 };
}
function auth(setup=false){let p=$("#nxAuth");if(!p){p=document.createElement("div");p.id="nxAuth";p.className="nx-auth";document.body.append(p)}if(shell)shell.style.display="none";p.innerHTML='<div class="nx-card"><h1>NEXUS</h1><p>ISP Management · Unified workspace</p><form id="nxLogin" class="nx-form"><label>API address<input name="api" required value="'+esc(api)+'"></label>'+(setup?'<label>Company<input name="companyName" required value="Vancom Networks"></label><label>Owner name<input name="fullName" required></label>':'<label>Workspace slug (optional if your email is unique)<input name="workspace" maxlength="60" autocomplete="organization"></label>')+'<label>Email<input name="email" type="email" required></label><label>Password<input name="password" type="password" required minlength="'+(setup?10:1)+'"></label><button class="nx-btn">'+(setup?"Create owner account":"Sign in")+'</button></form><p id="nxErr" style="color:#b64e3b"></p>'+(setup?'':'<button id="nxResetHelp" class="nx-btn" type="button">Forgot password?</button> ')+'<button id="nxToggle" class="nx-btn" type="button">'+(setup?"Back to sign in":"First time? Set up Nexus")+'</button><p>Password private rakhein; chat mein share na karein.</p></div>';$("#nxToggle").onclick=()=>auth(!setup);$("#nxResetHelp")?.addEventListener("click",resetForm);$("#nxLogin").onsubmit=async e=>{e.preventDefault();let b=Object.fromEntries(new FormData(e.currentTarget));api=b.api.replace(/\/+$/,"");if(new URL(api).hostname.endsWith("pages.dev")){api="https://nexus-saas-api.harissaeed030.workers.dev";b.api=api;e.currentTarget.elements.api.value=api;}try{let d=await call(setup?"/api/v1/setup":"/api/v1/auth/login",{method:"POST",body:JSON.stringify(b)});token=d.token;localStorage.setItem("nexus_api",api);sessionStorage.setItem("nexus_token",token);sessionStorage.setItem("nexus_api",api);p.remove();shell.style.display="";initAiAssistant();load("dashboard")}catch(x){$("#nxErr").textContent=x.message}}}
const money=n=>"₨ "+Number(n||0).toLocaleString("en-PK");
function table(head,rows){return '<div class="nx-panel" style="overflow:auto"><table class="nx-table"><thead><tr>'+head.map(x=>"<th>"+x+"</th>").join("")+'</tr></thead><tbody>'+(rows||'<tr><td colspan="'+head.length+'">No records found.</td></tr>')+'</tbody></table></div>'}
function showCustomerPanel(title,body){content.querySelector("#nxCustomerPanel")?.remove();content.insertAdjacentHTML("beforeend",'<div class="nx-customer-overlay" id="nxCustomerPanel"><section class="nx-customer-dialog"><div class="nx-customer-dialog-head"><b>'+esc(title)+'</b><button type="button" id="nxCustomerClose">×</button></div><div class="nx-customer-dialog-body">'+body+'</div></section></div>');$("#nxCustomerClose").onclick=()=>$("#nxCustomerPanel").remove();$("#nxCustomerPanel").onclick=e=>{if(e.target.id==="nxCustomerPanel")e.currentTarget.remove()}}
function page(title,sub,body){content.innerHTML='<div class="page-heading"><div><p class="eyebrow">NEXUS WORKSPACE</p><h1>'+title+'</h1><p class="subheading">'+sub+'</p></div><button class="nx-btn" id="nxRefresh">Refresh</button></div>'+body;$("#nxRefresh").onclick=()=>load(view)}
async function load(v){view=v;try{
if(v==="dashboard"){
 const settled=await Promise.allSettled([call("/api/v1/dashboard"),call("/api/v1/reports/summary"),call("/api/v1/subscriptions"),call("/api/v1/invoices"),call("/api/v1/payments"),call("/api/v1/tickets")]);
 if(settled[0].status!=="fulfilled") throw settled[0].reason;
 const stats=settled[0].value.stats;
 const report=settled[1].status==="fulfilled"?settled[1].value.data:{monthlyRevenue:[],outstandingPkr:0};
 const subscriptions=settled[2].status==="fulfilled"?settled[2].value.data:[];
 const invoices=settled[3].status==="fulfilled"?settled[3].value.data:[];
 const payments=settled[4].status==="fulfilled"?settled[4].value.data:[];
 const tickets=settled[5].status==="fulfilled"?settled[5].value.data:[];
 const today=new Date().toISOString().slice(0,10);
 const inactive=Math.max(0,Number(stats.customers||0)-Number(stats.activeCustomers||0));
 const months=Array.isArray(report.monthlyRevenue)?report.monthlyRevenue.slice(0,6).reverse():[];
 const maxRevenue=Math.max(1,...months.map(x=>Number(x.revenue)||0));
 const bars=months.map(x=>'<div class="was-bar-col"><b>'+money(x.revenue)+'</b><i style="height:'+Math.max(3,Math.round((Number(x.revenue)||0)/maxRevenue*100))+'%"></i><small>'+esc(x.month)+'</small></div>').join("");
 const packageCounts={};subscriptions.filter(x=>x.status==="active").forEach(x=>{const name=x.package_name||"Unassigned";packageCounts[name]=(packageCounts[name]||0)+1});
 const packageEntries=Object.entries(packageCounts).sort((a,b)=>b[1]-a[1]).slice(0,6);
 const maxPackage=Math.max(1,...packageEntries.map(x=>x[1]));
 const packageBars=packageEntries.map(([name,count])=>'<div class="was-package-row"><span>'+esc(name)+'</span><div><i style="width:'+Math.round(count/maxPackage*100)+'%"></i></div><b>'+count+'</b></div>').join("");
 const dueInvoices=invoices.filter(x=>x.status!=="paid").sort((a,b)=>String(a.due_date||"").localeCompare(String(b.due_date||"")));
 const todayPayments=payments.filter(x=>String(x.received_at||"").slice(0,10)===today);
 const openTickets=tickets.filter(x=>["open","in_progress"].includes(x.status));
 const promiseRows=dueInvoices.slice(0,8).map(x=>'<tr><td>'+esc(x.customer_name||"—")+'</td><td>'+esc(x.invoice_number||"—")+'</td><td>'+esc(x.due_date||"—")+'</td><td>'+money(x.amount_pkr)+'</td><td>'+esc(x.status)+'</td></tr>').join("");
 const collectionRows=todayPayments.slice(0,8).map(x=>'<tr><td>'+esc(x.customer_name||"—")+'</td><td>'+money(x.amount_pkr)+'</td><td>'+esc(x.method||"—")+'</td><td>'+esc(x.received_at||"—")+'</td></tr>').join("");
 const complaintRows=openTickets.slice(0,8).map(x=>'<tr><td>'+esc(x.customer_name||"—")+'</td><td>'+esc(x.subject||"—")+'</td><td>'+esc(x.priority||"normal")+'</td><td>'+esc(x.status||"open")+'</td></tr>').join("");
 const promiseBody=settled[3].status==="fulfilled"?table(["CUSTOMER","INVOICE","DUE DATE","AMOUNT","STATUS"],promiseRows):'<div class="was-empty">Invoice list is not available for this account role.</div>';
 const collectionBody=settled[4].status==="fulfilled"?table(["CUSTOMER","AMOUNT","METHOD","RECEIVED"],collectionRows):'<div class="was-empty">Payment list is not available for this account role.</div>';
 const complaintBody=settled[5].status==="fulfilled"?table(["CUSTOMER","COMPLAINT","PRIORITY","STATUS"],complaintRows):'<div class="was-empty">Complaint list is not available for this account role.</div>';
 page("Dashboard","Your network at a glance · Live data from your Nexus workspace.",'<div class="nx-video-dashboard"><section class="nx-video-hero"><div><span class="nx-video-eyebrow">WELCOME BACK</span><h2>Your ISP, at a glance.</h2><p>Monitor customers, collections and network operations from one place.</p></div><div class="nx-hero-meta"><span class="nx-live-dot"></span><b>LIVE WORKSPACE</b><small>'+new Date().toLocaleDateString("en-GB")+'</small></div></section><div class="nx-video-kpis"><article><span class="nx-kpi-icon">♙</span><small>Total Customers</small><b>'+stats.customers+'</b><em>Registered accounts</em></article><article><span class="nx-kpi-icon">⌁</span><small>Active Users</small><b>'+stats.activeCustomers+'</b><em>Active connections</em></article><article><span class="nx-kpi-icon">₨</span><small>Total Revenue</small><b>'+money(stats.revenuePkr)+'</b><em>Recorded payments</em></article><article><span class="nx-kpi-icon">▤</span><small>Invoices</small><b>'+invoices.length+'</b><em>'+dueInvoices.length+' awaiting payment</em></article></div><section class="nx-video-activity"><div class="nx-video-section-head"><div><span>WORKSPACE PULSE</span><h3>Activity overview</h3></div><small>Updated '+new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})+'</small></div><div class="nx-video-activity-grid"><article><small>Collected today</small><b>'+money(todayPayments.reduce((sum,x)=>sum+(Number(x.amount_pkr)||0),0))+'</b><span>'+todayPayments.length+' payment records</span></article><article><small>Outstanding invoices</small><b>'+dueInvoices.length+'</b><span>'+money(report.outstandingPkr)+' receivables</span></article><article><small>Open complaints</small><b>'+openTickets.length+'</b><span>Require follow-up</span></article><article><small>Inactive customers</small><b>'+inactive+'</b><span>Not currently active</span></article></div></section><section class="was-panel was-collections"><div class="was-tabs" role="tablist"><button type="button" class="selected" data-dash-tab="promise">▣ Promise Date / Due</button><button type="button" data-dash-tab="collection">▣ Today’s Collection</button><button type="button" data-dash-tab="operators">♟ Operators Collection</button><button type="button" data-dash-tab="complaints">⚠ Complaints</button></div><div class="was-toolbar"><b id="wasTabTitle">Due payments & follow-up</b><span>'+new Date().toLocaleDateString("en-GB")+'</span></div><div id="wasTabBody">'+promiseBody+'</div></section><div class="was-dashboard-grid"><section class="was-panel"><h3>Connection Summary</h3><p>Subscriber connection status overview</p><div class="was-donut" style="--active:'+(stats.customers?Math.round(stats.activeCustomers/stats.customers*100):0)+'%"></div><div class="was-legend"><span>● Active '+stats.activeCustomers+'</span><span>● Not active '+inactive+'</span></div></section><section class="was-panel"><h3>Exciting Features of <b>Nexus</b></h3><div class="was-feature-list">'+[["User Profiles","Customer details and subscriber management"],["New Queries","Track new connection requests"],["Area Allocation","Organize service areas and field teams"],["Bills Creator","Generate monthly customer invoices"],["Users Collections","Record and reconcile payments"],["TR-069 / ACS","ONU remote management integration"]].map(x=>'<div class="was-feature"><i>✦</i><span><b>'+x[0]+'</b><small>'+x[1]+'</small></span></div>').join("")+'</div></section></div><div class="nx-video-chart-grid"><section class="was-panel was-monthly"><h3>Revenue analytics</h3><p>Last 6 months · Recorded customer payments in PKR</p><div class="was-bars">'+(bars||'<div class="was-empty">No monthly payment records available yet.</div>')+'</div></section><section class="was-panel"><h3>Users package wise</h3><p>Active subscriber distribution by internet package</p><div class="was-package-chart">'+(packageBars||'<div class="was-empty">No active package subscriptions found yet.</div>')+'</div></section></div><div class="nx-video-bottom-grid"><section class="was-panel nx-video-announcements"><div class="nx-video-section-head"><div><span>WORKSPACE UPDATES</span><h3>Announcements</h3></div><span class="nx-section-mark">✦</span></div><div class="was-empty">No announcements have been published yet.</div></section><section class="was-panel nx-video-moderation"><div class="nx-video-section-head"><div><span>SUPPORT & MODERATION</span><h3>Open complaints</h3></div><b class="nx-count-pill">'+openTickets.length+'</b></div>'+(complaintRows?table(["CUSTOMER","COMPLAINT","PRIORITY","STATUS"],complaintRows):'<div class="was-empty">No open complaints. Your support queue is clear.</div>')+'</section></div></div>');

 const tabButtons=content.querySelectorAll("[data-dash-tab]");
 tabButtons.forEach(button=>button.addEventListener("click",()=>{
  tabButtons.forEach(b=>b.classList.toggle("selected",b===button));
  const key=button.dataset.dashTab,body=$("#wasTabBody"),title=$("#wasTabTitle");
  if(key==="promise"){title.textContent="Due payments & follow-up";body.innerHTML=promiseBody}
  else if(key==="collection"){title.textContent="Payments received today";body.innerHTML=collectionBody}
  else if(key==="complaints"){title.textContent="Open customer complaints";body.innerHTML=complaintBody}
  else{title.textContent="Operator collections";body.innerHTML='<div class="was-empty">Operator-wise collection tracking will appear when staff collection allocation is added. No sample figures are shown.</div>'}
 }));
}
if(v==="customers"){
 let currentPage=1;
 const renderCustomers=async(pageNo=1)=>{
  currentPage=pageNo;
  const params=new URLSearchParams({page:String(pageNo),pageSize:"20"});
  const form=$("#nxCustomerFilters");
  if(form){const values=Object.fromEntries(new FormData(form));Object.entries(values).forEach(([k,val])=>{if(val)params.set(k,val)})}
  const result=await call("/api/v1/customers?"+params.toString()),d=result.data,p=result.pagination;
  const rows=d.map(x=>'<tr><td><button type="button" class="nx-customer-name" data-profile="'+esc(x.id)+'">'+esc(x.full_name)+'</button><small style="display:block;color:#8a9aa3">'+esc(x.account_number||x.customer_code)+'</small></td><td>'+esc(x.phone||"—")+'</td><td>'+esc(x.coverage_area||"—")+'</td><td>'+esc(x.connection_status||"pending")+'</td><td>'+esc(x.status)+'</td><td><button class="nx-btn" data-edit="'+esc(x.id)+'">Edit</button> <button class="nx-btn" data-delete="'+esc(x.id)+'">Delete</button> <button class="nx-btn" data-toggle="'+esc(x.id)+'">'+(x.status==="active"?"Disable":"Activate")+'</button></td></tr>').join("");
  const pager='<div class="nx-row" style="justify-content:space-between;padding:12px 3px"><small>Showing '+(p.total?((p.page-1)*p.pageSize+1):0)+'–'+Math.min(p.page*p.pageSize,p.total)+' of '+p.total+' customers · Page '+p.page+' / '+Math.max(1,p.totalPages)+'</small><div><button class="nx-btn" id="nxPrev" '+(p.page<=1?"disabled":"")+'>Previous</button> <button class="nx-btn" id="nxNext" '+(p.page>=p.totalPages?"disabled":"")+'>Next</button></div></div>';
  const tableHtml=table(["CUSTOMER / ACCOUNT","PHONE","COVERAGE AREA","CONNECTION","ACCOUNT STATUS","ACTIONS"],rows);
  const old=$("#nxCustomerResults");if(old)old.innerHTML=tableHtml+pager;
  $("#nxPrev")?.addEventListener("click",()=>renderCustomers(currentPage-1));
  $("#nxNext")?.addEventListener("click",()=>renderCustomers(currentPage+1));
  content.querySelectorAll("[data-profile]").forEach(btn=>btn.onclick=()=>showProfile(btn.dataset.profile));
  content.querySelectorAll("[data-edit]").forEach(btn=>btn.onclick=()=>editCustomer(btn.dataset.edit));
  content.querySelectorAll("[data-delete]").forEach(btn=>btn.onclick=async()=>{try{if(!confirm("Delete this customer record? Linked invoices, subscriptions or complaints must be retained; those records block deletion."))return;await call("/api/v1/customers/"+btn.dataset.delete,{method:"DELETE"});msg("Customer deleted");renderCustomers(currentPage)}catch(e){msg(e.message)}});
  content.querySelectorAll("[data-toggle]").forEach(btn=>btn.onclick=async()=>{try{const x=(await call("/api/v1/customers/"+btn.dataset.toggle)).data;const status=x.status==="active"?"inactive":"active";await call("/api/v1/customers/"+x.id,{method:"PATCH",body:JSON.stringify({status})});msg("Customer status updated");renderCustomers(currentPage)}catch(e){msg(e.message)}});
 };
 page("Customers","Search, register and manage customer profiles, coverage and connection status.",'<form id="nxCustomerFilters" class="nx-panel nx-row"><input name="q" placeholder="Search name, account, phone, email or address"><select name="status"><option value="">All account statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="blocked">Blocked</option></select><select name="connectionStatus"><option value="">All connections</option><option value="pending">Pending</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="disconnected">Disconnected</option></select><input name="coverageArea" placeholder="Exact coverage area"><button class="nx-btn">Search / Filter</button><button class="nx-btn" type="reset">Clear</button></form><form id="nxCustomerRegister" class="nx-panel nx-form"><b>Register new customer</b><div class="nx-detail-grid"><input name="fullName" required maxlength="160" placeholder="Customer full name"><input name="phone" maxlength="40" placeholder="Phone / WhatsApp"><input name="email" type="email" placeholder="Email"><input name="coverageArea" placeholder="Coverage area / locality"><input name="serviceAddress" placeholder="Complete service address"><input name="installationDate" type="date" placeholder="Installation date"><select name="status"><option value="active">Account active</option><option value="inactive">Inactive</option><option value="blocked">Blocked</option></select><select name="connectionStatus"><option value="pending">Connection pending</option><option value="active">Connected / active</option><option value="suspended">Suspended</option><option value="disconnected">Disconnected</option></select></div><button class="nx-btn">Register customer & generate account number</button></form><div id="nxCustomerResults"></div>');
 $("#nxCustomerFilters").onsubmit=e=>{e.preventDefault();renderCustomers(1)};
 $("#nxCustomerFilters").onreset=()=>setTimeout(()=>renderCustomers(1),0);
 const showProfile=async id=>{
  try{
   const x=(await call("/api/v1/customers/"+id+"/profile")).data,c=x.customer;
   const details='<div class="nx-detail-grid">'+[["Account number",c.account_number||c.customer_code],["Full name",c.full_name],["Phone",c.phone],["Email",c.email],["Service address",c.service_address||c.address],["Coverage area",c.coverage_area],["Installation date",c.installation_date],["Account status",c.status],["Connection status",c.connection_status],["Registered",c.created_at]].map(y=>'<div><small>'+y[0]+'</small><b>'+esc(y[1]||"—")+'</b></div>').join("")+'</div>';
   const subs=table(["PACKAGE","SPEED","MONTHLY FEE","START","EXPIRY","STATUS"],x.subscriptions.map(z=>'<tr><td>'+esc(z.package_name)+'</td><td>'+z.speed_down_mbps+'/'+z.speed_up_mbps+' Mbps</td><td>'+money(z.monthly_price_pkr)+'</td><td>'+esc(z.started_at||"—")+'</td><td>'+esc(z.expires_at||"—")+'</td><td>'+esc(z.status)+'</td></tr>').join(""));
   const invoices=table(["INVOICE","AMOUNT","DUE DATE","STATUS"],x.invoices.map(z=>'<tr><td>'+esc(z.invoice_number)+'</td><td>'+money(z.amount_pkr)+'</td><td>'+esc(z.due_date||"—")+'</td><td>'+esc(z.status)+'</td></tr>').join(""));
   const payments=table(["INVOICE","DATE","AMOUNT","METHOD"],x.payments.map(z=>'<tr><td>'+esc(z.invoice_number)+'</td><td>'+esc(z.received_at)+'</td><td>'+money(z.amount_pkr)+'</td><td>'+esc(z.method)+'</td></tr>').join(""));
   const tickets=table(["COMPLAINT","PRIORITY","STATUS","DATE"],x.complaints.map(z=>'<tr><td>'+esc(z.subject)+'</td><td>'+esc(z.priority)+'</td><td>'+esc(z.status)+'</td><td>'+esc(z.created_at)+'</td></tr>').join(""));
   const history=[...x.connectionHistory.map(z=>({...z,kind:"Connection"})),...x.subscriptionHistory.map(z=>({...z,kind:"Subscription"}))].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
   const events=table(["TYPE","EVENT","CHANGE","NOTES","DATE"],history.map(z=>'<tr><td>'+z.kind+'</td><td>'+esc(z.event_type)+'</td><td>'+esc((z.old_status||z.old_value||"—")+" → "+(z.new_status||z.new_value||"—"))+'</td><td>'+esc(z.notes||"—")+'</td><td>'+esc(z.created_at)+'</td></tr>').join(""));
   showCustomerPanel("Customer profile · "+(c.account_number||c.customer_code),details+'<h3>Subscriptions & package history</h3>'+subs+'<h3>Invoices</h3>'+invoices+'<h3>Payments</h3>'+payments+'<h3>Complaints</h3>'+tickets+'<h3>Connection & subscription history</h3>'+events);
  }catch(e){msg(e.message)}
 };
 const editCustomer=async id=>{
  try{const x=(await call("/api/v1/customers/"+id)).data;
   showCustomerPanel("Edit customer profile",'<form id="nxCustomerEdit" class="nx-form"><input name="fullName" required value="'+esc(x.full_name)+'" placeholder="Full name"><input name="phone" value="'+esc(x.phone||"")+'" placeholder="Phone"><input name="email" type="email" value="'+esc(x.email||"")+'" placeholder="Email"><input name="serviceAddress" value="'+esc(x.service_address||x.address||"")+'" placeholder="Service address"><input name="coverageArea" value="'+esc(x.coverage_area||"")+'" placeholder="Coverage area"><label>Installation date<input name="installationDate" type="date" value="'+esc(x.installation_date||"")+'"></label><select name="status"><option value="active" '+(x.status==="active"?"selected":"")+'>Active</option><option value="inactive" '+(x.status==="inactive"?"selected":"")+'>Inactive</option><option value="blocked" '+(x.status==="blocked"?"selected":"")+'>Blocked</option></select><select name="connectionStatus">'+["pending","active","suspended","disconnected"].map(s=>'<option value="'+s+'" '+(x.connection_status===s?"selected":"")+'>'+s+'</option>').join("")+'</select><button class="nx-btn">Save customer</button></form>');
   $("#nxCustomerEdit").onsubmit=async e=>{e.preventDefault();try{await call("/api/v1/customers/"+id,{method:"PATCH",body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});msg("Customer profile updated");$("#nxCustomerPanel")?.remove();renderCustomers(currentPage)}catch(err){msg(err.message)}};
  }catch(e){msg(e.message)}
 };
 $("#nxCustomerRegister").onsubmit=async e=>{e.preventDefault();try{const d=await call("/api/v1/customers",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});msg("Customer registered · "+d.data.account_number);e.currentTarget.reset();renderCustomers(1)}catch(err){msg(err.message)}};
 renderCustomers(1);
}
if(v==="packages"){
 const d=(await call("/api/v1/packages")).data;
 const rows=d.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+x.speed_down_mbps+' Mbps</td><td>'+x.speed_up_mbps+' Mbps</td><td>'+money(x.monthly_price_pkr)+'</td><td>'+esc(x.status)+'</td><td><button class="nx-btn" type="button" data-package-edit="'+esc(x.id)+'">Edit</button></td></tr>').join("");
 page("Packages","Create and update internet speed plans, monthly prices and availability.",'<form id="nxAdd" class="nx-panel nx-row"><input name="name" required placeholder="Plan name"><input name="speedDownMbps" type="number" min="1" required placeholder="Down Mbps"><input name="speedUpMbps" type="number" min="1" required placeholder="Up Mbps"><input name="monthlyPricePkr" type="number" min="0" required placeholder="Monthly PKR"><button class="nx-btn">Add package</button></form>'+table(["NAME","DOWNLOAD","UPLOAD","PRICE","STATUS","ACTIONS"],rows));
 content.querySelectorAll("[data-package-edit]").forEach(button=>button.onclick=()=>{const x=d.find(item=>item.id===button.dataset.packageEdit);if(!x)return;showCustomerPanel("Edit internet package",'<form id="nxPackageEdit" class="nx-form"><label>Package name<input name="name" maxlength="120" required value="'+esc(x.name)+'"></label><label>Download speed (Mbps)<input name="speedDownMbps" type="number" min="1" required value="'+x.speed_down_mbps+'"></label><label>Upload speed (Mbps)<input name="speedUpMbps" type="number" min="1" required value="'+x.speed_up_mbps+'"></label><label>Monthly price (PKR)<input name="monthlyPricePkr" type="number" min="0" required value="'+x.monthly_price_pkr+'"></label><label>Status<select name="status"><option value="active" '+(x.status==="active"?"selected":"")+'>Active</option><option value="inactive" '+(x.status==="inactive"?"selected":"")+'>Inactive</option></select></label><button class="nx-btn">Save package</button></form>');$("#nxPackageEdit").onsubmit=async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));data.speedDownMbps=Number(data.speedDownMbps);data.speedUpMbps=Number(data.speedUpMbps);data.monthlyPricePkr=Number(data.monthlyPricePkr);try{await call("/api/v1/packages/"+encodeURIComponent(x.id),{method:"PATCH",body:JSON.stringify(data)});$("#nxCustomerPanel")?.remove();msg("Package updated");load("packages")}catch(error){msg(error.message)}}});
}
if(v==="subscriptions"){
 const z=await Promise.all([call("/api/v1/subscriptions"),call("/api/v1/customers"),call("/api/v1/packages")]),d=z[0].data,c=z[1].data,p=z[2].data;
 const customerOptions=c.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.account_number||x.customer_code)+' · '+esc(x.full_name)+'</option>').join("");
 const packageOptions=p.filter(x=>x.status==="active").map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' · '+x.speed_down_mbps+'/'+x.speed_up_mbps+' Mbps · '+money(x.monthly_price_pkr)+'</option>').join("");
 const rows=d.map(x=>'<tr><td>'+esc(x.customer_name)+'<small style="display:block;color:#84949d">'+esc(x.account_number||"")+'</small></td><td><select data-sub-package="'+esc(x.id)+'">'+p.map(k=>'<option value="'+esc(k.id)+'" '+(k.id===x.package_id?"selected":"")+'>'+esc(k.name)+'</option>').join("")+'</select></td><td>'+x.speed_down_mbps+'/'+x.speed_up_mbps+' Mbps</td><td>'+money(x.monthly_price_pkr)+'</td><td><input type="date" data-sub-start="'+esc(x.id)+'" value="'+esc(x.started_at?String(x.started_at).slice(0,10):"")+'"></td><td><input type="date" data-sub-expiry="'+esc(x.id)+'" value="'+esc(x.expires_at||"")+'"></td><td><select data-sub-status="'+esc(x.id)+'">'+["pending","active","suspended","cancelled","expired"].map(s=>'<option value="'+s+'" '+(x.status===s?"selected":"")+'>'+s+'</option>').join("")+'</select></td><td><button class="nx-btn" data-sub-save="'+esc(x.id)+'">Save</button> <button class="nx-btn" data-sub-renew="'+esc(x.id)+'">Renew 30d</button></td></tr>').join("");
 page("Subscriptions","Assign packages, change plans, manage expiry, renewals and suspension history.",'<form id="nxAdd" class="nx-panel nx-form"><b>Assign internet package</b><div class="nx-row"><select name="customerId" required><option value="">Select customer</option>'+customerOptions+'</select><select name="packageId" required><option value="">Select active package</option>'+packageOptions+'</select><label>Start date <input name="startedAt" type="date" value="'+new Date().toISOString().slice(0,10)+'"></label><label>Expiry date <input name="expiresAt" type="date"></label></div><button class="nx-btn">Create subscription</button></form>'+table(["CUSTOMER","PACKAGE / CHANGE","SPEED","PRICE","START","EXPIRY","STATUS","ACTIONS"],rows));
 content.querySelectorAll("[data-sub-save]").forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.subSave;try{await call("/api/v1/subscriptions/"+id,{method:"PATCH",body:JSON.stringify({packageId:$("[data-sub-package='"+id+"']").value,startedAt:$("[data-sub-start='"+id+"']").value||null,expiresAt:$("[data-sub-expiry='"+id+"']").value||null,status:$("[data-sub-status='"+id+"']").value})});msg("Subscription updated and history recorded");load("subscriptions")}catch(e){msg(e.message)}});
 content.querySelectorAll("[data-sub-renew]").forEach(btn=>btn.onclick=async()=>{try{await call("/api/v1/subscriptions/"+btn.dataset.subRenew+"/renew",{method:"POST",body:JSON.stringify({days:30})});msg("Subscription renewed for 30 days");load("subscriptions")}catch(e){msg(e.message)}});
}
if(v==="billing"){let z=await Promise.all([call("/api/v1/invoices"),call("/api/v1/customers"),call("/api/v1/payments")]),i=z[0].data,c=z[1].data,p=z[2].data;page("Billing & payments","Invoices and payment ledger.",'<form id="nxAdd" class="nx-panel nx-row"><select name="customerId" required><option value="">Customer</option>'+c.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.full_name)+'</option>').join("")+'</select><input name="amountPkr" type="number" min="0" required placeholder="Amount PKR"><input name="dueDate" type="date"><button class="nx-btn">Create invoice</button></form><form id="nxPay" class="nx-panel nx-row"><select name="invoiceId" required><option value="">Unpaid invoice</option>'+i.filter(x=>x.status!=="paid").map(x=>'<option value="'+esc(x.id)+'">'+esc(x.invoice_number)+' - '+esc(x.customer_name)+'</option>').join("")+'</select><input name="amountPkr" type="number" min="1" required placeholder="Payment PKR"><select name="method"><option>cash</option><option>bank</option><option>jazzcash</option><option>easypaisa</option><option>other</option></select><button class="nx-btn">Record payment</button></form>'+table(["INVOICE","CUSTOMER","AMOUNT","DUE","STATUS"],i.map(x=>'<tr><td>'+esc(x.invoice_number)+'</td><td>'+esc(x.customer_name)+'</td><td>'+money(x.amount_pkr)+'</td><td>'+esc(x.due_date||"—")+'</td><td>'+esc(x.status)+'</td></tr>').join(""))+'<div class="nx-panel"><b>Payments</b>'+p.map(x=>'<p>'+esc(x.customer_name)+' - '+money(x.amount_pkr)+' - '+esc(x.method)+'</p>').join("")+'</div>')}

if(v==="promises"){
 const results=await Promise.allSettled([call("/api/v1/operations/payment-promises"),call("/api/v1/customers"),call("/api/v1/financial/aging")]);
 if(results[0].status!=="fulfilled")throw results[0].reason;
 if(results[1].status!=="fulfilled")throw results[1].reason;
 const promises=results[0].value.data,customers=results[1].value.data,aging=results[2].status==="fulfilled"?results[2].value.data:null;
 const customerOptions=customers.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.account_number||x.customer_code||"")+' · '+esc(x.full_name)+'</option>').join("");
 const promiseRows=promises.map(x=>'<tr><td>'+esc(x.customer_name)+'</td><td>'+money(x.amount_pkr)+'</td><td>'+esc(x.promise_date)+'</td><td><select data-promise-status="'+esc(x.id)+'">'+["open","kept","broken","cancelled"].map(s=>'<option value="'+s+'" '+(x.status===s?"selected":"")+'>'+s+'</option>').join("")+'</select></td><td>'+esc(x.notes||"—")+'</td><td><button class="nx-btn" type="button" data-promise-save="'+esc(x.id)+'">Save</button></td></tr>').join("");
 const dueRows=aging?.invoices?.map(x=>'<tr><td>'+esc(x.customerName)+'</td><td>'+esc(x.invoiceNumber)+'</td><td>'+esc(x.dueDate)+'</td><td>'+x.daysOverdue+'</td><td>'+money(x.outstandingPkr)+'</td></tr>').join("")||"";
 const buckets=aging?.bucketsPkr||{};
 page("Payment promises & dues","Track overdue invoices, record customer commitments and follow up on promised payment dates.",
 '<form id="nxPromiseAdd" class="nx-panel nx-form"><b>Record a payment promise</b><div class="nx-row"><select name="customerId" required><option value="">Select customer</option>'+customerOptions+'</select><input name="amountPkr" type="number" min="1" step="1" required placeholder="Promised amount (PKR)"><label>Promise date <input name="promiseDate" type="date" required></label><input name="notes" maxlength="500" placeholder="Follow-up notes"></div><button class="nx-btn">Save payment promise</button></form>'+
 '<div class="nx-grid"><div class="nx-kpi"><small>1–30 days overdue</small><b>'+money(buckets["1_30"])+'</b></div><div class="nx-kpi"><small>31–60 days overdue</small><b>'+money(buckets["31_60"])+'</b></div><div class="nx-kpi"><small>61–90 days overdue</small><b>'+money(buckets["61_90"])+'</b></div><div class="nx-kpi"><small>90+ days overdue</small><b>'+money(buckets["90_plus"])+'</b></div></div>'+
 '<section class="nx-panel"><b>Overdue invoices</b>'+table(["CUSTOMER","INVOICE","DUE DATE","DAYS LATE","OUTSTANDING"],dueRows)+'</section>'+
 '<section class="nx-panel"><b>Payment commitments</b>'+table(["CUSTOMER","PROMISED","PROMISE DATE","STATUS","NOTES","ACTIONS"],promiseRows)+'</section>'+
 (aging?"":'<p class="nx-panel">Aging report is unavailable for this staff role; payment promises remain available.</p>'));
 $("#nxPromiseAdd").onsubmit=async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));data.amountPkr=Number(data.amountPkr);try{await call("/api/v1/operations/payment-promises",{method:"POST",body:JSON.stringify(data)});msg("Payment promise saved");load("promises")}catch(error){msg(error.message)}};
 content.querySelectorAll("[data-promise-save]").forEach(button=>button.onclick=async()=>{const id=button.dataset.promiseSave,status=content.querySelector('[data-promise-status="'+id+'"]').value;try{await call("/api/v1/operations/payment-promises/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({status})});msg("Promise status updated");load("promises")}catch(error){msg(error.message)}});
}
if(v==="routers"){
 let d=(await call("/api/v1/routers")).data;
 const row=x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.host)+'</td><td>'+x.apiPort+'</td><td>'+esc(x.location||"—")+'</td><td>'+esc(x.status)+'</td><td><button class="nx-btn" data-router-action="test" data-id="'+esc(x.id)+'">Test</button> <button class="nx-btn" data-router-action="active" data-id="'+esc(x.id)+'">Active PPPoE</button> <button class="nx-btn" data-router-action="secrets" data-id="'+esc(x.id)+'">Secrets</button> <button class="nx-btn" data-router-action="profiles" data-id="'+esc(x.id)+'">Profiles</button> <button class="nx-btn" data-router-action="sync" data-id="'+esc(x.id)+'">Sync</button> <button class="nx-btn" data-router-action="delete" data-id="'+esc(x.id)+'">Delete</button></td></tr>';
 page("MikroTik RouterOS 7","Live router inventory. Use API-SSL (8729), dedicated least-privilege credentials and a trusted TLS certificate.",'<form id="nxAdd" class="nx-panel nx-row"><input name="name" required placeholder="Router name"><input name="host" required placeholder="IP / hostname"><input name="apiPort" type="number" min="1" max="65535" value="8729" required><input name="location" placeholder="Location"><input name="username" required placeholder="Router API username"><input name="password" type="password" required placeholder="Router API password"><button class="nx-btn">Add secured router</button></form><div class="nx-panel"><b>Credential rotation</b><p>Choose a router, then use Rotate credentials to replace its API username and password. Passwords are never displayed again.</p><select id="nxRotateRouter"><option value="">Select router</option>'+d.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("")+'</select> <input id="nxRotateUser" placeholder="New API username"><input id="nxRotatePass" type="password" placeholder="New API password"><button class="nx-btn" id="nxRotate">Rotate credentials</button></div>'+table(["NAME","HOST","PORT","LOCATION","STATUS","ACTIONS"],d.map(row).join("")));
 content.querySelector("#nxRotate")?.addEventListener("click",async()=>{const id=content.querySelector("#nxRotateRouter").value,username=content.querySelector("#nxRotateUser").value,password=content.querySelector("#nxRotatePass").value;if(!id||!username||!password){msg("Select router and enter new credentials");return;}try{await call("/api/v1/routers/"+id,{method:"PATCH",body:JSON.stringify({username,password})});msg("Router credentials rotated");load("routers");}catch(e){msg(e.message)}});
 content.querySelectorAll("[data-router-action]").forEach(b=>b.onclick=async()=>{const id=b.dataset.id,action=b.dataset.routerAction;try{if(action==="delete"){if(!confirm("Delete router and its connection logs?"))return;await call("/api/v1/routers/"+id,{method:"DELETE"});msg("Router deleted");load("routers");return;}if(action==="test"){const x=await call("/api/v1/routers/"+id+"/test",{method:"POST"});msg("Live router connected: "+x.data.identity+" / RouterOS "+x.data.version);load("routers");return;}if(action==="active"||action==="secrets"||action==="profiles"){
 if(action==="secrets"){
  const [sx,px,cx]=await Promise.all([call("/api/v1/routers/"+id+"/pppoe/secrets"),call("/api/v1/routers/"+id+"/pppoe/profiles"),call("/api/v1/customers")]);
  page("Live PPPoE secrets","Source: live RouterOS data. Create credentials on the router and optionally map a subscriber for connection synchronization.",'<form id="nxPppCreate" class="nx-panel nx-row"><input name="name" required placeholder="PPPoE username"><input name="password" type="password" minlength="8" required placeholder="PPPoE password"><select name="profile" required>'+px.data.map(p=>'<option value="'+esc(p.name)+'">'+esc(p.name)+'</option>').join("")+'</select><button class="nx-btn">Create PPPoE user</button></form><form id="nxPppMap" class="nx-panel nx-row"><select name="customerId" required><option value="">Select customer</option>'+cx.data.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.full_name)+' / '+esc(c.account_number||c.customer_code)+'</option>').join("")+'</select><input name="username" required placeholder="Existing PPPoE username"><button class="nx-btn">Map to customer</button></form>'+table(["USERNAME","PROFILE","DISABLED","ACTION"],sx.data.map(y=>'<tr><td>'+esc(y.name)+'</td><td>'+esc(y.profile||"—")+'</td><td>'+esc(y.disabled||"no")+'</td><td><button class="nx-btn" data-ppp-action="'+(y.disabled==="true"||y.disabled==="yes"?"restore":"suspend")+'" data-name="'+esc(y.name)+'">'+(y.disabled==="true"||y.disabled==="yes"?"Restore":"Suspend")+'</button></td></tr>').join("")));
  content.querySelector("#nxPppCreate")?.addEventListener("submit",async e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.currentTarget));try{await call("/api/v1/routers/"+id+"/pppoe/secrets",{method:"POST",body:JSON.stringify(b)});msg("PPPoE user created on live router");load("routers")}catch(err){msg(err.message)}});
  content.querySelector("#nxPppMap")?.addEventListener("submit",async e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.currentTarget));try{await call("/api/v1/routers/"+id+"/customers/"+b.customerId+"/pppoe",{method:"POST",body:JSON.stringify({username:b.username})});msg("Customer mapped to router PPPoE username")}catch(err){msg(err.message)}});
  content.querySelectorAll("[data-ppp-action]").forEach(btn=>btn.onclick=async()=>{try{await call("/api/v1/routers/"+id+"/pppoe/secrets/"+encodeURIComponent(btn.dataset.name)+"/"+btn.dataset.pppAction,{method:"POST"});msg("PPPoE user status updated");load("routers")}catch(err){msg(err.message)}});
  return;
 }
 const x=await call("/api/v1/routers/"+id+"/pppoe/"+(action==="active"?"active":"profiles"));page("Live PPPoE "+action,"Source: live RouterOS data.",table(["NAME","DETAIL"],x.data.map(y=>'<tr><td>'+esc(y.name||"—")+'</td><td>'+esc(y.profile||y.address||y.uptime||y["rate-limit"]||y.disabled||"—")+'</td></tr>').join("")));return;
}if(action==="sync"){const x=await call("/api/v1/routers/"+id+"/sync");msg("Live sync complete. Updated customer connections: "+x.data.updatedCustomers);load("routers");}}catch(e){msg(e.message)}});
}
if(v==="staff"){
 const [staffResult,meResult]=await Promise.all([call("/api/v1/staff"),call("/api/v1/auth/me")]);
 const d=staffResult.data,me=meResult.user;
 const roleChoices=[["billing","Billing"],["noc","Network / NOC"],["support","Customer support"],["technician","Field technician"],["staff","Limited staff"]];
 if(me.role==="owner")roleChoices.push(["admin","Administrator"]);
 const roleOptions=roleChoices.map(item=>'<option value="'+item[0]+'">'+item[1]+'</option>').join("");
 const rows=d.map(x=>{
  const editable=x.role!=="owner"&&(me.role==="owner"||x.role!=="admin");
  if(!editable)return '<tr><td>'+esc(x.full_name)+'</td><td>'+esc(x.email)+'</td><td>'+esc(x.role)+'</td><td>'+esc(x.status)+'</td><td>Protected account</td></tr>';
  const choices=roleChoices.map(item=>'<option value="'+item[0]+'"'+(x.role===item[0]?' selected':'')+'>'+item[1]+'</option>').join("");
  return '<tr><td>'+esc(x.full_name)+'</td><td>'+esc(x.email)+'</td><td><select data-staff-role>'+choices+'</select></td><td><select data-staff-status><option value="active"'+(x.status==="active"?' selected':'')+'>Active</option><option value="inactive"'+(x.status==="inactive"?' selected':'')+'>Inactive</option></select></td><td><button class="nx-btn" type="button" data-staff-save="'+esc(x.id)+'">Save</button> <button class="nx-btn" type="button" data-staff-permissions="'+esc(x.id)+'" data-staff-name="'+esc(x.full_name)+'">Permissions</button></td></tr>';
 }).join("");
 page("Staff & permissions","Create staff accounts, assign roles and customize module access.",'<form id="nxAdd" class="nx-panel nx-row"><input name="fullName" required placeholder="Full name"><input name="email" type="email" required placeholder="Email"><input name="password" type="password" minlength="10" required placeholder="Temporary password"><select name="role">'+roleOptions+'</select><button class="nx-btn">Create staff</button></form>'+table(["NAME","EMAIL","ROLE","STATUS","ACTIONS"],rows));
 content.querySelectorAll("[data-staff-save]").forEach(button=>button.onclick=async()=>{
  const row=button.closest("tr"),id=button.dataset.staffSave;
  try{
   await call("/api/v1/staff/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({role:row.querySelector("[data-staff-role]").value,status:row.querySelector("[data-staff-status]").value})});
   msg("Staff account updated");load("staff");
  }catch(error){msg(error.message)}
 });
 const editPermissions=async(id,name)=>{
  try{
   const state=(await call("/api/v1/staff/"+encodeURIComponent(id)+"/permissions")).data;
   const groups=[...new Set(state.permissions.map(item=>item.group))];
   const permissionCards=groups.map(group=>'<section class="nx-panel"><h3>'+esc(group)+'</h3>'+state.permissions.filter(item=>item.group===group).map(item=>'<label style="display:flex;gap:8px;align-items:center;padding:8px 0;font-size:11px"><input type="checkbox" name="permission" value="'+esc(item.key)+'"'+(item.allowed?' checked':'')+'><span>'+esc(item.label)+(item.overridden?' <small>(custom)</small>':' <small>(role default)</small>')+'</span></label>').join("")+'</section>').join("");
   page("Staff permissions","Account: "+esc(name)+". Select the modules and actions this staff member can use.",'<form id="nxStaffPermissions"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px">'+permissionCards+'</div><div class="nx-panel"><button class="nx-btn" type="submit">Save permissions</button> <button class="nx-btn" id="nxStaffBack" type="button">Back to staff</button></div></form>');
   $("#nxStaffBack").onclick=()=>load("staff");
   $("#nxStaffPermissions").onsubmit=async event=>{
    event.preventDefault();
    const allowedPermissions=[...event.currentTarget.querySelectorAll('input[name="permission"]:checked')].map(input=>input.value);
    try{
     await call("/api/v1/staff/"+encodeURIComponent(id)+"/permissions",{method:"PUT",body:JSON.stringify({allowedPermissions})});
     msg("Permissions saved");load("staff");
    }catch(error){msg(error.message)}
   };
  }catch(error){msg(error.message)}
 };
 content.querySelectorAll("[data-staff-permissions]").forEach(button=>button.onclick=()=>editPermissions(button.dataset.staffPermissions,button.dataset.staffName));
}
if(v==="tr069"){
 const [connections,devices,auditRows]=await Promise.all([call("/api/v1/acs/connections"),call("/api/v1/tr069/devices?search="+encodeURIComponent(tr069Search)+"&status="+encodeURIComponent(tr069Status)),call("/api/v1/tr069/audit-logs")]);
 const conns=connections.data,devs=devices.data;
 page("TR-069 / ACS","GenieACS NBI · Device state is derived only from the last ACS inform timestamp.",'<section class="nx-panel"><h3>GenieACS connection</h3><form id="nxAcsAdd" class="nx-acs-form"><input name="name" required placeholder="Connection name e.g. Main ACS"><input name="baseUrl" required type="url" placeholder="https://acs.example:7557"><input name="username" placeholder="NBI username (Basic auth)"><input name="password" type="password" placeholder="NBI password"><input name="token" type="password" placeholder="Or bearer token (not both)"><input name="timeoutMs" type="number" min="1000" max="30000" value="8000" placeholder="Timeout ms"><button class="nx-btn nx-acs-wide">Save encrypted ACS connection</button></form></section><section class="nx-panel"><h3>ACS connections</h3>'+table(["NAME","NBI URL","TEST","SYNC","STATUS"],conns.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.baseUrl)+'</td><td><button class="nx-btn" data-acs-test="'+esc(c.id)+'">Test</button></td><td><button class="nx-btn" data-acs-sync="'+esc(c.id)+'">Sync devices</button></td><td>'+(c.enabled?"Enabled":"Disabled")+' · '+(c.lastTestOk===true?"Reachable":c.lastTestOk===false?"Failed":"Not tested")+'</td></tr>').join(""))+'</section><section class="nx-panel"><h3>Discovered CPE / ONU devices</h3><p>Online = ACS _lastInform within the last 10 minutes. Unknown means no inform evidence.</p><form id="nxAcsFilter" class="nx-row" style="margin:10px 0"><input name="search" value="'+esc(tr069Search)+'" placeholder="Search serial, model, manufacturer or device ID" style="flex:1;min-width:180px"><select name="status"><option value="" '+(tr069Status===""?"selected":"")+'>All statuses</option><option value="online" '+(tr069Status==="online"?"selected":"")+'>Online</option><option value="offline" '+(tr069Status==="offline"?"selected":"")+'>Offline</option><option value="unknown" '+(tr069Status==="unknown"?"selected":"")+'>Unknown</option></select><button class="nx-btn">Apply filter</button><button class="nx-btn" id="nxAcsClear" type="button">Clear</button></form><p>Showing '+devs.length+' device(s) on this page.</p><div class="nx-acs-grid">'+devs.map(d=>'<article class="nx-acs-device"><b>'+esc(d.manufacturer||"Unknown manufacturer")+' · '+esc(d.model||d.productClass||"Unknown model")+'</b><small>Serial: '+esc(d.serialNumber||"Not reported")+'<br>Device ID: '+esc(d.deviceId)+'<br>Inform: '+esc(d.lastInformAt||"No ACS inform recorded")+'<br>Status: '+esc(d.status)+' · Synced: '+esc(d.lastSyncedAt||"Never")+'</small><div class="nx-acs-actions"><button data-acs-detail="'+esc(d.id)+'">Device details</button><button data-acs-params="'+esc(d.id)+'">Read parameters</button><button data-acs-diag="'+esc(d.id)+'">Connection request</button><button data-acs-reboot="'+esc(d.id)+'">Reboot</button><button data-acs-wifi="'+esc(d.id)+'">Configure Wi-Fi</button></div></article>').join("")||'<div class="was-empty">No ACS devices synchronized yet.</div>'+'</div><div id="nxAcsParams"></div></section><section class="nx-panel"><h3>Recent device configuration audit</h3>'+table(["ACTION","DEVICE","PARAMETER","RESULT","TIME"],auditRows.data.slice(0,40).map(a=>'<tr><td>'+esc(a.action)+'</td><td>'+esc(a.device_id||"—")+'</td><td>'+esc(a.parameter_name||"—")+'</td><td>'+esc(a.result)+'</td><td>'+esc(a.created_at)+'</td></tr>').join(""))+'</section>');
 $("#nxAcsFilter").onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));tr069Search=String(values.search||"").trim();tr069Status=String(values.status||"");load("tr069")};$("#nxAcsClear").onclick=()=>{tr069Search="";tr069Status="";load("tr069")};
 $("#nxAcsAdd").onsubmit=async e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.currentTarget));b.timeoutMs=Number(b.timeoutMs);try{await call("/api/v1/acs/connections",{method:"POST",body:JSON.stringify(b)});msg("ACS connection saved securely");load("tr069")}catch(x){msg(x.message)}};
 content.querySelectorAll("[data-acs-test]").forEach(b=>b.onclick=async()=>{try{const d=await call("/api/v1/acs/connections/"+encodeURIComponent(b.dataset.acsTest)+"/test",{method:"POST"});msg("ACS reachable · "+d.data.deviceCount+" devices");load("tr069")}catch(x){msg(x.message)}});
 content.querySelectorAll("[data-acs-sync]").forEach(b=>b.onclick=async()=>{try{const d=await call("/api/v1/acs/connections/"+encodeURIComponent(b.dataset.acsSync)+"/sync",{method:"POST"});msg(d.data.synced+" devices synchronized");load("tr069")}catch(x){msg(x.message)}});

 content.querySelectorAll("[data-acs-wifi]").forEach(b=>b.onclick=()=>{
  const deviceId=b.dataset.acsWifi;
  showCustomerPanel("Configure CPE Wi-Fi",'<p>Parameter names vary by manufacturer, model and firmware. Read this device’s parameters first, then enter the exact discovered paths below. Passwords are never returned in parameter snapshots or audit logs.</p><form id="nxWifiForm" class="nx-form"><label>SSID parameter path<input name="ssidParameter" required placeholder="Exact discovered SSID path"></label><label>Wi-Fi password parameter path<input name="passwordParameter" required placeholder="Exact discovered password path"></label><label>New Wi-Fi name (SSID)<input name="ssid" required maxlength="32"></label><label>New Wi-Fi password<input name="password" type="password" required minlength="8" maxlength="63"></label><label>Optional Wi-Fi enable parameter path<input name="enableParameter" placeholder="Optional exact discovered path"></label><label>Wi-Fi enabled<select name="enabled"><option value="true">Enabled</option><option value="false">Disabled</option></select></label><button class="nx-btn">Queue Wi-Fi configuration</button></form>');
  $("#nxWifiForm").onsubmit=async e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));try{await call("/api/v1/tr069/devices/"+encodeURIComponent(deviceId)+"/wifi",{method:"POST",body:JSON.stringify(values)});$("#nxCustomerPanel")?.remove();msg("Wi-Fi task accepted by ACS; verify after next inform.");}catch(x){msg(x.message)}};
 });
 content.querySelectorAll("[data-acs-detail]").forEach(b=>b.onclick=()=>{const d=devs.find(x=>x.id===b.dataset.acsDetail);if(!d)return;showCustomerPanel("CPE / ONU device details",'<div class="nx-detail-grid"><div><small>Manufacturer</small><b>'+esc(d.manufacturer||"Unknown")+'</b></div><div><small>Model</small><b>'+esc(d.model||d.productClass||"Unknown")+'</b></div><div><small>Serial number</small><b>'+esc(d.serialNumber||"Not reported")+'</b></div><div><small>OUI</small><b>'+esc(d.oui||"Not reported")+'</b></div><div><small>Product class</small><b>'+esc(d.productClass||"Not reported")+'</b></div><div><small>Connection</small><b>'+esc(d.connectionName||"Unknown")+'</b></div><div><small>Device ID</small><b>'+esc(d.deviceId)+'</b></div><div><small>Last inform</small><b>'+esc(d.lastInformAt||"No inform")+'</b></div><div><small>Last boot</small><b>'+esc(d.lastBootAt||"Not reported")+'</b></div><div><small>Current status</small><b>'+esc(d.status)+'</b></div><div><small>Last synced</small><b>'+esc(d.lastSyncedAt||"Never")+'</b></div></div><p style="margin-top:12px;color:#71828a;font-size:11px">Status is based on the last ACS inform timestamp, not a live ping.</p>')});
 content.querySelectorAll("[data-acs-params]").forEach(b=>b.onclick=async()=>{try{const d=await call("/api/v1/tr069/devices/"+encodeURIComponent(b.dataset.acsParams)+"/parameters");const entries=Object.entries(d.data||{});const target=$("#nxAcsParams");target.innerHTML='<section class="nx-panel"><h3>Read-only device parameters</h3><p>Credential-like fields are redacted by the API. This view does not change device settings.</p><input id="nxAcsParamSearch" placeholder="Filter parameter paths or values" style="width:100%;padding:10px;border:1px solid #dce5ea;border-radius:7px;margin:8px 0"><div id="nxAcsParamRows"></div></section>';const render=()=>{const q=$("#nxAcsParamSearch").value.trim().toLowerCase();const rows=entries.filter(([k,v])=>!q||(k+" "+String(v.value??"")+" "+String(v.type??"")).toLowerCase().includes(q)).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+esc(v.value??"")+'</td><td>'+esc(v.type||"—")+'</td></tr>').join("");$("#nxAcsParamRows").innerHTML=table(["PARAMETER","VALUE","TYPE"],rows||'<tr><td colspan="3">No matching parameters.</td></tr>')};$("#nxAcsParamSearch").oninput=render;render();target.scrollIntoView({behavior:"smooth",block:"start"});}catch(x){msg(x.message)}});
 for(const [attr,path,label] of [["data-acs-diag","diagnostics","Connection request"],["data-acs-reboot","reboot","Reboot"]])content.querySelectorAll("["+attr+"]").forEach(b=>b.onclick=async()=>{if(path==="reboot"&&!confirm("Send reboot task to this CPE?"))return;try{await call("/api/v1/tr069/devices/"+encodeURIComponent(b.getAttribute(attr))+"/"+path,{method:"POST"});msg(label+" task queued by ACS");}catch(x){msg(x.message)}});
}

if(v==="performance"){
 const probe=async(name,path)=>{
  const started=performance.now();
  try{
   const result=await call(path,{signal:AbortSignal.timeout(10000)});
   return {name,ms:Math.round(performance.now()-started),ok:true,cached:!!result._offline};
  }catch(error){
   return {name,ms:Math.round(performance.now()-started),ok:false,error:String(error.message||"Request failed").slice(0,180)};
  }
 };
 const probes=await Promise.all([
  probe("API health","/api/health"),
  probe("Dashboard API","/api/v1/dashboard"),
  probe("Reports API","/api/v1/reports/summary"),
  probe("Router inventory API","/api/v1/routers")
 ]);
 const nav=performance.getEntriesByType("navigation")[0];
 const resources=performance.getEntriesByType("resource").filter(entry=>{try{return new URL(entry.name).origin===location.origin}catch{return false}});
 const resourceBytes=resources.reduce((sum,entry)=>sum+(Number(entry.transferSize)||0),0);
 const memory=performance.memory;
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 const fmt=value=>Number.isFinite(value)?Math.round(value)+" ms":"—";
 const state=item=>item.ok?(item.cached?"CACHED":"OK"):"UNAVAILABLE";
 const probeRows=probes.map(item=>'<tr><td>'+esc(item.name)+'</td><td><span class="nx-perf-state '+(item.ok?"good":"bad")+'">'+state(item)+'</span></td><td>'+fmt(item.ms)+'</td><td>'+esc(item.error||"—")+'</td></tr>').join("");
 const resourceRows=resources.slice(-12).map(entry=>{let path="/resource";try{path=new URL(entry.name).pathname}catch(_){}return '<tr><td>'+esc(path.slice(0,90))+'</td><td>'+fmt(entry.duration)+'</td><td>'+((Number(entry.transferSize)||0)/1024).toFixed(1)+' KB</td></tr>';}).join("");
 const domReady=nav?fmt(nav.domContentLoadedEventEnd-nav.startTime):"Unavailable";
 const pageLoad=nav?fmt(nav.loadEventEnd-nav.startTime):"Unavailable";
 const apiOk=probes.filter(item=>item.ok).length;
 const apiSlow=probes.filter(item=>item.ok&&item.ms>=1000).length;
 const health=probes[0];
 const recommendations=[];
 if(!health.ok)recommendations.push("API health probe failed. Check Worker availability, configured API origin and network connectivity.");
 if(apiSlow)recommendations.push("One or more API probes exceeded 1 second. Inspect Worker traces and D1 query plans before changing production settings.");
 if(resources.some(entry=>entry.duration>1500))recommendations.push("Some same-origin browser resources exceed 1.5 seconds. Review asset size, caching headers and request waterfalls.");
 if(connection&&connection.effectiveType&&["slow-2g","2g"].includes(connection.effectiveType))recommendations.push("The browser reports a constrained network. Prefer smaller assets and defer non-critical UI work.");
 if(!recommendations.length)recommendations.push("No immediate issue was detected by these read-only browser and API probes. Repeat during representative traffic for a useful baseline.");
 page("Performance Analyzer","Read-only diagnostics for browser rendering and authenticated NEXUS API responsiveness.",'<section class="nx-perf-hero"><div><span>LIVE DIAGNOSTICS</span><b>'+apiOk+' / '+probes.length+' API probes available</b><small>Measurements are from this browser session; they are not a server-wide SLA.</small></div><span class="nx-perf-pulse">● '+(health.ok?"API RESPONDING":"API CHECK FAILED")+'</span></section><div class="nx-perf-grid"><article class="nx-perf-card"><small>DOM ready</small><b>'+domReady+'</b><span>Browser navigation timing</span></article><article class="nx-perf-card"><small>Page load</small><b>'+pageLoad+'</b><span>Browser navigation timing</span></article><article class="nx-perf-card"><small>Same-origin resources</small><b>'+resources.length+'</b><span>'+ (resourceBytes/1024).toFixed(1)+' KB reported transfer size</span></article><article class="nx-perf-card"><small>JS heap</small><b>'+(memory?((memory.usedJSHeapSize/1048576).toFixed(1)+" MB"):"Not exposed")+'</b><span>'+(memory?("Limit "+(memory.jsHeapSizeLimit/1048576).toFixed(0)+" MB"):"Browser privacy/support limitation")+'</span></article></div><section class="nx-perf-panel"><div class="nx-perf-heading"><div><span>API RESPONSE CHECKS</span><h2>Endpoint latency</h2></div><small>Uses the current signed-in session and existing server-side permission checks.</small></div>'+table(["CHECK","RESULT","DURATION","DETAIL"],probeRows)+'</section><section class="nx-perf-panel"><div class="nx-perf-heading"><div><span>BROWSER WATERFALL</span><h2>Recent same-origin resources</h2></div><small>Only local resource paths are displayed; external URLs are excluded.</small></div>'+table(["RESOURCE PATH","DURATION","TRANSFER"],resourceRows||'<tr><td colspan="3">No same-origin resource timing entries are available.</td></tr>')+'</section><section class="nx-perf-panel"><div class="nx-perf-heading"><div><span>NETWORK CONTEXT</span><h2>Recommendations</h2></div></div><ul class="nx-perf-recommendations">'+recommendations.map(item=>'<li>'+esc(item)+'</li>').join("")+'</ul><p class="nx-perf-note">Connection hint: '+esc(connection?(connection.effectiveType||"unknown")+" · "+(connection.downlink||"unknown")+" Mbps":"Not exposed by this browser")+'. Timings vary with cache, permissions, device load and network conditions.</p></section><p class="nx-perf-footnote">Safety: GET-only checks. No load tests, customer-data mutations, D1 writes, device configuration changes or telemetry storage.</p>');
}

if(v==="reports"){let d=(await call("/api/v1/reports/summary")).data;page("Reports","Revenue and outstanding receivables.",'<div class="nx-grid"><div class="nx-kpi"><small>Payments received</small><b>'+money(d.revenuePkr)+'</b></div><div class="nx-kpi"><small>Outstanding</small><b>'+money(d.outstandingPkr)+'</b></div></div>'+table(["MONTH","REVENUE"],d.monthlyRevenue.map(x=>'<tr><td>'+esc(x.month)+'</td><td>'+money(x.revenue)+'</td></tr>').join(""))+table(["INVOICE STATUS","COUNT"],d.invoiceCounts.map(x=>'<tr><td>'+esc(x.status)+'</td><td>'+x.count+'</td></tr>').join("")))}
if(v==="tickets"){
 let z=await Promise.all([call("/api/v1/tickets"),call("/api/v1/customers")]),d=z[0].data,c=z[1].data;
 const rows=d.map(x=>'<tr><td>'+esc(x.customer_name)+'</td><td>'+esc(x.subject)+'</td><td>'+esc(x.priority)+'</td><td><select data-ticket-status="'+esc(x.id)+'">'+["open","in_progress","resolved","closed"].map(s=>'<option value="'+s+'" '+(x.status===s?"selected":"")+'>'+s.replace("_"," ")+'</option>').join("")+'</select></td><td><button class="nx-btn" type="button" data-ticket-save="'+esc(x.id)+'">Update</button> <button class="nx-btn" type="button" data-ticket-ai="'+esc(x.id)+'">AI draft</button></td></tr>').join("");
 page("Support tickets","Register complaints, assign priority and update each ticket through resolution.",'<form id="nxAdd" class="nx-panel nx-row"><select name="customerId" required><option value="">Customer</option>'+c.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.full_name)+'</option>').join("")+'</select><input name="subject" required maxlength="180" placeholder="Complaint subject"><select name="priority"><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select><input name="description" placeholder="Details"><button class="nx-btn">Create ticket</button></form>'+table(["CUSTOMER","SUBJECT","PRIORITY","STATUS","ACTIONS"],rows));
 content.querySelectorAll("[data-ticket-save]").forEach(button=>button.onclick=async()=>{const id=button.dataset.ticketSave,status=content.querySelector('[data-ticket-status="'+id+'"]').value;try{await call("/api/v1/tickets/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({status})});msg("Ticket status updated");load("tickets")}catch(error){msg(error.message)}});
 content.querySelectorAll("[data-ticket-ai]").forEach(button=>button.onclick=async()=>{
  const id=button.dataset.ticketAi;
  button.disabled=true;
  button.textContent="Drafting…";
  try{
   const result=await call("/api/v1/tickets/"+encodeURIComponent(id)+"/ai-draft",{method:"POST"});
   const draft=String(result.data?.draft||"");
   showCustomerPanel("AI suggested reply · human review required",'<label for="nxTicketAiDraft"><b>Suggested customer reply</b></label><textarea id="nxTicketAiDraft" readonly rows="9" style="width:100%;min-height:190px;margin-top:8px;padding:12px;border:1px solid #dce7e2;border-radius:8px;resize:vertical">'+esc(draft)+'</textarea><p style="color:#71817d;font-size:12px">This is a draft only. It has not been sent and the ticket has not been changed.</p><button class="nx-btn" type="button" id="nxTicketAiCopy">Copy draft</button>');
   $("#nxTicketAiCopy").onclick=async()=>{
    const field=$("#nxTicketAiDraft");
    try{await navigator.clipboard.writeText(field.value);msg("Draft copied to clipboard")}
    catch{field.focus();field.select();msg("Select and copy the draft manually")}
   };
  }catch(error){msg(error.message)}
  finally{button.disabled=false;button.textContent="AI draft"}
 });
}
if(v==="audit"){let d=(await call("/api/v1/audit-logs")).data;page("Activity log","Recent workspace actions.",table(["ACTION","TYPE","RECORD","DATE"],d.map(x=>'<tr><td>'+esc(x.action)+'</td><td>'+esc(x.resource_type)+'</td><td>'+esc(x.resource_id)+'</td><td>'+esc(x.created_at)+'</td></tr>').join("")))}
$("#nxAdd")?.addEventListener("submit",async e=>{e.preventDefault();let b=Object.fromEntries(new FormData(e.currentTarget)),paths={customers:"/api/v1/customers",packages:"/api/v1/packages",subscriptions:"/api/v1/subscriptions",billing:"/api/v1/invoices",tickets:"/api/v1/tickets",routers:"/api/v1/routers",staff:"/api/v1/staff"};try{await call(paths[view],{method:"POST",body:JSON.stringify(b)});msg("Saved successfully");load(view)}catch(x){msg(x.message)}});
$("#nxGenerate")?.addEventListener("submit",async e=>{e.preventDefault();let b=Object.fromEntries(new FormData(e.currentTarget));try{let d=await call("/api/v1/billing/generate",{method:"POST",body:JSON.stringify(b)});msg(d.invoicesCreated+" invoices generated");load("billing")}catch(x){msg(x.message)}});
$("#nxPay")?.addEventListener("submit",async e=>{e.preventDefault();let b=Object.fromEntries(new FormData(e.currentTarget));try{await call("/api/v1/payments",{method:"POST",body:JSON.stringify(b)});msg("Payment recorded");load("billing")}catch(x){msg(x.message)}});
}catch(e){page("Could not load",e.message,'<div class="nx-panel" style="color:#b64e3b">'+esc(e.message)+'</div>')}}

 // NEXUS_AI_CHAT_WIDGET_V1 — initialize after login and only once
 function initAiAssistant(){
 if(!token||document.querySelector(".nx-ai-launch"))return;
 const aiStyle=document.createElement("style");
 aiStyle.textContent=`.nx-ai-launch{position:fixed;right:20px;bottom:20px;z-index:170;width:54px;height:54px;border:0;border-radius:50%;background:linear-gradient(145deg,#27b9dc,#087caa);color:#fff;font-weight:900;font-size:13px;box-shadow:0 9px 28px #07557945}.nx-ai-panel{position:fixed;right:20px;bottom:86px;z-index:171;display:flex;flex-direction:column;width:min(390px,calc(100vw - 24px));height:min(570px,calc(100dvh - 115px));border:1px solid #dceaf0;border-radius:16px;background:#fff;box-shadow:0 20px 65px #0b34452e;overflow:hidden}.nx-ai-panel[hidden]{display:none}.nx-ai-head{display:flex;align-items:center;justify-content:space-between;padding:13px 15px;background:linear-gradient(110deg,#0a3853,#126b82);color:#fff}.nx-ai-head b,.nx-ai-head small{display:block}.nx-ai-head small{margin-top:3px;color:#c1e5ed;font-size:10px}.nx-ai-close{width:32px;height:32px;border:0;border-radius:8px;background:#ffffff20;color:#fff;font-size:20px}.nx-ai-messages{display:flex;flex:1;flex-direction:column;gap:10px;padding:13px;overflow:auto;background:#f5f9fb}.nx-ai-msg{max-width:90%;padding:10px 12px;border-radius:12px;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}.nx-ai-msg.user{align-self:flex-end;background:#dff4f8;color:#16475c;border-bottom-right-radius:4px}.nx-ai-msg.assistant{align-self:flex-start;background:#fff;border:1px solid #e4edf1;color:#304e5d;border-bottom-left-radius:4px}.nx-ai-compose{display:flex;gap:8px;padding:10px;border-top:1px solid #e5edf1;background:#fff}.nx-ai-compose textarea{flex:1;min-width:0;min-height:42px;max-height:110px;resize:vertical;padding:10px;border:1px solid #dbe7ed;border-radius:9px;font:14px Arial;color:#24485d}.nx-ai-compose button{min-width:62px;border:0;border-radius:9px;background:#1286a9;color:#fff;font-weight:800}.nx-ai-compose button:disabled{opacity:.5}@media(max-width:480px){.nx-ai-launch{right:14px;bottom:14px}.nx-ai-panel{right:12px;bottom:78px;width:calc(100vw - 24px);height:min(65dvh,560px)}}`;
 document.head.append(aiStyle);
 const launch=document.createElement("button");launch.type="button";launch.className="nx-ai-launch";launch.textContent="AI";launch.setAttribute("aria-label","Open NEXUS AI Assistant");
 const panel=document.createElement("section");panel.className="nx-ai-panel";panel.hidden=true;panel.setAttribute("aria-label","NEXUS AI Assistant");
 const head=document.createElement("div");head.className="nx-ai-head";const title=document.createElement("div");const titleText=document.createElement("b");titleText.textContent="NEXUS AI Assistant";const subtitle=document.createElement("small");subtitle.textContent="ISP operations help · AI generated";title.append(titleText,subtitle);
 const close=document.createElement("button");close.type="button";close.className="nx-ai-close";close.textContent="×";close.setAttribute("aria-label","Close assistant");head.append(title,close);
 const messages=document.createElement("div");messages.className="nx-ai-messages";const welcome=document.createElement("div");welcome.className="nx-ai-msg assistant";welcome.textContent="Assalam-o-alaikum! Main NEXUS AI Assistant hoon. ISP billing, customers, packages, FTTH aur network operations ke bare mein sawal pooch sakte hain. Main aapke live customer records ko abhi automatically access nahi karta.";messages.append(welcome);
 const form=document.createElement("form");form.className="nx-ai-compose";const input=document.createElement("textarea");input.rows=2;input.maxLength=8000;input.placeholder="Apna sawal likhein…";input.setAttribute("aria-label","Message for NEXUS AI");const send=document.createElement("button");send.type="submit";send.textContent="Send";form.append(input,send);panel.append(head,messages,form);document.body.append(launch,panel);
 const aiHistory=[];
 const addMessage=(value,kind)=>{const node=document.createElement("div");node.className="nx-ai-msg "+kind;node.textContent=value;messages.append(node);messages.scrollTop=messages.scrollHeight;return node};
 launch.addEventListener("click",()=>{panel.hidden=!panel.hidden;if(!panel.hidden)input.focus()});close.addEventListener("click",()=>panel.hidden=true);
 form.addEventListener("submit",async event=>{event.preventDefault();const message=input.value.trim();if(!message)return;addMessage(message,"user");input.value="";send.disabled=true;send.textContent="…";const pending=addMessage("Jawab tayyar ho raha hai…","assistant");const nextHistory=aiHistory.slice(-10).concat({role:"user",content:message});try{const result=await call("/api/v1/ai/chat",{method:"POST",body:JSON.stringify({messages:nextHistory})});const answer=result?.answer||result?.data?.message||"AI ne koi text response nahi diya.";pending.textContent=answer;aiHistory.push({role:"user",content:message},{role:"model",content:answer});if(aiHistory.length>12)aiHistory.splice(0,aiHistory.length-12)}catch(error){pending.textContent=error.message;pending.style.color="#a33f38"}finally{send.disabled=false;send.textContent="Send";messages.scrollTop=messages.scrollHeight;input.focus()}});
 input.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();form.requestSubmit()}});
 }
 initAiAssistant();

document.querySelectorAll(".nav-item").forEach(a=>a.addEventListener("click",e=>{let v=(a.getAttribute("href")||"#").slice(1)||"dashboard";if(v==="support")v="tickets";if(["dashboard","customers","subscriptions","billing","tickets","packages","routers","staff","reports","performance","audit","tr069"].includes(v)){e.preventDefault();load(v);$("#sidebar")?.classList.remove("open")}}));
if(token){if(shell)shell.style.display="";load("dashboard")}else{auth(false);if(new URLSearchParams(location.hash.slice(1)).has("reset"))resetForm()}
})();