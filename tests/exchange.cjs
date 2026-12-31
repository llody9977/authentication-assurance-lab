"use strict";

// Run against the local source or the exact staged Pages assets.
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");
const {webcrypto} = require("node:crypto");
const script = path.resolve(process.argv[2] || "web", "exchange.js");
const code = fs.readFileSync(script, "utf8");
globalThis.crypto ??= webcrypto;
require(script);
const {scenarios, source, run} = globalThis.Federation;

const order = ["enrol", "trust", "request", "signin", "exchange", "verify", "policy", "key", "access"];
const cases = {
  success: null,
  "no-ial": ["policy", "Declared IAL"],
  audience: ["verify", "Single audience"],
  expired: ["verify", "Time window"],
  replay: ["verify", "Assertion ID"],
  nonce: ["verify", "Nonce"],
  aal1: ["policy", "Declared AAL"],
  signature: ["verify", "ID token signature"],
  "no-signal": ["policy", "Bound key signal"],
  "key-fail": ["key", "Challenge signature"],
  bound: null,
  permission: ["access", "Read payouts"],
  state: ["exchange", "Callback state"],
  pkce: ["exchange", "PKCE challenge"]
};

function checkOutput(value) {
  if (value === null) return;
  if (typeof value === "object") {
    // Include non-enumerable state in the review by rejecting opaque objects.
    assert.ok(Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype);
    for (const [name, field] of Object.entries(value)) {
      assert.doesNotMatch(name, /^(privateKey|password|code_verifier|client_secret|client_assertion|access_token|id_token)$/i);
      checkOutput(field);
    }
  } else {
    assert.ok(["string", "boolean", "number"].includes(typeof value));
    if (typeof value === "string") assert.doesNotMatch(value, /eyJ[\w-]+\.[\w-]+\.[\w-]+/);
  }
}

async function checkScenario(id) {
  const output = await run(id);
  const {steps, session, allowed, reason, required} = output;
  const failure = cases[id];
  checkOutput(output);
  assert.equal(allowed, !failure, id);
  assert.equal(session, !failure || id === "permission", id);
  const fal = ["bound", "key-fail", "no-signal"].includes(id) ? 3 : 2;
  assert.deepEqual(required, {ial: 2, aal: 2, fal});
  assert.deepEqual(steps.map(s => s.id), order);
  assert.equal(reason, (failure ? steps.find(s => s.id === failure[0]) : steps.at(-1)).summary);
  let stopped = false;
  for (const step of steps) {
    const skip = stopped || (step.id === "key" && fal === 2);
    const fail = step.id === failure?.[0];
    assert.equal(step.status, skip ? "skip" : fail ? "fail" : "pass", id + "/" + step.id);
    assert.ok(step.summary.length);
    assert.deepEqual(step.checks.filter(c => c.ok === false).map(c => c.label), fail ? [failure[1]] : []);
    assert.equal(step.checks.length === 0, skip);
    if (skip) assert.deepEqual(step.data, {});
    for (const check of step.checks) {
      assert.ok([true, false, null].includes(check.ok));
      for (const field of ["label", "expected", "actual"]) assert.equal(typeof check[field], "string");
    }
    if (fail) stopped = true;
  }
  return Object.fromEntries(steps.map(s => [s.id, s.data]));
}

// No Web Crypto must mean no simulated success. The isolated context
// also lets the test check that an invalid portal signature stops redemption.
async function checkCapabilities() {
  const apiWith = crypto => {
    const context = {TextEncoder, btoa, crypto};
    vm.runInNewContext(code, context);
    return context.Federation;
  };
  await assert.rejects(apiWith(undefined).run("success"), /Web Crypto/);
  const checks = [];
  const subtle = new Proxy(webcrypto.subtle, {
    get(target, prop) {
      if (prop === "verify") return async () => false;
      return (...args) => {
        if (prop === "generateKey") checks.push(args[1]);
        return target[prop](...args);
      };
    }
  });
  const failed = await apiWith({subtle, getRandomValues: webcrypto.getRandomValues.bind(webcrypto)}).run("success");
  assert.equal(failed.session, false);
  assert.equal(failed.allowed, false);
  assert.equal(failed.steps.find(s => s.status === "fail").id, "exchange");
  assert.ok(checks.length >= 3 && checks.every(extractable => !extractable));
}

// Check the client assertion policy in isolation. The end-to-end cases and
// checkCapabilities separately exercise the signature operation and failure.
async function clientAssertionPolicy() {
  const policy = Federation.helpers.exchange.filter(src =>
    /function (authenticateClient|soleAudience)\(/.test(src));
  const authenticate = vm.runInNewContext(policy.join("\n") + "\nauthenticateClient", {
    verifies: async (_proof, _kid, _key, typ) => typ === "client-authentication+jwt"
  });
  const issuer = "https://idp.example";
  const registration = {issuer, client_id:"payouts", token_endpoint:issuer + "/token"};
  const claims = {iss:"payouts", sub:"payouts", aud:issuer, iat:1, exp:61, jti:"unique"};
  for (const [aud,ok] of [[issuer,true],[[issuer],true],[registration.token_endpoint,false],
    [[issuer,"payouts"],false],["payouts",false],[issuer + "/",false],[null,false]]) {
    const ctx = {registration, now:2, clientProofs:new Set()};
    const proof = {claims:{...claims,aud}};
    assert.equal(await authenticate(ctx,proof),ok,"Client JWT audience "+JSON.stringify(aud));
    assert.equal(await authenticate(ctx,proof),false,"Rejected or already used");
  }
  for (const invalid of [{jti:""},{exp:2},{iat:3},{iss:"another-client"},{sub:"another-client"}]) {
    const ctx = {registration, now:2, clientProofs:new Set()};
    assert.equal(await authenticate(ctx,{claims:{...claims,...invalid}}),false);
  }
}

async function main() {
  assert.deepEqual(scenarios.map(s => s.id).sort(), Object.keys(cases).sort());
  assert.deepEqual(Object.keys(source), order);
  for (const snippets of Object.values(Federation.helpers)) {
    for (const snippet of snippets) assert.ok(code.includes(snippet));
  }
  assert.ok(Federation.helpers.verify.some(fragment => fragment.includes("crypto.subtle.verify")));
  for (const id of order) {
    assert.ok(source[id].includes("function " + id + "(ctx)") && code.includes(source[id]));
  }
  await assert.rejects(run("unknown"), RangeError);
  await checkCapabilities();
  await clientAssertionPolicy();
  const ids = Object.keys(cases);
  const results = await Promise.all(ids.map(checkScenario));
  const data = Object.fromEntries(ids.map((id, index) => [id, results[index]]));
  const base = data.success;
  assert.equal(base.request.state, base.signin.callback.state);
  assert.equal(base.request.nonce, base.verify.claims.nonce);
  assert.equal(base.signin.callback.code, "Withheld");
  assert.equal(base.exchange.code_consumed, true);
  assert.equal(base.exchange.client_proof_type, "client-authentication+jwt");
  assert.equal(base.exchange.client_proof_audience, base.trust.issuer);
  assert.equal(base.exchange.token_endpoint,base.trust.token_endpoint);
  assert.notEqual(base.exchange.client_proof_audience,base.exchange.token_endpoint);
  assert.equal(base.verify.claims.aud,base.trust.client_id);
  assert.notEqual(base.verify.claims.aud,base.exchange.client_proof_audience);
  assert.match(base.request.code_challenge, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(base.request.code_challenge, base.exchange.computed_challenge);
  assert.notEqual(data.pkce.request.code_challenge, data.pkce.exchange.computed_challenge);
  assert.equal(data.pkce.exchange.code_consumed, undefined);
  assert.equal(data.state.exchange.client_authentication, undefined);
  assert.equal(data.signature.verify.claims, undefined);
  assert.equal(data.audience.verify.claims.aud, "payroll");
  assert.ok(data.expired.verify.claims.exp <= data.expired.verify.checked_at);
  assert.ok(data.replay.verify.claims.exp > data.replay.verify.checked_at);
  assert.notEqual(data.nonce.request.nonce, data.nonce.verify.claims.nonce);
  assert.equal(data["no-ial"].policy.declared.ial, null);
  assert.equal(data["no-ial"].verify.claims.demo_ial, undefined);
  assert.equal(data["no-signal"].policy.demo_bound_key, null);
  assert.equal(data.bound.key.verified, true);
  assert.equal(data["key-fail"].key.verified, false);
  assert.deepEqual(data.bound.policy.declared, {...base.policy.declared, fal: 3});
  assert.equal(data.permission.access.granted, false);
  assert.equal(data.permission.access.session, "Active");
  const again = await checkScenario("success");
  for (const name of ["state", "nonce", "code_challenge"]) assert.notEqual(base.request[name], again.request[name]);
  assert.notEqual(base.verify.claims.jti, again.verify.claims.jti);
  assert.notEqual(data.bound.key.challenge, (await checkScenario("bound")).key.challenge);
  console.log("Passed " + ids.length + " federation scenarios, fresh runs and unavailable or failed cryptography checks.");
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
