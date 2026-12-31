'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const fixture = require('./ui-fixture.cjs');

// Drive the same handlers that run on the site and in the single-file review.
// A complete decision comes from the Go model. An unanswered form must never
// inherit a passing result from the model's default example.
module.exports = async function checkFederation(api, offline, html, client, controller, shell) {
  const lab = fixture(html);
  const id = lab.byId;
  const document = {body:{dataset:{page:'fal'}}};
  const env = {
    document,
    Option:class { constructor(text,value) { this.text=text; this.value=value; } },
    location:{hash:offline ? '' : '#fal-matrix'},
    history:{replaceState:(_,__,hash)=>{env.location.hash=hash;}},
    addEventListener:(kind,fn)=>{assert.equal(kind,'hashchange'); env.route=fn;},
    matchMedia:()=>({matches:offline}),
    Lab:{...lab, loadModel:async()=>{}},
    offlineLab:offline ? {} : undefined,
    assessFAL:api
  };
  env.window = env;
  const context = vm.createContext(env);
  for (const [source,filename] of [[shell,'assessment.js'],[client,'federation.js'],[controller,'configurator.js']]) {
    vm.runInContext(source,context,{filename});
  }
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(id('problem').hidden,true,'FAL controller failed to start');
  assert.equal(id('lab').hidden,false);
  assert.equal(id('loading').hidden,true);
  assert.equal(id('fal-matrix').hidden,offline,'Direct link to matrix');

  const evaluate = values=>JSON.parse(api(JSON.stringify(values)));
  const baseline = {trust:'manual',request:'portal',audience:'single',identifier:'opaque',assertion:'valid',proof:'verified'};
  const profiles = {bearer1:'FAL1',bearer2:'FAL2',bound:'FAL3',holder:'FAL3'};
  const visit = section=>{
    if (offline) document.openAssessmentView(section);
    else { env.location.hash='#'+section; env.route(); }
    const target = ['guide','examples','requirements'].includes(section) ? 'cheat-sheet' : section;
    for (const [pane,tab] of [['configure','map-link'],['fal-matrix','matrix-link'],['cheat-sheet','sheet-link']]) {
      assert.equal(id(pane).hidden,pane!==target);
      assert.equal(id(tab).getAttribute('aria-current'),pane===target?'page':'false');
    }
  };
  const change = (key,value)=>{
    id(key).value = value;
    id(key).fire('change');
  };
  const preset = name=>change('scenario-choice',name);
  const level = value=>assert.equal(id('proof-level').textContent,value);
  const select = (key,value)=>{
    assert.equal(id('field-'+key).hidden,false,'Hidden field '+key);
    const input = id('option-'+key);
    assert.ok(input.children.some(opt=>opt.value===value),'Missing choice '+key+'='+value);
    change('option-'+key,value);
  };
  function check(values) {
    const result = evaluate(values);
    level(result.level);
    assert.equal(id('decisions').children.length,result.fields.filter(field=>!field.hidden).length);
    for (const field of result.fields) {
      const key = field.id;
      assert.equal(id('field-'+key).hidden,field.hidden,'Visibility of '+key);
      if (!field.hidden) assert.equal(id('option-'+key).value,result.selected[key],'Selection of '+key);
    }
    if (result.level==='Rejected') {
      assert.equal(id('gap-list').querySelectorAll('button').length,result.gaps.length);
    }
    return result.level;
  }

  visit('configure');
  assert.equal(id('scenario-choice').value,'portal');
  check({...baseline,profile:'bearer2'});
  const examples = {provider:'FAL1',portal:'FAL2',bound:'FAL3',holder:'FAL3',replayed:'Rejected',direct:'N/A',unmarked:'Rejected'};
  // The lightweight DOM accepts arbitrary select values. Check the actual
  // scenario menu too, including the placeholder for edited examples.
  const menu = html.match(/<select id="scenario-choice">([\s\S]*?)<\/select>/)[1];
  const offered = [...menu.matchAll(/<option value="(\w+)"/g)].map(option=>option[1]);
  assert.deepEqual(offered.sort(),[...Object.keys(examples),'own','custom'].sort());
  assert.match(menu,/<option value="custom" disabled>/);
  for (const [name,answer] of Object.entries({...examples,own:'Incomplete'})) {
    preset(name);
    level(answer);
  }
  preset('portal');
  for (const route of ['bound','holder','bound']) {
    select('profile',route);
    level('Incomplete');
    assert.equal(id('option-proof').value,'','Fresh proof is required for a different key');
    select('proof','verified');
    level('FAL3');
  }
  select('profile','direct');
  select('profile','bearer2');
  level('Incomplete');
  assert.equal(id('option-assertion').value,'');
  preset('provider');
  select('audience','multiple');
  select('identifier','personal');
  level('FAL1');
  assert.equal(id('advisory').hidden,false,'Discouraged choices should be explained at FAL1');
  select('profile','bearer2');
  level('Rejected');
  assert.equal(id('advisory').hidden,true);
  preset('bound');
  for (let i=0; i<3; i++) {
    const group = id('group-'+i);
    const wasOpen = group.getAttribute('aria-expanded');
    group.fire();
    assert.equal(group.getAttribute('aria-expanded'),wasOpen==='true'?'false':'true');
    assert.equal(id(group.getAttribute('aria-controls')).hidden,wasOpen==='true');
  }
  select('proof','failed');
  level('Rejected');
  assert.equal(id('scenario-choice').value,'custom');
  select('assertion','expired');
  select('audience','other');
  const rejected = {...baseline,profile:'bound',proof:'failed',assertion:'expired',audience:'other'};
  check(rejected);
  visit('fal-matrix');
  visit('guide');
  assert.equal(id('guide').hidden,false);
  visit('configure');
  check(rejected);
  id('gap-list').querySelectorAll('button')[0].fire();
  assert.equal(id('option-audience').focused,true);
  assert.equal(id('group-1').getAttribute('aria-expanded'),'true');
  check(rejected);
  select('audience','single');
  select('assertion','valid');
  level('Rejected');
  select('proof','verified');
  level('FAL3');
  select('profile','unmarked');
  check({...baseline,profile:'unmarked'});
  select('profile','direct');
  check({profile:'direct'});
  id('restart-lesson').fire();
  check({...baseline,profile:'bound'});

  // Test every subset of valid answers for each route, including a blank
  // request, the last missing key check and both successful forms of FAL3.
  let subsets = 0;
  for (const [profile,answer] of Object.entries(profiles)) {
    const keys = Object.keys(baseline).filter(key=>key!=='proof' || answer==='FAL3');
    const count = 2**keys.length;
    for (let mask=0; mask<count; mask++) {
      preset('own');
      level('Incomplete');
      assert.equal(id('option-profile').value,'');
      select('profile',profile);
      for (const [index,key] of keys.entries()) {
        assert.equal(id('option-'+key).value,'','Unexpected default for '+key);
        if (mask & (1<<index)) select(key,baseline[key]);
      }
      level(mask===count-1 ? answer : 'Incomplete');
      subsets++;
    }
  }
  assert.equal(subsets,192);
  id('restart-lesson').fire();
  level('Incomplete');
  select('profile','direct');
  check({profile:'direct'});
  preset('bound');
  id('score-toggle').fire();
  assert.equal(id('score-toggle').getAttribute('aria-expanded'),'true');
  if (offline) {
    id('proof-verdict').listeners.get('keydown')({key:'Escape'});
    assert.ok(id('score-toggle').focused);
  } else id('score-toggle').fire();
  assert.equal(id('score-toggle').getAttribute('aria-expanded'),'false');

  visit('cheat-sheet');
  for (const [tab,pane] of [['examples','examples'],['guide','guide'],['levels','requirements']]) {
    id('show-'+tab).fire();
    assert.equal(id('show-'+tab).getAttribute('aria-pressed'),'true');
    for (const key of ['requirements','examples','guide']) assert.equal(id(key).hidden,key!==pane);
  }
  assert.ok(id('notes').children.length>0);
  const requirements = evaluate({}).rows;
  for (const [index,row] of id('rows').children.entries()) {
    const [heading,...cells] = row.children;
    const description = heading.querySelectorAll('small')[0];
    assert.ok(description.textContent.trim().length,'Missing explanation for requirement '+index);
    const source = requirements[index];
    assert.deepEqual(cells.map(cell=>cell.children[1].textContent),[source.one,source.two,source.three]);
  }
  const links = id('rows').querySelectorAll('button');
  assert.equal(links.length,10);
  for (const link of links) {
    visit('cheat-sheet');
    link.fire();
    assert.equal(id('configure').hidden,false);
    check({...baseline,profile:'bound'});
  }
  for (const [name,answer] of Object.entries(examples)) {
    visit('examples');
    id('try-'+name).fire();
    assert.equal(id('configure').hidden,false,name);
    assert.equal(id('scenario-choice').value,name);
    level(answer);
  }

  visit('fal-matrix');
  const rows = id('matrix-rows').children;
  assert.equal(rows.length,17);
  const initial = rows.filter(row=>!row.hidden).length;
  assert.ok(initial>0 && initial<rows.length);
  id('matrix-toggle').fire();
  assert.equal(id('matrix-toggle').getAttribute('aria-expanded'),'true');
  const expected = new Set();
  for (const profile of Object.keys(profiles)) {
    expected.add(profile+' baseline');
    for (const field of evaluate({profile}).fields) {
      if (field.hidden || field.id==='profile') continue;
      for (const option of field.options) {
        if (option.id!==baseline[field.id]) expected.add(profile+' '+field.id+':'+option.id);
      }
    }
  }
  const seen = new Set();
  for (const row of rows) {
    assert.ok(!row.hidden);
    for (const cell of row.querySelectorAll('button')) {
      const {profile,change} = cell.dataset;
      assert.ok(Object.hasOwn(profiles,profile));
      const scenario = {...baseline,profile};
      if (change!=='baseline') {
        const [key,value] = change.split(':');
        assert.ok(Object.hasOwn(baseline,key));
        scenario[key] = value;
      }
      const label = profile+' '+change;
      assert.ok(!seen.has(label),'Duplicate matrix action '+label);
      seen.add(label);
      visit('fal-matrix');
      cell.fire();
      assert.equal(id('configure').hidden,false,label);
      assert.equal(cell.getAttribute('aria-pressed'),'true',label);
      assert.equal(rows.flatMap(r=>r.querySelectorAll('button')).filter(btn=>btn.getAttribute('aria-pressed')==='true').length,1);
      const actual = check(scenario);
      assert.equal(cell.textContent,actual==='Rejected'?'Reject':actual,label);
    }
  }
  assert.equal(seen.size,64);
  assert.deepEqual(seen,expected);
  visit('fal-matrix');
  id('matrix-toggle').fire();
  assert.equal(rows.filter(row=>!row.hidden).length,initial);
  assert.equal(id('matrix-toggle').getAttribute('aria-expanded'),'false');
  // Walk the complete form, including the blank option on every visible
  // control. A hidden selection must never change the number of open fields.
  visit('configure');
  preset('own');
  level('Incomplete');
  let complete=0,partial=1;
  const schema=evaluate({}).fields;
  for (const {id:profile} of schema.find(f=>f.id==='profile').options) {
    preset('own');
    select('profile',profile);
    const relevant=schema.filter(f=>f.id!=='profile' && profile!=='direct' &&
        (f.id!=='proof' || ['bound','holder'].includes(profile)));
    const input={profile};
    function walk(index) {
      if (index===relevant.length) {
        const missing=relevant.filter(f=>!input[f.id]);
        if (missing.length) {
          level('Incomplete');
          assert.ok(id('gap-list').querySelectorAll('button').length);
          assert.equal(id('decisions').querySelectorAll('button').filter(b=>b.dataset.status==='Missing').length,missing.length);
          partial++;
        } else {
          check(input);
          complete++;
        }
        return;
      }
      const field=relevant[index];
      for (const value of ['',...field.options.map(o=>o.id)]) {
        if (id('option-'+field.id).value!==value) select(field.id,value);
        input[field.id]=value;
        walk(index+1);
      }
    }
    walk(0);
  }
  assert.equal(complete,5185);
  assert.equal(complete+partial,23102);
  console.log('Passed all '+complete+' complete and '+partial+' incomplete FAL form states.');
  console.log('Passed FAL controls, reference links, '+subsets+' custom subsets and '+seen.size+
    ' matrix actions ('+(offline?'offline':'WebAssembly')+').');
};
