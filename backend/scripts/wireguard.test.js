import test from "node:test";
import assert from "node:assert/strict";
import { nextWireGuardAddress, isValidWireGuardIPv4, isValidWireGuardHost, isValidWireGuardPool, wireGuardGatewayAddress } from "../src/routes/wireguard.routes.js";
test("allocates unique addresses and reserves .0/.1/.255",()=>{assert.equal(nextWireGuardAddress([]),"10.77.0.2");assert.equal(nextWireGuardAddress([{assigned_ip:"10.77.0.2"}]),"10.77.0.3");});
test("uses the configured /24 pool",()=>{assert.equal(nextWireGuardAddress([{assigned_ip:"10.88.4.2"}],"10.88.4.0/24"),"10.88.4.3");});
test("rejects invalid masks and exhausted pools",()=>{assert.throws(()=>nextWireGuardAddress([],"10.77.0.0/16"),/valid IPv4 \/24/);assert.throws(()=>nextWireGuardAddress(Array.from({length:253},(_,i)=>({assigned_ip:"10.77.0."+(i+2)}))),/exhausted/);});

test("validates IPv4 endpoints and rejects out-of-range octets",()=>{assert.equal(isValidWireGuardIPv4("192.0.2.10"),true);assert.equal(isValidWireGuardIPv4("999.0.2.10"),false);assert.equal(isValidWireGuardHost("vpn.example.net"),true);assert.equal(isValidWireGuardHost("999.0.2.10"),false);});
test("validates WireGuard /24 pools without out-of-range octets",()=>{assert.equal(isValidWireGuardPool("10.77.0.0/24"),true);assert.equal(isValidWireGuardPool("10.77.999.0/24"),false);assert.equal(isValidWireGuardPool("192.168.1.0/24"),false);});

test("derives the WireGuard server address from the configured /24 pool",()=>{assert.equal(wireGuardGatewayAddress("10.88.4.0/24"),"10.88.4.1");});
