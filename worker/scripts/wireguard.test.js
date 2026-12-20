import test from "node:test";
import assert from "node:assert/strict";
import { nextWireGuardAddress } from "../src/index.js";
test("allocates first free address and skips reserved addresses",()=>{assert.equal(nextWireGuardAddress([]),"10.77.0.2");assert.equal(nextWireGuardAddress([{assigned_ip:"10.77.0.2"}]),"10.77.0.3");});
test("supports a configured /24 network",()=>{assert.equal(nextWireGuardAddress([{assigned_ip:"10.88.4.2"}],"10.88.4.0/24"),"10.88.4.3");});
test("rejects non-/24 pools and exhaustion",()=>{assert.throws(()=>nextWireGuardAddress([],"10.77.0.0/16"),/valid IPv4/);assert.throws(()=>nextWireGuardAddress(Array.from({length:253},(_,i)=>({assigned_ip:"10.77.0."+(i+2)}))),/exhausted/);});

test("rejects out-of-range IPv4 octets in staging address pools",()=>{assert.throws(()=>nextWireGuardAddress([],"10.999.0.0/24"),/valid IPv4/);});
