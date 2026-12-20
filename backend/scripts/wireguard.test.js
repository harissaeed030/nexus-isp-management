import test from "node:test";
import assert from "node:assert/strict";
import { nextWireGuardAddress } from "../src/routes/wireguard.routes.js";
test("allocates unique addresses and reserves .0/.1/.255",()=>{assert.equal(nextWireGuardAddress([]),"10.77.0.2");assert.equal(nextWireGuardAddress([{assigned_ip:"10.77.0.2"}]),"10.77.0.3");});
test("uses the configured /24 pool",()=>{assert.equal(nextWireGuardAddress([{assigned_ip:"10.88.4.2"}],"10.88.4.0/24"),"10.88.4.3");});
test("rejects invalid masks and exhausted pools",()=>{assert.throws(()=>nextWireGuardAddress([],"10.77.0.0/16"),/valid IPv4 \/24/);assert.throws(()=>nextWireGuardAddress(Array.from({length:253},(_,i)=>({assigned_ip:"10.77.0."+(i+2)}))),/exhausted/);});
