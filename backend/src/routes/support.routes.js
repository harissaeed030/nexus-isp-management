export function registerSupportRoutes(app,{db,auth,audit,fail}) {
  app.patch("/api/v1/tickets/:id/assignment",auth,(req,res)=>{
    const ticket=db.prepare("SELECT id,assigned_to_user_id FROM support_tickets WHERE id=? AND tenant_id=?").get(req.params.id,req.user.tenant_id);
    if(!ticket)return fail(res,404,"Ticket not found.");
    const next=req.body?.assignedToUserId||null;
    if(next!==null&&!db.prepare("SELECT id FROM users WHERE id=? AND tenant_id=? AND status='active'").get(next,req.user.tenant_id))
      return fail(res,404,"Active staff assignee not found in this workspace.");
    db.prepare("UPDATE support_tickets SET assigned_to_user_id=?,assigned_at=CASE WHEN ? IS NULL THEN NULL ELSE CURRENT_TIMESTAMP END WHERE id=? AND tenant_id=?")
      .run(next,next,ticket.id,req.user.tenant_id);
    audit(req.user,"assign","ticket",ticket.id);
    res.json({success:true,data:db.prepare("SELECT t.*,u.full_name assignee_name FROM support_tickets t LEFT JOIN users u ON u.id=t.assigned_to_user_id AND u.tenant_id=t.tenant_id WHERE t.id=? AND t.tenant_id=?").get(ticket.id,req.user.tenant_id)});
  });
  app.patch("/api/v1/tickets/:id/resolution",auth,(req,res)=>{
    const ticket=db.prepare("SELECT id,status,resolution_note FROM support_tickets WHERE id=? AND tenant_id=?").get(req.params.id,req.user.tenant_id);
    if(!ticket)return fail(res,404,"Ticket not found.");
    const status=req.body?.status;
    const note=req.body?.resolutionNote;
    if(!["open","in_progress","resolved","closed"].includes(status))
      return fail(res,400,"Valid ticket status is required.");
    if(note!==undefined&&(typeof note!=="string"||note.trim().length>2000))
      return fail(res,400,"Resolution note must be text up to 2000 characters.");
    db.prepare("UPDATE support_tickets SET status=?,resolution_note=?,resolved_at=CASE WHEN ? IN ('resolved','closed') THEN COALESCE(resolved_at,CURRENT_TIMESTAMP) ELSE NULL END WHERE id=? AND tenant_id=?")
      .run(status,note===undefined?ticket.resolution_note:(note.trim()||null),status,ticket.id,req.user.tenant_id);
    audit(req.user,"update","ticket_resolution",ticket.id);
    res.json({success:true,data:db.prepare("SELECT * FROM support_tickets WHERE id=? AND tenant_id=?").get(ticket.id,req.user.tenant_id)});
  });
}
