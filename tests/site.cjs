'use strict';

// Exercise the browser-facing API using exactly the module and runtime to deploy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || 'web');
const file = name => path.join(root, name);
const read = name => fs.readFileSync(file(name), 'utf8');

// Check that the three selectors change only their own description. All
// 27 display combinations are illustrations, not service policy decisions.
function testOverview() {
  const cards = [...read('overview/index.html').matchAll(/<article class="dimension (\w+)">([\s\S]*?)<\/article>/g)]
    .map(([,kind,html])=>{
      const buttons = [...html.matchAll(/<button type="button" aria-pressed="(\w+)">(\w+)<\/button>/g)]
        .map(([,pressed,label])=>({
          pressed,label,
          addEventListener(type,handler) {assert.equal(type,'click');this.click=handler;},
          setAttribute(name,value) {assert.equal(name,'aria-pressed');this.pressed=value;}
        }));
      const texts = [...html.split('<div class="level-text"')[1].split('</div>')[0].matchAll(/<p( hidden)?>([^<]+)<\/p>/g)]
        .map(([,hidden,body])=>({hidden:!!hidden,body}));
      assert.deepEqual(buttons.map(b=>b.label), [1,2,3].map(i=>kind.toUpperCase()+i));
      assert.deepEqual(texts.map(p=>p.hidden),[true,false,true]);
      assert.deepEqual(buttons.map(b=>b.pressed),['false','true','false']);
      return {kind,buttons,texts,querySelectorAll(query) {return query==='button'?buttons:texts;},querySelector(){return {append(){}};}};
    });
  assert.deepEqual(cards.map(c=>c.kind),['ial','aal','fal']);
  const document={querySelectorAll(selector){assert.equal(selector,'.dimension');return cards;}};
  require('node:vm').runInNewContext(read('overview.js'),{document,Lab:{icon(){}}});
  for (let n=0;n<27;n++) {
    const selection=cards.map((_,i)=>Math.floor(n / (3**i)) % 3);
    cards.forEach((c,i)=>c.buttons[selection[i]].click());
    cards.forEach(({buttons,texts},i)=>buttons.forEach((b,j)=>{
      assert.equal(b.pressed,String(j===selection[i]));
      assert.equal(texts[j].hidden,j!==selection[i]);
    }));
  }
  console.log('Passed all 27 overview combinations.');
}

function testNavigation(html, page, project) {
  const {el} = require('./ui-fixture.cjs')('');
  const nav = el('nav');
  const document = {
    body: {dataset:{page:html.match(/<body data-page="([a-z]+)">/)[1]}},
    createElement:el, createElementNS:(_,tag)=>el(tag), addEventListener(){},
    querySelector(selector) {assert.equal(selector, '#top nav'); return nav;}
  };
  require('node:vm').runInNewContext(read('site.js'), {document,window:{}});
  const [brand,tabs,menu] = nav.children;
  const href = a => new URL(a.getAttribute('href'),page).href;
  const expected = ['overview/','ial/','','fal/'].map(path => project.href + path);
  assert.equal(href(brand),expected[0]);
  assert.deepEqual(tabs.children.map(href),expected);
  assert.deepEqual(tabs.children.filter(a=>a.getAttribute('aria-current')==='page').map(href),[page.href]);
  assert.deepEqual(menu.querySelectorAll('a').map(href),expected.slice(1).map(url=>url+'#cheat-sheet'));
}

function testPages() {
  const routes = {
    'index.html': ['wasm_exec.js', 'assessment.js', 'assessment.css', 'authentication.css', 'app.js', 'student.png'],
    'overview/index.html': ['overview.js', 'ial.svg', 'aal.svg', 'fal.svg'],
    'ial/index.html': ['wasm_exec.js', 'configurator.js', 'assessment.js', 'assessment.css', 'proofing.js', 'proofing.css', 'student.png'],
    'fal/index.html': ['wasm_exec.js', 'configurator.js', 'assessment.js', 'assessment.css', 'federation.js', 'federation.css', 'student.png']
  };
  // Resolve every relative reference under a project path, never the host root.
  const project = new URL('https://pages.example/lab/');
  for (const [name, assets] of Object.entries(routes)) {
    const html = read(name);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,new Set(ids).size,'Duplicate ID in '+name);
    for (const [,labels] of html.matchAll(/\s(?:for|aria-labelledby|aria-describedby|aria-controls)="([^"]+)"/g)) {
      for (const label of labels.split(' ')) assert.ok(ids.includes(label),name+' missing label or target '+label);
    }
    if (assets.includes('wasm_exec.js')) {
      assert.ok(html.includes('id="cheat-sheet"'), name + ' missing cheat sheet anchor');
    }
    const page = new URL(name, project);
    testNavigation(html, new URL('.', page), project);
    const linked = new Set();
    for (const [, href] of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) {
      if (href.startsWith('https://')) continue;
      const target = new URL(href, page);
      assert.ok(target.href.startsWith(project.href), name + ' links outside project at ' + href);
      const asset = target.pathname.slice(project.pathname.length) + (target.pathname.endsWith('/') ? 'index.html' : '');
      const stat = fs.statSync(file(asset));
      assert.ok(stat.isFile() && stat.size > 0, 'Missing or empty asset ' + asset);
      if (target.hash) assert.ok(read(asset).includes('id="'+target.hash.slice(1)+'"'),'Missing destination '+href);
      linked.add(asset);
    }
    for (const asset of ['style.css', 'site.css', 'site.js', 'mark.svg', ...assets]) {
      assert.ok(linked.has(asset), name + ' missing reference to ' + asset);
    }
  }
  assert.ok(fs.statSync(file('go-LICENSE.txt')).size > 0);
  assert.ok(read('site.js').includes('lab.wasm'), 'Missing shared WebAssembly loader');
}

function testConfigurator(name) {
  const api = globalThis['assess' + name];
  assert.equal(typeof api, 'function', 'Missing ' + name + ' WebAssembly export');
  const assess = values => JSON.parse(api(JSON.stringify(values)));
  const model = assess({});
  assert.ok(model.rows.length > 0 && model.notes.length > 0 && model.fields.length > 0, name);
  for (const row of model.rows) assert.ok(row.label && row.one && row.two && row.three);
  for (const note of model.notes) assert.ok(note.question && note.answer);
  assert.equal(new Set(model.fields.map(f => f.id)).size, model.fields.length);
  const levels = new Set();
  for (const {label, values} of model.presets) {
    const result = assess(values);
    assert.deepEqual(result.selected, values, 'Unrecognised selection in ' + label);
    assert.ok(result.summary && result.next && result.citations, label);
    assert.ok(Array.isArray(result.gaps) && Array.isArray(result.checks), label);
    for (const field of result.fields) {
      assert.equal(typeof field.hidden, 'boolean');
      const selected = field.options.find(o => o.id === result.selected[field.id]);
      assert.ok(selected?.label && selected.note, label + ' missing option for ' + field.id);
    }
    levels.add(result.level);
  }
  for (const n of [1, 2, 3]) assert.ok(levels.has(name + n), 'Missing preset for ' + name + n);
  console.log('Passed ' + model.presets.length + ' ' + name + ' presets and cheat sheet checks.');
}

async function testSite() {
  testPages();
  testOverview();
  globalThis.crypto ??= require('node:crypto').webcrypto;
  require(file('wasm_exec.js'));
  const go = new Go();
  const {instance} = await WebAssembly.instantiate(fs.readFileSync(file('lab.wasm')), go.importObject);
  go.run(instance).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
  testConfigurator('IAL');
  testConfigurator('FAL');
  await require('./fal-ui.cjs')(globalThis.assessFAL,false,read('fal/index.html'),read('federation.js'),read('configurator.js'),read('assessment.js'));
  const html = read('index.html');
  const client = read('app.js');
  assert.ok(client.includes('assessAAL'));
  assert.equal(typeof globalThis.assessAAL, 'function');
  const assess = ids => JSON.parse(globalThis.assessAAL(JSON.stringify(ids)));
  await require('./aal-ui.cjs')(globalThis.assessAAL,false,html,client,read('assessment.js'));
  const catalogue = assess([]).methods;
  assert.ok(html.includes('href="#cheat-sheet"'));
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
