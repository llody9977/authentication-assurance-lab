'use strict';

// Test the example-to-Go adapter separately from the canonical Go rule table.
// All document subsets and sessions include the original 324 guided outcomes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(process.argv[2] || 'web');
const file = name => path.join(root, name);
const documents = ['card', 'licence', 'student', 'passport'];
const sessions = [
  ['remote', 'auto', 'remote'],
  ['remote', 'live', 'video'],
  ['site', 'auto', 'kiosk'],
  ['site', 'live', 'onsite']
];

// Indexed by binary subset of documents, then the standalone mobile wallet.
// Separate physical inspection can qualify the booklet as a second STRONG ID.
const withChip = [
  'none', 'strong', 'strong', 'two', 'fair', 'pair', 'pair', 'two',
  'passport', 'passport-plus', 'passport-plus', 'passport-plus',
  'passport-plus', 'passport-plus', 'passport-plus', 'passport-plus',
  'wallet'
];
const physical = [
  'none', 'strong', 'strong', 'two', 'fair', 'pair', 'pair', 'two',
  'passport', 'two', 'two', 'two', 'pair', 'two', 'two', 'two',
  'wallet'
];
const aliases = {
  chip:      ['none', /could not read|unreadable/i],
  signature: ['none', /signature/i],
  blurry:    ['none', /blurry/i],
  records:   ['unchecked', /conflict|disagree/i],
  face:      ['none', /did not match|mismatch/i],
  camera:    ['none', /clearly|lighting/i]
};

async function main() {
  globalThis.crypto ??= require('node:crypto').webcrypto;
  require(file('wasm_exec.js'));
  const go = new Go();
  const {instance} = await WebAssembly.instantiate(fs.readFileSync(file('lab.wasm')), go.importObject);
  go.run(instance).catch(error => { console.error(error); process.exitCode = 1; });
  const env = {};
  env.window = env;
  vm.runInNewContext(fs.readFileSync(file('proofing.js'), 'utf8'), env, {filename:file('proofing.js')});
  const {plan, inputsFor, exampleState} = env.Proofing;

  // Distinct UI errors can map to a shared Go result. Freeze the stages
  // so a concrete error cannot overwrite a later example's explanation.
  const cache = new Map();
  function evaluate(input) {
    const key = JSON.stringify(input);
    if (!cache.has(key)) {
      const result = JSON.parse(globalThis.assessIAL(key));
      result.stages.forEach(Object.freeze);
      cache.set(key, result);
    }
    return cache.get(key);
  }
  const counts = {total:0, legacyPass:0, legacyStop:0, pending:0, missing:0};
  const triggered = new Set();

  for (let mask = 0; mask < withChip.length; mask++) {
    const wallet = mask === 16;
    const docs = wallet ? ['wallet'] : documents.filter((_, i) => mask & (1 << i));
    const passport = docs.includes('passport');
    const higher = passport || docs.length > 1;
    for (const [place, help, mode] of sessions) {
      const remote = place === 'remote';
      const method = wallet ? 'wallet' : help === 'live' ? 'agent' : 'auto';
      const preset = {docs, place, help, ...(wallet ? {method} : {})};
      const base = exampleState(preset);
      const ceiling = mode === 'onsite' ? 'IAL3' : 'IAL2';
      const normal = wallet ? 'IAL2' : higher ? ceiling : 'IAL1';
      const check = (state, level, stop, legacy = false) => {
        const label = JSON.stringify(state);
        const {fraud, validation, attributes, method:proof, coverage, enrolment, notice} = state;
        const canonical = {
          evidence:(validation === 'physical' ? physical : withChip)[mask], mode, fraud, notice, enrolment,
          validation:aliases[validation]?.[0] ?? validation,
          attributes:aliases[attributes]?.[0] ?? attributes,
          method:aliases[proof]?.[0] ?? proof, coverage
        };
        assert.deepEqual({...inputsFor(state)}, canonical, label);
        const result = plan(state, evaluate);
        assert.deepEqual(result.selected, canonical, label);
        assert.equal(result.level, level, label);
        assert.equal(result.stages.length, 8, label);
        let stopped = false;
        for (const stage of result.stages) {
          if (stopped) {
            assert.equal(stage.status, 'skip', label);
            assert.equal(stage.level, '', label);
          } else if (stage.id === stop) {
            assert.equal(stage.status, level === 'Pending review' ? 'pending' : 'stop', label);
            assert.equal(stage.level, level, label);
            assert.equal(result.decisive, stage, label);
            const alias = state[stop];
            if (aliases[alias]) {
              assert.match(stage.detail, aliases[alias][1], label);
              triggered.add(alias + '/' + mode);
            }
            stopped = true;
          } else {
            assert.ok(['pass', 'limit'].includes(stage.status), label);
          }
        }
        assert.equal(stopped, Boolean(stop), label);
        assert.equal(result.decisive.level, level, label);
        if (legacy) counts[stop ? 'legacyStop' : 'legacyPass']++;
        if (fraud === 'review') counts.pending++;
        if (fraud === 'missing') counts.missing++;
        counts.total++;
      };

      assert.deepEqual({...base, docs:[...base.docs]}, {
        docs, place, help, method, fraud:'clear', notice:'postal', validation:'full',
        attributes:'verified', coverage:'all', enrolment:mode === 'onsite' ? 'bound' : 'standard'
      });
      if (!mask) {
        check(base, 'No IAL', 'evidence');
        check({...base, fraud:'review'}, 'Pending review', 'fraud');
        check({...base, fraud:'missing'}, 'No IAL', 'fraud');
        continue;
      }

      // Cross every displayed failure alias with the other failure gates.
      // The first stop wins and later controls may never change its reason.
      const validations = ['full', 'physical', 'none'];
      if (passport) validations.push('chip', 'signature');
      if (remote) validations.push('blurry');
      for (const validation of validations)
      for (const attributes of ['verified', 'records'])
      for (const proof of remote ? [method, 'face', 'camera'] : [method, 'face'])
      for (const fraud of ['clear', 'review', 'missing']) {
        const state = {...base, validation, attributes, method:proof, fraud};
        const invalid = validation === 'physical' ? wallet : validation !== 'full';
        const stop = fraud !== 'clear' ? 'fraud' : invalid ? 'validation' :
          attributes === 'records' ? 'attributes' : proof !== method ? 'method' : null;
        const level = fraud === 'review' ? 'Pending review' : stop ? 'No IAL' :
          validation === 'physical' && passport && docs.length === 1 ? 'IAL1' : normal;
        // Previously a blurry image meant the live capture for a standalone
        // passport and the physical document capture for every other ID set.
        const changes = [validation, attributes, proof].filter(k => !['full', 'verified', method].includes(k));
        const original = ['chip', 'signature', 'records', 'face', passport && docs.length === 1 ? 'camera' : 'blurry'];
        if (passport) original.push('physical');
        const legacy = !wallet && fraud === 'clear' && (changes.length === 0 ||
          (changes.length === 1 && original.includes(changes[0])));
        check(state, level, stop, legacy);
      }
      if (passport) assert.equal(exampleState(preset, 'physical').validation, 'physical');
      if (!passport && docs.length === 2 && remote) {
        const one = exampleState(preset, 'one');
        assert.equal(one.coverage, 'one');
        check(one, 'IAL1', null, true);
      }
      if (higher && mode === 'onsite') check({...base, enrolment:'standard'}, 'IAL2', null, true);
    }
  }
  for (const alias of Object.keys(aliases)) {
    for (const [place, , mode] of sessions) {
      if (place === 'site' && ['blurry', 'camera'].includes(alias)) continue;
      assert.ok(triggered.has(alias + '/' + mode), 'Unreached error ' + alias + '/' + mode);
    }
  }
  assert.deepEqual(counts, {total:4446, legacyPass:110, legacyStop:214, pending:1476, missing:1476});
  console.log('Passed funnel document and session cases including all 324 original outcomes.', counts);
}

// The visual editor also offers simulated outcomes with more specific
// messages. Cross every visible option, omitting inactive controls here.
// The separate 103,680-case suite covers all raw, including hidden, settings.
module.exports = function checkFunnelGrid(source, evaluate) {
  const {checkStages} = require('./ial-combinations.cjs');
  const env = {};
  env.window = env;
  vm.runInNewContext(source, env, {filename:'proofing.js'});
  let count = 0;
  const totals = {};
  for (let mask = 0; mask < withChip.length; mask++) {
    const docs = mask === 16 ? ['wallet'] : documents.filter((_,i) => mask & (1<<i));
    for (const [place,help,mode] of sessions) {
      const remote = place === 'remote';
      const validations = ['full','physical','none'];
      if (docs.includes('passport')) validations.push('chip','signature');
      if (remote) validations.push('blurry');
      const methods = ['auto','agent','wallet','phone','none','face'];
      if (remote) methods.push('camera');
      for (const validation of docs.length ? validations : ['full']) {
        const evidence = (validation === 'physical' ? physical : withChip)[mask];
        for (const method of docs.length ? methods : ['auto']) {
          const both = ['two','pair','passport-plus'].includes(evidence) && !['none','face','camera'].includes(method);
          for (const coverage of both ? ['one','all'] : ['all'])
          for (const attributes of docs.length ? ['verified','unchecked','missing','records'] : ['verified'])
          for (const enrolment of docs.length && mode==='onsite' ? ['standard','bound','later'] : ['standard'])
          for (const notice of docs.length ? ['postal','phone','email','none'] : ['postal'])
          for (const fraud of ['clear','review','missing']) {
            const s = {docs,place,help,coverage,attributes,enrolment,notice,fraud,validation,method};
            const input = {evidence,mode,coverage,enrolment,notice,fraud,
              validation:aliases[validation]?.[0] ?? validation,
              method:aliases[method]?.[0] ?? method,
              attributes:aliases[attributes]?.[0] ?? attributes};
            try {
              const result = env.Proofing.plan(s, evaluate);
              for (const key in input) assert.equal(result.selected[key],input[key]);
              checkStages(input,result);
              for (const step of result.stages) {
                const alias = aliases[s[step.id]];
                if (alias && step.status === 'stop') assert.match(step.detail,alias[1]);
              }
              totals[result.level] = (totals[result.level] || 0) + 1;
              count++;
            } catch (err) {throw Error('Funnel case '+JSON.stringify(s),{cause:err});}
          }
        }
      }
    }
  }
  assert.equal(count, 185868);
  console.log('Passed ' + count + ' funnel cases including document combinations and simulated outcomes.', totals);
  return count;
};

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
