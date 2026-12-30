'use strict';

// Exercise the browser-facing API using exactly the module and runtime to deploy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || 'web');
const file = name => path.join(root, name);

async function testSite() {
  const html = fs.readFileSync(file('index.html'), 'utf8');
  for (const asset of ['app.js', 'style.css', 'mark.svg', 'wasm_exec.js']) {
    assert.ok(html.includes('./' + asset), 'Missing relative asset reference for ' + asset);
    assert.ok(fs.statSync(file(asset)).size > 0, 'Missing or empty asset ' + asset);
  }
  assert.ok(fs.statSync(file('go-LICENSE.txt')).size > 0);
  const client = fs.readFileSync(file('app.js'), 'utf8');
  assert.ok(client.includes('lab.wasm') && client.includes('assessAAL'));

  globalThis.crypto ??= require('node:crypto').webcrypto;
  require(file('wasm_exec.js'));
  const go = new Go();
  const {instance} = await WebAssembly.instantiate(fs.readFileSync(file('lab.wasm')), go.importObject);
  go.run(instance).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
  assert.equal(typeof globalThis.assessAAL, 'function');
  const assess = ids => JSON.parse(globalThis.assessAAL(JSON.stringify(ids)));
  const catalogue = assess([]).methods;
  assert.ok(html.includes('href="#cheat-sheet"') && html.includes('id="cheat-sheet"'));
  assert.ok(html.includes('id="sheet-rows"') && client.includes('sheet-rows'));
  for (const method of catalogue) {
    assert.equal(method.levels.length, 3, 'One cheat sheet cell per level');
    const level = assess([method.id]).level;
    method.levels.forEach((label, i) => {
      assert.ok(label.length > 0);
      assert.equal(label === 'On its own', level >= i + 1, method.name);
    });
  }
  const ids = new Set(catalogue.map(method => method.id));
  assert.equal(ids.size, catalogue.length, 'Method IDs must be unique');

  const cases = [
    [[], 0],
    [['email'], 0],
    [['otp'], 1],
    [['otp', 'token'], 1],
    [['password', 'otp'], 2],
    [['otp', 'password'], 2],
    [['passkey-bio'], 2],
    [['key-pin'], 3],
    [['password', 'key-password'], 3]
  ];
  for (const [selection, level] of cases) {
    for (const id of selection) assert.ok(ids.has(id), 'Unknown method ' + id);
    const result = assess(selection);
    assert.equal(result.level, level, 'Unexpected level for ' + JSON.stringify(selection));
    assert.ok(Array.isArray(result.factors) && Array.isArray(result.warnings));
    assert.equal(typeof result.phishingResistant, 'boolean');
    assert.equal(typeof result.replayResistant, 'boolean');
  }
  console.log('Passed ' + cases.length + ' WebAssembly cases across ' + ids.size + ' available methods.');
}

testSite().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
