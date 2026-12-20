import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { customerInvoiceRows } from "../src/routes/portal-notification.routes.js";

test("customer portal migration creates isolated accounts and notification outbox",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec(`
 CREATE TABLE tenants(id TEXT PRIMARY KEY,name TEXT,slug TEXT);
 CREATE TABLE users(id TEXT PRIMARY KEY,tenant_id TEXT);
 CREATE TABLE customers(id TEXT PRIMARY KEY,tenant_id TEXT,customer_code TEXT,full_name TEXT);
 CREATE TABLE subscriptions(id TEXT PRIMARY KEY,tenant_id TEXT,customer_id TEXT);
 CREATE TABLE invoices(id TEXT PRIMARY KEY,tenant_id TEXT,customer_id TEXT);
 CREATE TABLE support_tickets(id TEXT PRIMARY KEY,tenant_id TEXT,customer_id TEXT);
 `);
 const sql=readFileSync(new URL("../migrations/003_customer_portal_notifications.sql",import.meta.url),"utf8");
 db.exec(sql);
 for(const table of ["customer_portal_accounts","customer_portal_sessions","notification_templates","notification_outbox"])
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table));
 db.prepare("INSERT INTO tenants(id,name,slug) VALUES('t1','ISP One','isp-one'),('t2','ISP Two','isp-two')").run();
 db.prepare("INSERT INTO customers(id,tenant_id,customer_code,full_name) VALUES('c1','t1','NXS-1','One'),('c2','t2','NXS-1','Two')").run();
 assert.throws(()=>db.prepare("INSERT INTO customer_portal_accounts(id,tenant_id,customer_id,password_hash) VALUES('a1','t1','c2','hash')").run(),/tenant mismatch/);
 db.prepare("INSERT INTO customer_portal_accounts(id,tenant_id,customer_id,password_hash) VALUES('a1','t1','c1','hash')").run();
 db.prepare("INSERT INTO customer_portal_sessions(token_hash,account_id,expires_at) VALUES('token','a1','2099-01-01T00:00:00.000Z')").run();
 assert.equal(db.prepare("SELECT COUNT(*) count FROM customer_portal_sessions").get().count,1);
 db.close();
});


test("customer invoice balances include payment reversals and credit notes within the tenant",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec(`
 CREATE TABLE tenants(id TEXT PRIMARY KEY);
 CREATE TABLE users(id TEXT PRIMARY KEY,tenant_id TEXT);
 CREATE TABLE customers(id TEXT PRIMARY KEY,tenant_id TEXT);
 CREATE TABLE invoices(id TEXT PRIMARY KEY,tenant_id TEXT,customer_id TEXT,amount_pkr INTEGER,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE payments(id TEXT PRIMARY KEY,tenant_id TEXT,invoice_id TEXT,amount_pkr INTEGER,method TEXT DEFAULT 'cash');
 `);
 db.exec(readFileSync(new URL("../migrations/008_financial_management.sql",import.meta.url),"utf8"));
 db.prepare("INSERT INTO tenants(id) VALUES('t1'),('t2')").run();
 db.prepare("INSERT INTO users(id,tenant_id) VALUES('u1','t1'),('u2','t2')").run();
 db.prepare("INSERT INTO customers(id,tenant_id) VALUES('c1','t1'),('c2','t2')").run();
 db.prepare("INSERT INTO invoices(id,tenant_id,customer_id,amount_pkr) VALUES('i1','t1','c1',1000),('i2','t2','c2',900)").run();
 db.prepare("INSERT INTO payments(id,tenant_id,invoice_id,amount_pkr) VALUES('p1','t1','i1',700),('p2','t2','i2',900)").run();
 db.prepare("INSERT INTO payment_reversals(id,tenant_id,payment_id,amount_pkr,reason,created_by) VALUES('r1','t1','p1',100,'refund','u1')").run();
 db.prepare("INSERT INTO credit_notes(id,tenant_id,invoice_id,amount_pkr,reason,created_by) VALUES('n1','t1','i1',200,'service credit','u1')").run();
 const rows=customerInvoiceRows(db,"t1","c1");
 assert.equal(rows.length,1);
 assert.equal(rows[0].paid_pkr,700);
 assert.equal(rows[0].reversed_pkr,100);
 assert.equal(rows[0].credit_notes_pkr,200);
 assert.equal(Math.max(0,rows[0].amount_pkr-rows[0].credit_notes_pkr-rows[0].paid_pkr+rows[0].reversed_pkr),200);
 db.close();
});
