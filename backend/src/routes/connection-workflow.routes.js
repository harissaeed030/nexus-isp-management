import { randomUUID } from "node:crypto";

export function registerConnectionWorkflowRoutes(app,{db,auth,id=()=>randomUUID(),audit,fail}) {
  const staffRoles=["owner","admin","support","technician"];
  const canManage=(req,res,next)=>["owner","admin","support"].includes(req.user.role)?next():fail(res,403,"You do not have permission to manage connection applications.");
  const canDispatch=(req,res,next)=>["owner","admin","support"].includes(req.user.role)?next():fail(res,403,"You do not have permission to assign field work.");
  const tenant=req=>req.user.tenant_id;
  const clean=v=>typeof v==="string"?v.trim():"";

  app.get(["/api/v1/connection-applications","/api/v1/operations/applications"],auth,(req,res)=>{
    if(!staffRoles.includes(req.user.role))return fail(res,403,"Access denied.");
    const ownTech=req.user.role==="technician";
    const rows=db.prepare(`SELECT a.*,ca.name coverage_area,p.name package_name,
      (SELECT fa.id FROM field_assignments fa WHERE fa.tenant_id=a.tenant_id AND fa.application_id=a.id AND fa.status IN ('assigned','in_progress') ORDER BY fa.created_at DESC LIMIT 1) active_assignment_id
      FROM connection_applications a LEFT JOIN coverage_areas ca ON ca.id=a.coverage_area_id
      LEFT JOIN packages p ON p.id=a.package_id
      WHERE a.tenant_id=? AND (?=0 OR EXISTS(SELECT 1 FROM field_assignments f WHERE f.tenant_id=a.tenant_id AND f.application_id=a.id AND f.technician_user_id=?))
      ORDER BY a.created_at DESC`).all(tenant(req),ownTech?1:0,req.user.id);
    res.json({success:true,data:rows});
  });

  app.post(["/api/v1/connection-applications","/api/v1/operations/applications"],auth,canManage,(req,res)=>{
    const b=req.body||{},fullName=clean(b.fullName),phone=clean(b.phone),address=clean(b.address);
    if(!fullName||fullName.length>160||!phone||phone.length>40||!address||address.length>500)
      return fail(res,400,"Name, phone and address are required and must be within limits.");
    const areaId=b.coverageAreaId||null,packageId=b.packageId||null;
    if(areaId&&!db.prepare("SELECT id FROM coverage_areas WHERE id=? AND tenant_id=? AND status='active'").get(areaId,tenant(req)))return fail(res,400,"Coverage area is not active in this workspace.");
    if(packageId&&!db.prepare("SELECT id FROM packages WHERE id=? AND tenant_id=? AND status='active'").get(packageId,tenant(req)))return fail(res,400,"Package is not active in this workspace.");
    const applicationId=id(),applicationNo="APP-"+Date.now().toString(36).toUpperCase()+"-"+applicationId.slice(0,6).toUpperCase();
    db.prepare("INSERT INTO connection_applications(id,tenant_id,application_no,full_name,phone,address,coverage_area_id,package_id,notes) VALUES(?,?,?,?,?,?,?,?,?)")
      .run(applicationId,tenant(req),applicationNo,fullName,phone,address,areaId,packageId,clean(b.notes).slice(0,2000)||null);
    audit(req.user,"create","connection_application",applicationId);
    res.status(201).json({success:true,data:db.prepare("SELECT * FROM connection_applications WHERE id=? AND tenant_id=?").get(applicationId,tenant(req))});
  });

  app.patch(["/api/v1/connection-applications/:id","/api/v1/operations/applications/:id"],auth,canManage,(req,res)=>{
    const current=db.prepare("SELECT * FROM connection_applications WHERE id=? AND tenant_id=?").get(req.params.id,tenant(req));
    if(!current)return fail(res,404,"Connection application not found.");
    const b=req.body||{},status=b.status??current.status;
    if(!["pending","approved","rejected","cancelled"].includes(status))return fail(res,400,"Use installation workflow to mark an application installed.");
    const notes=b.notes===undefined?current.notes:clean(b.notes).slice(0,2000)||null;
    db.prepare("UPDATE connection_applications SET status=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND tenant_id=?")
      .run(status,notes,current.id,tenant(req));
    audit(req.user,"update","connection_application",current.id);
    res.json({success:true,data:db.prepare("SELECT * FROM connection_applications WHERE id=? AND tenant_id=?").get(current.id,tenant(req))});
  });

  app.get("/api/v1/operations/assignments",auth,(req,res)=>{
    if(!staffRoles.includes(req.user.role))return fail(res,403,"Access denied.");
    const technician=req.user.role==="technician";
    const rows=db.prepare(`SELECT f.*,a.application_no,a.full_name applicant_name,a.phone applicant_phone,
      c.full_name customer_name,u.full_name technician_name
      FROM field_assignments f LEFT JOIN connection_applications a ON a.id=f.application_id
      LEFT JOIN customers c ON c.id=f.customer_id JOIN users u ON u.id=f.technician_user_id
      WHERE f.tenant_id=? AND (?=0 OR f.technician_user_id=?) ORDER BY COALESCE(f.scheduled_at,f.created_at) DESC`)
      .all(tenant(req),technician?1:0,req.user.id);
    res.json({success:true,data:rows});
  });

  app.post("/api/v1/operations/assignments",auth,canDispatch,(req,res)=>{
    const b=req.body||{},technicianId=clean(b.technicianUserId),applicationId=b.applicationId||null,customerId=b.customerId||null;
    if(!technicianId||(!applicationId&&!customerId)|| (applicationId&&customerId))return fail(res,400,"Select one application or customer and an active technician.");
    const technician=db.prepare("SELECT id FROM users WHERE id=? AND tenant_id=? AND status='active' AND role IN ('technician','staff','admin','owner')").get(technicianId,tenant(req));
    if(!technician)return fail(res,400,"Technician must be an active staff member in this workspace.");
    if(applicationId&&!db.prepare("SELECT id FROM connection_applications WHERE id=? AND tenant_id=? AND status IN ('pending','approved')").get(applicationId,tenant(req)))return fail(res,400,"Application is not assignable.");
    if(customerId&&!db.prepare("SELECT id FROM customers WHERE id=? AND tenant_id=?").get(customerId,tenant(req)))return fail(res,400,"Customer not found in this workspace.");
    const scheduled=b.scheduledAt??null;
    if(scheduled!==null&&(typeof scheduled!=="string"||scheduled.length>40||Number.isNaN(Date.parse(scheduled))))return fail(res,400,"Scheduled time must be a valid date/time.");
    const assignmentId=id();
    db.prepare("INSERT INTO field_assignments(id,tenant_id,application_id,customer_id,technician_user_id,scheduled_at,notes) VALUES(?,?,?,?,?,?,?)")
      .run(assignmentId,tenant(req),applicationId,customerId,technicianId,scheduled,clean(b.notes).slice(0,2000)||null);
    if(applicationId)db.prepare("UPDATE connection_applications SET status='approved',updated_at=CURRENT_TIMESTAMP WHERE id=? AND tenant_id=? AND status='pending'").run(applicationId,tenant(req));
    audit(req.user,"create","field_assignment",assignmentId);
    res.status(201).json({success:true,data:db.prepare("SELECT * FROM field_assignments WHERE id=? AND tenant_id=?").get(assignmentId,tenant(req))});
  });

  app.patch("/api/v1/operations/assignments/:id",auth,(req,res)=>{
    const current=db.prepare("SELECT * FROM field_assignments WHERE id=? AND tenant_id=?").get(req.params.id,tenant(req));
    if(!current)return fail(res,404,"Field assignment not found.");
    if(req.user.role==="technician"&&current.technician_user_id!==req.user.id)return fail(res,403,"This assignment belongs to another technician.");
    if(!staffRoles.includes(req.user.role))return fail(res,403,"Access denied.");
    const b=req.body||{},status=b.status??current.status;
    if(!["assigned","in_progress","completed","cancelled"].includes(status))return fail(res,400,"Invalid assignment status.");
    if(req.user.role==="technician"&&b.technicianUserId!==undefined)return fail(res,403,"Technicians cannot reassign work.");
    const technicianId=b.technicianUserId??current.technician_user_id;
    if(!db.prepare("SELECT id FROM users WHERE id=? AND tenant_id=? AND status='active'").get(technicianId,tenant(req)))return fail(res,400,"Technician must be active in this workspace.");
    const notes=b.notes===undefined?current.notes:clean(b.notes).slice(0,2000)||null;
    db.prepare("UPDATE field_assignments SET technician_user_id=?,status=?,notes=? WHERE id=? AND tenant_id=?")
      .run(technicianId,status,notes,current.id,tenant(req));
    audit(req.user,"update","field_assignment",current.id);
    res.json({success:true,data:db.prepare("SELECT * FROM field_assignments WHERE id=? AND tenant_id=?").get(current.id,tenant(req))});
  });

  app.post("/api/v1/operations/assignments/:id/installation",auth,(req,res)=>{
    const current=db.prepare("SELECT * FROM field_assignments WHERE id=? AND tenant_id=?").get(req.params.id,tenant(req));
    if(!current)return fail(res,404,"Field assignment not found.");
    if(req.user.role==="technician"&&current.technician_user_id!==req.user.id)return fail(res,403,"This assignment belongs to another technician.");
    if(!["owner","admin","support","technician"].includes(req.user.role))return fail(res,403,"Access denied.");
    if(!current.application_id)return fail(res,400,"Installation handover is only available for application-based assignments.");
    const b=req.body||{},serial=clean(b.onuSerialNumber).toUpperCase(),rx=b.rxPowerDbm===undefined||b.rxPowerDbm===null?null:Number(b.rxPowerDbm);
    if(!serial||serial.length>100|| (rx!==null&&(!Number.isFinite(rx)||rx < -60||rx > 10)))return fail(res,400,"Valid ONU serial number and RX power (-60 to +10 dBm) are required.");
    const application=db.prepare("SELECT * FROM connection_applications WHERE id=? AND tenant_id=?").get(current.application_id,tenant(req));
    if(!application)return fail(res,404,"Application not found.");
    if(!application.coverage_area_id)return fail(res,400,"Assign a coverage area to the application before installation.");
    if(!b.oltId||!b.ponPortId)return fail(res,400,"Select the OLT and PON port before recording ONU installation.");
    const olt=db.prepare("SELECT id FROM olts WHERE id=? AND tenant_id=?").get(b.oltId,tenant(req));
    const pon=db.prepare("SELECT id FROM olt_pon_ports WHERE id=? AND olt_id=? AND tenant_id=?").get(b.ponPortId,b.oltId,tenant(req));
    if(!olt||!pon)return fail(res,400,"OLT and PON port must belong to this workspace.");
    const resultId=id();
    try {
      db.exec("BEGIN IMMEDIATE");
      const customerId=id();
      const code="CUS-"+Date.now().toString(36).toUpperCase()+"-"+customerId.slice(0,6).toUpperCase();
      db.prepare("INSERT INTO customers(id,tenant_id,customer_code,full_name,phone,address,coverage_area_id) VALUES(?,?,?,?,?,?,?)")
        .run(customerId,tenant(req),code,application.full_name,application.phone,application.address,application.coverage_area_id);
      const onuId=id();
      db.prepare("INSERT INTO onus(id,tenant_id,olt_id,pon_port_id,serial_number,customer_id,status,rx_power_dbm,notes) VALUES(?,?,?,?,?,?,'online',?,?)")
        .run(onuId,tenant(req),b.oltId,b.ponPortId,serial,customerId,rx,clean(b.notes).slice(0,1000)||null);
      db.prepare("INSERT INTO onu_service_mappings(id,tenant_id,onu_id,customer_id,service_label) VALUES(?,?,?,?,?)")
        .run(id(),tenant(req),onuId,customerId,application.application_no);
      db.prepare("INSERT INTO onu_connection_history(id,tenant_id,onu_id,event_type,new_status,details) VALUES(?,?,?,?,?,?)")
        .run(id(),tenant(req),onuId,"installed","online", "Installed from "+application.application_no);
      db.prepare("UPDATE field_assignments SET customer_id=?,status='completed',notes=COALESCE(notes,'') || ? WHERE id=? AND tenant_id=?")
        .run(customerId,clean(b.notes)?"\nInstallation: "+clean(b.notes).slice(0,1000):"\nInstallation completed.",current.id,tenant(req));
      db.prepare("UPDATE connection_applications SET status='installed',updated_at=CURRENT_TIMESTAMP WHERE id=? AND tenant_id=?").run(application.id,tenant(req));
      audit(req.user,"install","onu",onuId);
      db.exec("COMMIT");
      res.status(201).json({success:true,data:{customerId,onuId,serialNumber:serial,assignmentId:current.id,applicationId:application.id}});
    } catch(error) {
      try{db.exec("ROLLBACK");}catch{}
      if(String(error.message).includes("UNIQUE"))return fail(res,409,"ONU serial number or generated customer code already exists.");
      throw error;
    }
  });
}
