'use strict';

const assert=require('node:assert/strict');
const vm=require('node:vm');
const fixture=require('./ui-fixture.cjs');

// Run the app's own handlers once with WebAssembly and again with the
// standalone assessment tables, including direct links and the narrow layout.
module.exports=async function checkSignIn(api,mobile,html,client,shell) {
  const lab=fixture(html), id=lab.byId;
  const env={
    Option:class {constructor(text,value){this.text=text;this.value=value}},
    document:{createElementNS:(_,tag)=>lab.el(tag)},
    location:{hash:mobile?'':'#cheat-sheet'},
    history:{replaceState:(_,__,hash)=>{env.location.hash=hash}},
    addEventListener:(kind,fn)=>{assert.equal(kind,'hashchange');env.route=fn},
    matchMedia:()=>({matches:mobile}),
    Lab:{...lab,loadModel:async()=>{}},
    offlineLab:mobile?{}:undefined,
    assessAAL:api
  };
  env.window=env;
  const ctx=vm.createContext(env);
  vm.runInContext(shell,ctx,{filename:'assessment.js'});
  vm.runInContext(client,ctx,{filename:'app.js'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(id('problem').hidden,true,'Controller failed to start');
  assert.equal(id('lab').hidden,false);
  assert.equal(id('loading').hidden,true);
  assert.equal(id('cheat-sheet').hidden,mobile);
  const visit=section=>{
    if (mobile) env.document.openAssessmentView(section);
    else {env.location.hash='#'+section;env.route()}
    const target=section==='aal-matrix'?section:['cheat-sheet','guide'].includes(section)?'cheat-sheet':'configure';
    for (const key of ['aal-matrix','cheat-sheet','configure']) assert.equal(id(key).hidden,key!==target);
  };
  const choose=(key,value)=>{id(key).value=value;id(key).fire('change')};
  const preset=value=>choose('scenario-choice',value);
  const filter=value=>choose('filter',value);
  const toggle=key=>{const box=id(key);box.checked=!box.checked;box.fire('change')};
  const level=value=>assert.equal(id('proof-level').textContent,value);
  const methods=JSON.parse(api('[]')).methods;
  const expected=()=>{
    const keys=methods.filter(m=>id(m.id).checked).map(m=>m.id);
    const answer=JSON.parse(api(JSON.stringify(keys)));
    level(answer.level?'AAL'+answer.level:keys.length?'No AAL':'Choose checks');
    assert.equal(id('factor-title').textContent,'Factors proved · '+answer.factors.length);
    assert.equal(id('factors').children.filter(el=>el.className==='met').length,answer.factors.length);
    assert.equal(id('proof-reason').textContent,answer.explanation);
    assert.equal(id('count').textContent,keys.length+' selected');
    assert.equal(id('decisions').children.length,keys.length);
    for (const flag of ['replay','phishing']) assert.equal(id(flag).className,keys.length?(answer[flag+'Resistant']?'yes':'no'):'');
    return keys;
  };
  assert.equal(methods.length,19);
  assert.equal(id('groups').children.length,3);
  assert.equal(id('sheet-rows').children.length,19);
  assert.equal(id('level-rows').children.length,7);
  assert.ok(id('level-rows').children.some(row=>row.children[0].children.includes('FIPS 140 validation')));
  assert.deepEqual(expected(),['password','otp']);
  visit('methods');
  for (const [key,answer] of Object.entries({own:'Choose checks',basic:'AAL1',same:'AAL1',app:'AAL2',passkey:'AAL2',hardware:'AAL3',pair:'AAL3'})) {
    preset(key);
    level(answer);
    expected();
  }
  preset('hardware');
  toggle('touch');level('AAL2');
  assert.equal(id('gap-list').children[0].dataset.key,'touch');
  toggle('touch');level('AAL3');
  preset('basic');
  toggle('email');level('AAL1');
  assert.equal(id('proof-label').textContent,'Eligible checks only');
  assert.equal(id('warnings').hidden,false);
  toggle('email');
  assert.equal(id('proof-label').textContent,'Possible level');
  id('gap-list').children[0].fire();
  assert.equal(id('otp').focused,true);
  toggle('otp');
  level('AAL2');
  visit('aal-matrix');visit('guide');
  assert.equal(id('guide').hidden,false);
  visit('configure');
  assert.deepEqual(expected(),['password','otp']);
  id('restart-lesson').fire();
  level('AAL1');
  id('clear').fire();
  level('Choose checks');
  filter('selected');
  assert.equal(id('no-methods').hidden,false);
  id('show-all').fire();
  toggle('otp');toggle('token');
  level('AAL1');
  filter('keys');
  assert.equal(id('groups').children[0].hidden,true);
  toggle('key-pin');level('AAL3');
  toggle('passkey-pin');level('AAL2');
  assert.equal(id('gap-list').children[0].dataset.key,'passkey-pin');
  filter('selected');
  assert.equal(id('groups').children[2].hidden,true);
  filter('all');
  for (const section of id('groups').children) {
    assert.equal(section.hidden,false,'Group still filtered after showing all methods');
    for(const label of section.querySelectorAll('label')) assert.equal(label.hidden,false);
  }
  preset('own');
  id('next-codes').fire();id('next-keys').fire();
  assert.equal(id('group-other').hidden,false);
  toggle('email');
  level('No AAL');
  assert.equal(id('warnings').hidden,false);
  id('next-other').fire();
  assert.equal(id('score-toggle').getAttribute('aria-expanded'),'true');
  id('score-toggle').fire();
  assert.equal(id('score-toggle').getAttribute('aria-expanded'),'false');
  for (const row of id('sheet-rows').children) {
    visit('cheat-sheet');
    assert.equal(id('by-method').hidden,false);
    row.querySelectorAll('button')[0].fire();
    assert.equal(id('configure').hidden,false);
    assert.equal(expected().length,1);
  }
  const links=id('level-rows').querySelectorAll('button');
  assert.equal(links.length,3);
  for (const [index,link] of links.entries()) {
    visit('cheat-sheet');
    id('show-levels').fire();
    assert.equal(id('by-level').hidden,false);
    link.fire();
    level('AAL'+(index+1));
    expected();
  }
  const rows=id('matrix-rows').children;
  visit('aal-matrix');
  assert.equal(rows.length,19);
  assert.equal(rows.filter(r=>!r.hidden).length,6);
  id('matrix-toggle').fire();
  let count=0;
  for (const row of rows) {
    assert.ok(!row.hidden);
    for (const cell of row.querySelectorAll('button')) {
      visit('aal-matrix');
      cell.fire();
      assert.equal(id('configure').hidden,false);
      level(cell.textContent);
      assert.equal(cell.getAttribute('aria-pressed'),'true');
      assert.ok([1,2].includes(expected().length));
      count++;
    }
  }
  assert.equal(count,55);
  console.log('Passed AAL controls, filters, references, 19 single methods and 55 matrix actions ('+(mobile?'offline':'WebAssembly')+').');
};
