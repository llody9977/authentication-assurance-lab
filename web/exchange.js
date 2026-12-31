"use strict";

// A closed teaching model. All three roles live in this browser and share a
// clock. Only scenario IDs are inputs. Never use this to accept outside tokens.
(() => {
  const scenarios = [
    ["success", "Report opens", "The portal requires IAL2, AAL2 and FAL2. The account can read payouts."],
    ["no-ial", "No IAL declared", "Sign-in succeeds at the provider. Neither the assertion nor the agreement supplies an IAL."],
    ["audience", "Wrong audience", "The provider signs a valid ID token for the payroll app instead of this portal."],
    ["expired", "Expired ID token", "The portal receives a signed ID token after its acceptance window."],
    ["replay", "Reused ID token", "A second copy of the same signed assertion arrives while it is still valid."],
    ["nonce", "Different sign-in", "The ID token belongs to a different request. Its nonce does not match."],
    ["aal1", "Password only", "The provider reports AAL1 for a report that requires AAL2."],
    ["signature", "Invalid signature", "The signature does not verify with the provider’s registered public key."],
    ["no-signal", "Missing key signal", "The portal requires the bound-key route to FAL3. The provider omits the required indicator."],
    ["key-fail", "Wrong security key", "The portal receives a response from a key other than the one registered to the account."],
    ["bound", "FAL3 with a bound key", "The provider flags the assertion and the portal verifies control of the registered key."],
    ["permission", "No report permission", "All sign-in checks pass, but this account cannot read payouts."],
    ["state", "Unmatched callback", "The browser returns a state value that does not belong to the portal’s pending request."],
    ["pkce", "Incorrect PKCE verifier", "The provider compares the code verifier with the original challenge and finds a mismatch."]
  ].map(([id, label, description]) => Object.freeze({id, label, description}));

  const issuer = "https://idp.example";
  const client = "payouts";
  const redirect = "https://payouts.example/callback";
  const endpoint = issuer + "/token";
  const subject = "s-7341";
  const algorithm = {name: "ECDSA", hash: "SHA-256"};
  const utf8 = new TextEncoder();
  const encode = value => utf8.encode(value);
  const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
  const short = value => value.slice(0, 10) + "…";
  const pair = () => crypto.subtle.generateKey(
    {name: "ECDSA", namedCurve: "P-256"}, false, ["sign", "verify"]
  );
  const s256 = async verifier => base64url(await crypto.subtle.digest("SHA-256", encode(verifier)));

  // JWS signing input, RFC 7515 §5.1. These components stay in memory.
  function signingInput(header, claims) {
    const part = value => base64url(encode(JSON.stringify(value)));
    return encode(part(header) + "." + part(claims));
  }

  async function sign(privateKey, kid, claims, typ = "JWT") {
    const header = {typ, alg: "ES256", kid};
    const signature = await crypto.subtle.sign(algorithm, privateKey, signingInput(header, claims));
    return {header, claims, signature};
  }

  function verifies(token, kid, publicKey, expectedType = "JWT") {
    const {header, claims, signature} = token;
    // The lab issues explicit types. Legacy client assertions without a
    // specific type still need the same issuer, audience and signature checks.
    const typeOK = header.typ === expectedType || (expectedType === "client-authentication+jwt" &&
      (header.typ === undefined || header.typ === "JWT"));
    return header.alg === "ES256" && header.kid === kid && typeOK &&
      crypto.subtle.verify(algorithm, publicKey, signature, signingInput(header, claims));
  }

  function soleAudience(aud, expected) {
    return aud === expected || (Array.isArray(aud) && aud.length === 1 && aud[0] === expected);
  }

  function check(label, expected, actual, ok = expected === actual) {
    return {label, expected, actual, ok};
  }

  function result(summary, checks, data) {
    return {status: checks.some(c => c.ok === false) ? "fail" : "pass", summary, checks, data};
  }

  function skip(summary) {
    return {status: "skip", summary, checks: [], data: {}};
  }

  function enrol(ctx) {
    // A supplied proofing record, not an automated assessment of documents.
    const declared = ctx.id !== "no-ial";
    ctx.account = {sub: subject, ...(declared ? {demo_ial: 2, demo_path: "biometric"} : {})};
    return result(declared
      ? "The provider has a prior IAL2 enrolment record. No documents travel to the portal."
      : "The account has no declared IAL. The portal will need to decide whether that is enough.", [
      check("Subscriber record", "Existing account", subject, null),
      check("Proofing record", "Checked at policy step", declared ? "IAL2" : "Not declared", null)
    ], {subscriber: subject, proofing: declared ? "Simulated IAL2 biometric pathway" : "No IAL asserted"});
  }

  async function trust(ctx) {
    // Separate signing keys for provider assertions, portal authentication
    // and the subscriber's already registered authenticator. No real IdP.
    [ctx.idp, ctx.portal, ctx.device] = await Promise.all([pair(), pair(), pair()]);
    ctx.registration = {
      issuer, client_id: client, redirect_uri: redirect, token_endpoint: endpoint,
      idpKey: ctx.idp.publicKey, portalKey: ctx.portal.publicKey
    };
    ctx.member = {iss: issuer, sub: subject, key: ctx.device.publicKey, read: ctx.id !== "permission"};
    return result("The parties already know each other’s identifiers and public keys. The agreement defines how to read the lab’s assurance claims.", [
      check("Trust agreement", "Pre-established", "Assumed", null),
      check("Signing keys", "Separate keys", "Provider and portal", ctx.registration.idpKey !== ctx.registration.portalKey)
    ], {
      issuer, client_id: client, redirect_uri: redirect, token_endpoint: endpoint,
      token_endpoint_auth_method: "private_key_jwt", id_token_signed_response_alg: "ES256",
      identifiers: "Manually configured in this model", minimum_levels: ctx.required,
      proofing_terms: "A missing demo_ial means the provider makes no IAL claim."
    });
  }

  async function request(ctx) {
    // RFC 7636 §§4.1–4.3. The verifier remains at the portal until redemption.
    ctx.verifier = random();
    ctx.pending = {state: random(), nonce: random()};
    ctx.auth = {
      response_type: "code", scope: "openid", client_id: client, redirect_uri: redirect,
      ...ctx.pending, code_challenge_method: "S256", code_challenge: await s256(ctx.verifier)
    };
    const registered = ctx.registration;
    return result("The portal starts a new sign-in. It sends the provider a PKCE challenge and keeps the verifier.", [
      check("Client ID", registered.client_id, ctx.auth.client_id),
      check("Callback address", registered.redirect_uri, ctx.auth.redirect_uri),
      check("Challenge method", "S256", ctx.auth.code_challenge_method)
    ], {...ctx.auth, state: short(ctx.auth.state), nonce: short(ctx.auth.nonce)});
  }

  function signin(ctx) {
    const passwordOnly = ctx.id === "aal1";
    ctx.authentication = {demo_aal: passwordOnly ? 1 : 2, amr: passwordOnly ? ["pwd"] : ["pwd", "otp"]};
    const code = random();
    ctx.grant = {
      code, client: ctx.auth.client_id, redirect: ctx.auth.redirect_uri,
      challenge: ctx.auth.code_challenge, expires: ctx.now + 120, used: false
    };
    ctx.callback = {code, state: ctx.id === "state" ? random() : ctx.auth.state};
    return result(passwordOnly
      ? "The provider accepts a password and reports AAL1. The portal still needs to check its own minimum."
      : "The provider accepts a password and app code in this AAL2 example. The browser returns an authorization code to the portal.", [
      check("Provider sign-in", "Test account", passwordOnly ? "Password" : "Password + app code", null),
      check("Authorization code", "Single use", "Issued, checked at redemption", null)
    ], {...ctx.authentication, callback: {code: "Withheld", state: short(ctx.callback.state)}, code_lifetime_seconds: 120});
  }

  // OIDC Core §9 with RFC 10070 §4. The client assertion goes to the
  // token endpoint, but its sole audience is the server's issuer identifier.
  async function clientProof(ctx) {
    return sign(ctx.portal.privateKey, "portal-key", {
      iss: client, sub: client, aud: issuer, iat: ctx.now, exp: ctx.now + 60, jti: random()
    }, "client-authentication+jwt");
  }

  async function authenticateClient(ctx, proof) {
    const c = proof.claims;
    if (!await verifies(proof, "portal-key", ctx.registration.portalKey, "client-authentication+jwt") ||
        c.iss !== ctx.registration.client_id || c.sub !== c.iss || !soleAudience(c.aud, ctx.registration.issuer) ||
        !Number.isFinite(c.iat) || c.iat > ctx.now || !Number.isFinite(c.exp) || ctx.now >= c.exp ||
        typeof c.jti !== "string" || !c.jti || ctx.clientProofs.has(c.jti)) return false;
    ctx.clientProofs.add(c.jti);
    return true;
  }

  async function issueIDToken(ctx) {
    const iat = ctx.now - (ctx.id === "expired" ? 420 : 0);
    const claims = {
      iss: issuer, aud: ctx.id === "audience" ? "payroll" : ctx.grant.client,
      iat, exp: iat + 300, auth_time: iat - 5, jti: random(),
      nonce: ctx.id === "nonce" ? random() : ctx.auth.nonce,
      ...ctx.account, ...ctx.authentication,
      demo_fal: ctx.required.fal
    };
    if (claims.demo_fal === 3 && ctx.id !== "no-signal") claims.demo_bound_key = true;
    // Fixtures use a second test signing key for the invalid signature case.
    const signer = ctx.id === "signature" ? await pair() : ctx.idp;
    return sign(signer.privateKey, "idp-key", claims);
  }

  async function exchange(ctx) {
    const callback = ctx.callback;
    const stateOK = callback.state === ctx.pending.state;
    const checks = [check("Callback state", short(ctx.pending.state), short(callback.state), stateOK)];
    const data = {state_matches: stateOK};
    if (!stateOK) return result("The callback does not match this browser’s request. The portal stops before exchanging the code.", checks, data);

    const proof = await clientProof(ctx);
    const authenticated = await authenticateClient(ctx, proof);
    Object.assign(data, {
      grant_type: "authorization_code", client_authentication: "private_key_jwt",
      token_endpoint: ctx.registration.token_endpoint, client_proof_type: proof.header.typ,
      client_proof_audience: proof.claims.aud
    });
    checks.push(check("Portal client assertion", "Valid", authenticated ? "Valid" : "Rejected"));
    if (!authenticated) return result("The provider could not authenticate the portal.", checks, data);

    const grant = ctx.grant;
    const valid = !grant.used && callback.code === grant.code && grant.expires > ctx.now &&
      grant.client === client && grant.redirect === redirect;
    checks.push(check("Code and client binding", "Valid", valid ? "Valid" : "Rejected"));
    if (!valid) return result("The provider rejected the authorization code.", checks, data);

    const verifier = ctx.id === "pkce" ? random() : ctx.verifier;
    const challenge = await s256(verifier);
    const matched = challenge === grant.challenge;
    checks.push(check("PKCE challenge", short(grant.challenge), short(challenge), matched));
    Object.assign(data, {original_challenge: grant.challenge, computed_challenge: challenge});
    if (!matched) return result("The verifier produces a different challenge. The provider issues no ID token.", checks, data);

    grant.used = true;
    ctx.token = await issueIDToken(ctx);
    return result("The provider authenticates the portal, checks PKCE and consumes the code. This lab follows the ID token from the response.", checks, {...data, code_consumed: true});
  }

  // OIDC Core §3.1.3.7 and SP 800-63C-4 §§2.3–2.4 and 4.9. This profile
  // requires a single audience and nonce. Each run has its own replay cache.
  async function verify(ctx) {
    const {header, claims: c} = ctx.token;
    const valid = await verifies(ctx.token, "idp-key", ctx.registration.idpKey);
    const checks = [check("ID token signature", "Valid", valid ? "Valid" : "Invalid")];
    if (!valid) return result("The signature fails against the trusted provider key. The portal cannot rely on any claims.", checks, {header});

    const data = {header, claims: {...c, nonce: short(c.nonce), jti: short(c.jti)}};
    checks.push(check("Issuer", ctx.registration.issuer, c.iss));
    if (c.iss !== ctx.registration.issuer) return result("This is not the expected identity provider.", checks, data);
    const recipientOK = soleAudience(c.aud, ctx.registration.client_id);
    checks.push(check("Single audience", ctx.registration.client_id, String(c.aud), recipientOK));
    if (!recipientOK) return result("The signature passes, but the portal is not the sole intended recipient. It rejects this ID token.", checks, data);

    const inTime = c.auth_time <= c.iat && c.iat <= ctx.now && ctx.now < c.exp;
    checks.push(check("Time window", "Within validity", inTime ? "Within validity" : "Expired"));
    data.checked_at = ctx.now;
    if (!inTime) return result("The portal’s clock is outside the signed validity window. The token has expired.", checks, data);

    checks.push(check("Nonce", short(ctx.pending.nonce), short(c.nonce), c.nonce === ctx.pending.nonce));
    if (c.nonce !== ctx.pending.nonce) return result("The signed nonce belongs to another sign-in request.", checks, data);

    // Seed only the replay fixture with this assertion's previous receipt.
    const receipt = JSON.stringify([c.iss, c.jti]);
    if (ctx.id === "replay") ctx.receipts.add(receipt);
    const fresh = !ctx.receipts.has(receipt);
    checks.push(check("Assertion ID", "Unused", fresh ? "Unused" : "Already accepted"));
    if (!fresh) return result("The portal already accepted this assertion ID. It refuses a second use even though the token has not expired.", checks, data);
    ctx.receipts.add(receipt);

    const linked = c.iss === ctx.member.iss && c.sub === ctx.member.sub;
    checks.push(check("Issuer and subject", "Linked account", linked ? "Linked account" : "Unknown account"));
    if (!linked) return result("The portal cannot match this identity to an account.", checks, data);
    ctx.claims = c;
    return result("The portal verifies the signature and claims, then finds the account using the issuer and subject together.", checks, data);
  }

  function policy(ctx) {
    // demo_* names belong to this fictional trust agreement. The portal
    // never derives a level from the method names or an absent claim.
    const c = ctx.claims;
    const checks = [];
    const supplied = {ial: c.demo_ial ?? null, aal: c.demo_aal, fal: c.demo_fal};
    const data = {required: ctx.required, declared: supplied};
    for (const dimension of ["ial", "aal", "fal"]) {
      const name = dimension.toUpperCase();
      const level = supplied[dimension];
      const minimum = ctx.required[dimension];
      const met = [1, 2, 3].includes(level) && level >= minimum;
      checks.push(check("Declared " + name, name + minimum, level === null ? "Not declared" : name + level, met));
      if (level === null) return result("No IAL was declared. The portal cannot assume IAL1 or satisfy the report’s IAL2 requirement.", checks, data);
      if (!met) return result("The provider reports " + name + level + ". The report requires " + name + minimum + " or higher.", checks, data);
    }
    if (supplied.fal === 3) {
      const signal = c.demo_bound_key === true;
      checks.push(check("Bound key signal", "Required", signal ? "Present" : "Missing", signal));
      data.demo_bound_key = c.demo_bound_key ?? null;
      if (!signal) return result("FAL3 is stated but the bound key indicator is missing. A local prompt cannot supply the missing signal.", checks, data);
      return result("The assertion calls for a bound key. The portal still needs direct proof before it can start a session.", checks, data);
    }
    return result("The declared levels meet the report’s minimums under the simulated agreement.", checks, data);
  }

  async function key(ctx) {
    if (ctx.claims.demo_fal !== 3) return skip("This FAL2 request does not require a bound key.");
    // Actual signature operation over a synthetic challenge. This is NOT a
    // WebAuthn ceremony, browser origin check or hardware attestation.
    const challenge = random();
    const payload = encode(JSON.stringify({challenge, client, sub: ctx.member.sub, jti: ctx.claims.jti}));
    const device = ctx.id === "key-fail" ? await pair() : ctx.device;
    const proof = await crypto.subtle.sign(algorithm, device.privateKey, payload);
    const matched = await crypto.subtle.verify(algorithm, ctx.member.key, proof, payload);
    return result(matched
      ? "The portal verifies the challenge signature. The simulation assumes the registered key also meets the phishing-resistance requirement. IAL and AAL stay at 2."
      : "The response fails verification with the registered public key. The portal creates no session.", [
      check("Registered key", "On file", "On file", null),
      check("Challenge signature", "Valid", matched ? "Valid" : "Invalid")
    ], {challenge: short(challenge), subscriber: ctx.member.sub, proof: "Synthetic ECDSA challenge", verified: matched});
  }

  function access(ctx) {
    ctx.session = true;
    ctx.allowed = ctx.member.read;
    return result(ctx.allowed
      ? "The portal creates a session and confirms permission to read Friday’s payout report."
      : "The portal creates a session, but the account has no permission to read Friday’s payout report.", [
      check("Portal session", "Active", "Active"),
      check("Read payouts", "Granted", ctx.allowed ? "Granted" : "Denied")
    ], {session: "Active", permission: "payouts.read", granted: ctx.allowed});
  }

  const actions = {enrol, trust, request, signin, exchange, verify, policy, key, access};
  // Only the fixed teaching functions are shown. No execution context
  // or runtime-generated data is added to the inspector's source text.
  const source = Object.fromEntries(Object.entries(actions).map(([id, fn]) => [id, fn.toString()]));
  const helpers = Object.freeze({
    request: ["const s256 = " + s256.toString() + ";"],
    exchange: [clientProof, authenticateClient, issueIDToken, sign, verifies, soleAudience, signingInput].map(fn => fn.toString()),
    verify: [verifies, soleAudience, signingInput].map(fn => fn.toString())
  });

  async function run(id) {
    if (!scenarios.some(s => s.id === id)) throw new RangeError("Unknown federation scenario");
    if (!globalThis.crypto?.subtle) throw new Error("Web Crypto requires HTTPS or localhost.");
    const required = {ial: 2, aal: 2, fal: ["bound", "key-fail", "no-signal"].includes(id) ? 3 : 2};
    const ctx = {id, required, now: Math.floor(Date.now() / 1000),
      receipts: new Set(), clientProofs: new Set(), allowed: false, session: false};
    const steps = [];
    let failed;
    for (const [stepID, action] of Object.entries(actions)) {
      const outcome = failed ? skip("An earlier check stopped this transaction.") : await action(ctx);
      if (outcome.status === "fail") failed = outcome.summary;
      steps.push({id: stepID, ...outcome});
    }
    return {allowed: ctx.allowed, session: ctx.session, reason: failed || steps.at(-1).summary, required, steps};
  }

  globalThis.Federation = Object.freeze({scenarios: Object.freeze(scenarios), source: Object.freeze(source), helpers, run});
})();
