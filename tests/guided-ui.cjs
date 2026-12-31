'use strict';

// Exercise the actual click/change handlers against the Go model. Only the
// DOM methods used by the interactive funnel are simulated. No browser required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(process.argv[2] || 'web');
const file = name => path.join(root, name);

const fixture=require('./ui-fixture.cjs');

async function main() {
  globalThis.crypto ??= require('node:crypto').webcrypto;
  require(file('wasm_exec.js'));
  const go = new Go();
  const {instance} = await WebAssembly.instantiate(fs.readFileSync(file('lab.wasm')), go.importObject);
  go.run(instance).catch(error => { console.error(error); process.exitCode = 1; });
  const evaluate = input => JSON.parse(globalThis.assessIAL(JSON.stringify(input)));
  await runGuided(evaluate, false, fs.readFileSync(file('ial/index.html'), 'utf8'), fs.readFileSync(file('proofing.js'), 'utf8'), fs.readFileSync(file('configurator.js'),'utf8'));
}

async function runGuided(evaluate, mobile, html, source, controller, shell=fs.readFileSync(file('assessment.js'),'utf8')) {
  const env = {
    Option:class { constructor(text, value) { this.text = text; this.value = value; } },
    matchMedia:() => ({matches:mobile})
  };
  env.window = env;
  vm.runInNewContext(shell,env,{filename:'assessment.js'});
  vm.runInNewContext(source, env, {filename:'proofing.js'});
  const lab = fixture(html);
  const id = lab.byId;
  const trace = ['fraud','evidence','mode','validation','attributes','method','enrolment','notice'];
  let controls;
  // Enter via the shared controller so an obsolete element ID can't leave
  // the preview behind its loading message while the isolated planner passes.
  env.document={body:{dataset:{page:'ial'}}};
  env.Lab={...lab,loadModel:async()=>{}};
  env.offlineLab=mobile ? {} : undefined;
  env.location={hash:''};
  env.history={replaceState(_,__,hash) {env.location.hash=hash}};
  env.addEventListener=(kind,fn)=>{assert.equal(kind,'hashchange');env.onRoute=fn};
  env.assessIAL=serialized=>{
    const values=JSON.parse(serialized);
    controls=values;
    return JSON.stringify(evaluate(values));
  };
  vm.runInNewContext(controller,env,{filename:'configurator.js'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(id('lab').hidden,false,'The controller must reveal the funnel');
  assert.equal(id('loading').hidden,true);
  assert.equal(id('problem').hidden,true);
  assert.equal(id('rows').children.length,10);
  for (const row of id('rows').children) {
    const [header,one,two,three]=row.children;
    const descriptors=header.querySelectorAll('small');
    assert.equal(descriptors.length,1);
    assert.ok(descriptors[0].textContent.length>35, header.textContent);
    if (header.children[0].textContent==='Proofing notice') {
      assert.match(one.children[1].textContent,/Email alone/);
      for (const cell of [two,three]) assert.match(cell.children[1].textContent,/postal address is recommended.*phone number/);
    }
  }
  assert.ok(id('notes').children.length > 0);
  assert.doesNotMatch(html,/all-controls|learn-mode|expert-mode/);
  const level = expected => assert.equal(id('proof-level').textContent, expected);
  const pressed = key => assert.equal(id('pick-' + key).getAttribute('aria-pressed'),'true',key);
  const select = (key,value) => {
    const node=id('option-'+key);
    assert.ok(node.children.some(option=>option.value===value),'Missing option '+key+' '+value);
    node.value=value;
    node.fire('change');
  };
  const preset = name=>{
    id('scenario-choice').value=name;
    id('scenario-choice').fire('change');
  };
  const visit = pane=>{
    if (mobile) env.document.openAssessmentView(pane);
    else {env.location.hash='#'+pane;env.onRoute()}
    for (const key of ['configure','ial-matrix','cheat-sheet']) assert.equal(id(key).hidden,key!==pane);
  };
  function open(key) {
    const group=['evidence','mode'].includes(key)?'evidence':['validation','attributes','method'].includes(key)?'checks':'safeguards';
    if (id('group-'+group).hidden) id('edit-'+group).fire();
    for (const name of ['evidence','checks','safeguards']) {
      assert.equal(id('group-'+name).hidden, name!==group);
      assert.equal(id('edit-'+name).getAttribute('aria-expanded'), String(name===group));
    }
  }
  function checkControls(expected) {
    level(expected);
    const assessment=evaluate(controls);
    assert.equal(assessment.level,expected);
    for (const step of assessment.stages) {
      assert.equal(id('panel-'+step.id).dataset.status,step.status);
    }
    assert.equal(id('decisions').children.length,8);
    if (expected==='IAL3') {
      assert.equal(controls.mode,'onsite');
      assert.equal(controls.enrolment,'bound');
    }
  }
  checkControls('IAL2');
  assert.equal(id('group-evidence').hidden,false);
  id('edit-evidence').fire();
  assert.equal(id('group-evidence').hidden,true);
  for (const key of trace) open(key);
  preset('IAL2');
  id('pick-docs-card').fire();
  assert.equal(controls.evidence,'passport-plus');
  open('method');
  select('coverage','one');
  checkControls('IAL1');
  select('coverage','all');
  checkControls('IAL2');
  preset('IAL1');
  open('notice');
  select('notice','email');
  checkControls('IAL1');
  const blockers=()=>id('gap-list').children.map(button=>button.dataset.key);
  assert.deepEqual(blockers(),['evidence','notice']);
  id('gap-list').children[0].fire();
  assert.equal(id('group-evidence').hidden,false);
  id('pick-docs-licence').fire();
  checkControls('IAL1');
  assert.deepEqual(blockers(),['notice']);
  visit('ial-matrix');
  visit('cheat-sheet');
  id('show-documents').fire();
  assert.equal(id('id-examples').hidden,false);
  id('show-guide').fire();
  assert.equal(id('guide').hidden,false);
  id('show-requirements').fire();
  assert.equal(id('requirements').hidden,false);
  id('map-proofing-notice').fire();
  assert.equal(id('configure').hidden,false);
  assert.equal(id('group-safeguards').hidden,false);
  select('notice','postal');
  checkControls('IAL2');
  id('score-toggle').fire();
  assert.equal(id('score-toggle').getAttribute('aria-expanded'),'true');
  id('score-toggle').fire();
  for (const [place,help,expected] of [['remote','auto','IAL2'],['site','live','IAL3']]) {
    preset('own');
    level('Incomplete');
    id('pick-docs-passport').fire();
    id('pick-place-'+place).fire();
    id('pick-help-'+help).fire();
    id('next-evidence').fire();
    for (const [key,value] of [['validation','full'],['attributes','verified'],['method','auto']]) {
      assert.equal(id('option-'+key).value,'');
      select(key,value);
      level('Incomplete');
    }
    id('next-checks').fire();
    select('fraud','clear');
    if (expected==='IAL3') select('enrolment','bound');
    level('Incomplete');
    select('notice','phone');
    checkControls(expected);
    id('next-safeguards').fire();
    assert.ok(id('all-decisions').open);
    id('restart-lesson').fire();
    level('Incomplete');
  }
  preset('own');
  select('fraud','review');
  checkControls('Pending review');
  select('fraud','clear');
  level('Incomplete');
  preset('own');
  id('pick-docs-none').fire();
  level('No IAL');
  id('pick-docs-passport').fire();
  level('Incomplete');
  // Every subset of these ten answers across a two-ID on-site process.
  // Dependent selectors only appear if their prerequisites were chosen.
  if (mobile) {
    for (let mask=0;mask<1024;mask++) {
      preset('own');
      if (mask&1) {id('pick-docs-card').fire();id('pick-docs-licence').fire()}
      if (mask&2) id('pick-place-site').fire();
      if (mask&4) id('pick-help-live').fire();
      if (mask&1) {
        if (mask&8) select('validation','full');
        if (mask&16) select('attributes','verified');
        if (mask&32) select('method','auto');
        if (mask&64) select('coverage','all');
        if ((mask&7)===7 && mask&128) select('enrolment','bound');
        if (mask&256) select('notice','phone');
      }
      if (mask&512) select('fraud','clear');
      level(mask===1023?'IAL3':'Incomplete');
    }
    console.log('Passed 1,024 partial-answer subsets for a two-ID, on-site assessment.');
  }
  console.log('Passed guided and blank assessments, equal limits, reference views and direct edits.');
  const sample=id('notice-sample');
  assert.match(sample.children[1].textContent,/verified your identity.*dispute.*encrypt.*private/);
  for (const route of ['IAL1','IAL2','IAL3']) {
    preset(route);
    open('notice');
    for (const [channel,label] of [['postal','letter'],['phone','text message'],['email','email']]) {
      select('notice',channel);
      checkControls(channel==='email'?'IAL1':route);
      assert.equal(sample.hidden,false);
      assert.equal(sample.children[0].textContent,'Sample '+label+' to Alice');
      assert.match(id('context-notice').textContent,/separate check/);
      if (channel==='phone') assert.match(id('context-notice').textContent,/call is not required/);
    }
    select('notice','none');
    checkControls('No IAL');
    assert.equal(sample.hidden,true);
  }
  preset('IAL1');
  checkControls('IAL1');
  preset('IAL2');
  pressed('docs-passport');
  pressed('place-remote');
  pressed('help-live');
  checkControls('IAL2');
  assert.equal(controls.mode,'video');
  assert.match(id('context-validation').textContent,/NFC/);
  assert.equal(id(mobile?'panel-evidence':'edit-evidence').scrolled,true);
  open('validation');
  select('validation','signature');
  checkControls('No IAL');
  assert.match(id('proof-reason').textContent,/signature/);
  // A new document or location must not turn a failed capture into a pass.
  id('pick-docs-licence').fire();
  id('pick-docs-passport').fire();
  level('Incomplete');
  assert.equal(id('option-validation').value,'');
  select('validation','full');
  checkControls('IAL1');
  select('method','camera');
  id('pick-place-site').fire();
  level('Incomplete');
  assert.equal(id('option-method').value,'');
  preset('IAL3');
  pressed('docs-passport');
  pressed('place-site');
  pressed('help-live');
  checkControls('IAL3');
  assert.match(id('context-mode').textContent,/kiosk/);
  open('enrolment');
  select('enrolment','standard');
  checkControls('IAL2');
  select('enrolment','later');
  checkControls('IAL2');
  select('enrolment','bound');
  checkControls('IAL3');
  open('notice');
  select('notice','email');
  checkControls('IAL1');
  select('notice','none');
  checkControls('No IAL');
  open('fraud');
  select('fraud','review');
  checkControls('Pending review');
  for (const key of trace.slice(1)) assert.equal(id('panel-'+key).dataset.status,'skip');
  select('fraud','missing');
  checkControls('No IAL');
  select('fraud','clear');
  // The previous omission must persist when the alert clears.
  checkControls('No IAL');
  id('gap-list').children[0].fire();
  assert.equal(id('group-safeguards').hidden,false);
  select('notice','postal');
  checkControls('IAL3');
  preset('review');
  assert.equal(sample.hidden,true);
  checkControls('Pending review');
  select('fraud','clear');
  checkControls('IAL2');
  preset('wallet');
  pressed('docs-wallet');
  assert.equal(id('group-evidence').hidden,false);
  assert.match(id('context-evidence').textContent,/licensing authority.*PIN or fingerprint.*key.*screenshot/);
  checkControls('IAL2');
  select('notice','email');
  checkControls('No IAL');
  assert.match(id('proof-reason').textContent,/separate IAL1 ownership check/);
  assert.equal(sample.hidden,true);
  select('method','phone');
  checkControls('IAL1');
  select('notice','phone');
  select('method','wallet');
  checkControls('IAL2');
  select('validation','physical');
  checkControls('No IAL');
  preset('IAL1');
  open('mode');
  id('pick-place-site').fire();
  id('pick-help-live').fire();
  checkControls('IAL1');
  open('evidence');
  id('pick-docs-licence').fire();
  checkControls('IAL2');
  open('enrolment');
  select('enrolment','bound');
  checkControls('IAL3');
  open('method');
  select('coverage','one');
  checkControls('IAL3');
  id('pick-place-remote').fire();
  checkControls('IAL1');
  select('coverage','all');
  checkControls('IAL2');
  preset('IAL2');
  for (const [field,value] of [['attributes','records'],['method','face'],['method','camera'],['validation','blurry'],['validation','chip']]) {
    id('restart-lesson').fire();
    open(field);
    select(field,value);
    checkControls('No IAL');
    assert.equal(id('panel-'+field).dataset.status,'stop');
  }
  preset('IAL1');
  id('pick-docs-card').fire();
  checkControls('No IAL');
  assert.equal(controls.evidence,'none');
  preset('IAL2');
  id('restart-lesson').fire();
  checkControls('IAL2');

  const matrix = id('matrix-rows').children;
  const visible = () => matrix.filter(row => !row.hidden).length;
  const rowLabels = new Set();
  const totals = {IAL1:0, IAL2:0, IAL3:0};
  assert.equal(visible(),4);
  id('matrix-toggle').fire();
  assert.equal(visible(),15);
  for (const row of matrix) {
    const name = row.children[0].textContent;
    rowLabels.add(name);
    const buttons = row.querySelectorAll('button');
    assert.equal(buttons.length,4);
    for (const [index,button] of buttons.entries()) {
      // Every extra ID here adds a new type of evidence. A passport
      // has already passed chip validation in these baseline examples.
      const higher = name.includes(' + ') || name === 'Biometric passport';
      const expected = !higher ? 'IAL1' : index === 3 ? 'IAL3' : 'IAL2';
      assert.equal(button.textContent,expected);
      visit('ial-matrix');
      button.fire();
      assert.equal(id('configure').hidden,false);
      assert.equal(button.getAttribute('aria-pressed'),'true');
      assert.equal(id('option-fraud').value,'clear');
      assert.equal(id('option-notice').value, 'postal');
      for (const [key,label] of Object.entries({passport:'Biometric passport',licence:'Driving licence',student:'School ID',card:'Government ID'})) {
        assert.equal(id('pick-docs-'+key).getAttribute('aria-pressed'), String(name.includes(label)));
      }
      checkControls(expected);
      assert.equal(controls.mode,['remote','video','kiosk','onsite'][index]);
      totals[expected]++;
    }
  }
  assert.equal(rowLabels.size,15);
  assert.deepEqual(totals,{IAL1:12, IAL2:36, IAL3:12});
  id('matrix-toggle').fire();
  assert.equal(visible(),4);
  console.log('Passed all 60 matrix actions.',totals);
  const routes = [];
  let walletTested=false;
  for (const row of id('example-rows').children) {
    const buttons = row.querySelectorAll('button');
    if (!buttons.length) continue;
    const labels = buttons.map(button => button.textContent.trim());
    if (labels[0]==='Try ID wallet') {
      buttons[0].fire();
      checkControls('IAL2');
      assert.equal(controls.evidence,'wallet');
      assert.equal(id('group-evidence').hidden,false);
      walletTested=true;
      continue;
    }
    assert.deepEqual(labels, buttons.length === 1 ? ['Try IAL1'] : ['Try IAL2', 'Try IAL3']);
    for (const button of buttons) {
      button.fire();
      checkControls(button.textContent.trim().slice(4));
      if (controls.mode === 'onsite' && controls.enrolment === 'bound') routes.push(controls.evidence);
    }
  }
  assert.ok(walletTested,'Mobile licence example must be interactive');
  assert.deepEqual(routes.sort(), ['pair','passport','two']);
  console.log('Passed funnel controls, holds, recovery, manual IAL3, simulated failures and cheat-sheet actions.');
}

module.exports = runGuided;
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
