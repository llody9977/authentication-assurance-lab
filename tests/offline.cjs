'use strict';

// Exercise the single-document router without allowing URL changes, external
// requests or WebAssembly in the preview. Use the separately built Go/Wasm
// application as the reference for the three assurance calculators.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {createHash} = require('node:crypto');
const html = fs.readFileSync(process.argv[2], 'utf8');
const inline = [...html.matchAll(/<(style|script)(?: id="walk-style")?>([\s\S]*?)<\/\1>/g)];
assert.equal(inline.length, 3);
for (const [, , text] of inline) {
  const hash = createHash('sha256').update(text).digest('base64');
  assert.ok(html.includes("'sha256-" + hash + "'"));
}
const source = inline.find(m => m[1] === 'script')[2];
new vm.Script(source);
assert.ok(!source.includes('?page='));
const models = JSON.parse(source.match(/reviewLab\(startPage, (\{.*\})\);/)[1]);
const templates = [...html.matchAll(/<template id="page-(\w+)">/g)].map(m => m[1]);
assert.deepEqual(templates, ['overview','ial','aal','fal','walkthrough']);

function checkNavigation() {
  const pages = [];
  const frames = [];
  const anchor = {scrollIntoView() {this.scrolled = true}};
  const heading = {focus() {}};
  const host = {
    addEventListener(type, handler) {assert.equal(type, 'click'); this.click = handler},
    replaceChildren(view) {this.view = view}
  };
  const document = {
    body: {dataset:{}},
    querySelector() {return {href:'data:image/svg+xml;base64,AA'}},
    getElementById(id) {
      if (id === 'preview') return host;
      if (id === 'walk-style') return {};
      assert.ok(templates.includes(id.slice(5)));
      return {content:{cloneNode() {return {}}}};
    },
    createElement() {
      return {
        append() {}, querySelectorAll() {return []},
        querySelector(selector) {
          if (selector === 'h1') return heading;
          assert.ok(['#cheat-sheet', '#ial-matrix', '#proof-nav'].includes(selector));
          return anchor;
        }
      };
    }
  };
  const env = {document,URL,scrollTo() {},requestAnimationFrame:f => frames.push(f)};
  env.window = env;
  const runtime = fs.readFileSync(require.resolve('../tools/review.js'), 'utf8');
  vm.runInNewContext(runtime, env, {codeGeneration:{strings:false,wasm:false}});
  env.reviewLab(page => pages.push(page), models);
  const app = env.offlineLab;
  function click(href, expected) {
    const route = app.resolve(href, document.body.dataset.page);
    let cancelled = false;
    host.click({
      target:{closest() {return {getAttribute() {return route}}}},
      preventDefault() {cancelled = true},stopPropagation() {}
    });
    assert.equal(cancelled, true, 'Link would leave preview at ' + href);
    assert.equal(document.body.dataset.page, expected);
  }
  click('../ial/', 'ial');
  const first = host.view;
  let destination='';
  first.openAssessmentView=section=>{destination=section};
  click('#ial-matrix', 'ial');
  while (frames.length) frames.shift()();
  assert.equal(anchor.scrolled, true);
  assert.equal(destination,'ial-matrix');
  click('#cheat-sheet','ial');
  while (frames.length) frames.shift()();
  assert.equal(destination,'cheat-sheet');
  click('#configure','ial');
  while (frames.length) frames.shift()();
  assert.equal(destination,'configure');
  anchor.scrolled = false;
  click('../', 'aal');
  host.view.openAssessmentView=section=>{destination=section};
  for (const section of ['methods','aal-matrix','cheat-sheet','guide','configure']) {
    click('#'+section,'aal');
    while (frames.length) frames.shift()();
    assert.equal(destination,section);
  }
  click('./fal/#cheat-sheet', 'fal');
  while (frames.length) frames.shift()();
  assert.equal(anchor.scrolled, true);
  host.view.openAssessmentView=section=>{destination=section};
  for (const section of ['fal-matrix','cheat-sheet','guide','examples','requirements','configure']) {
    click('#'+section,'fal');
    while (frames.length) frames.shift()();
    assert.equal(destination,section);
  }
  click('../walkthrough/?case=bound', 'walkthrough');
  assert.equal(app.scenario, 'bound');
  click('../overview/', 'overview');
  click('../ial/', 'ial');
  assert.equal(host.view, first);
  assert.deepEqual(pages, templates);
  app.loadModel();
  return env;
}

async function main() {
  const preview = checkNavigation();
  require('./aal-combinations.cjs')(models.aal);
  const ialPage = html.match(/<template id="page-ial">([\s\S]*?)<\/template>/)[1];
  const guided = source.split("if(page === 'ial') {\n")[1].split("\n}\nif(page === 'fal')")[0];
  const falClient = source.split("if(page === 'fal') {\n")[1].split("\n}\nif(['ial','fal'].includes(page))")[0];
  const falPage = html.match(/<template id="page-fal">([\s\S]*?)<\/template>/)[1];
  const assess = input => JSON.parse(preview.assessIAL(JSON.stringify(input)));
  const controller = source.split("if(['ial','fal'].includes(page)) {\n")[1].split("\n}\nif(page === 'walkthrough')")[0];
  const shell=source.slice(source.indexOf('window.setupAssessment ='),source.indexOf('function startPage(page)'));
  const aalPage = html.match(/<template id="page-aal">([\s\S]*?)<\/template>/)[1];
  const aalClient=source.split("if(page === 'aal') {\n")[1].split("\n}\nif(page === 'ial')")[0];
  assert.equal((html.match(/id="offline-portrait"/g)||[]).length,1);
  for (const page of [aalPage,ialPage,falPage]) assert.ok(page.includes('data-portrait="alice"') && !page.includes('student.png'));
  await require('./fal-ui.cjs')(preview.assessFAL,true,falPage,falClient,controller,shell);
  await require('./aal-ui.cjs')(preview.assessAAL,true,aalPage,aalClient,shell);
  await require('./guided-ui.cjs')(assess, true, ialPage, guided, controller,shell);
  require('./proofing.cjs')(guided, assess);
  globalThis.crypto ??= require('node:crypto').webcrypto;
  const site = path.resolve(process.argv[3] || 'web');
  require(path.join(site, 'wasm_exec.js'));
  const go = new Go();
  const result = await WebAssembly.instantiate(fs.readFileSync(path.join(site, 'lab.wasm')), go.importObject);
  go.run(result.instance).catch(error => {console.error(error);process.exitCode = 1});
  require('./fal-combinations.cjs')(preview.assessFAL,globalThis.assessFAL);
  const compareIAL = input => {
    const arg = JSON.stringify(input);
    const offline = preview.assessIAL(arg);
    const hosted = globalThis.assessIAL(arg);
    const result = JSON.parse(offline);
    assert.deepEqual(result, JSON.parse(hosted), arg);
    return result;
  };
  require('./ial-combinations.cjs')(compareIAL);
  let count = 0;
  for (const [key,{base}] of Object.entries(models)) {
    const api = 'assess' + key.toUpperCase();
    const compare = input => {
      const arg = JSON.stringify(input);
      assert.deepEqual(JSON.parse(preview[api](arg)), JSON.parse(globalThis[api](arg)));
      count++;
    };
    if (base.methods) {
      compare([]);
      for (const m of base.methods) compare([m.id]);
      compare(base.methods.map(m => m.id));
      compare(['password','otp']);
      compare(['password','account-pin']);
    } else {
      compare({});
      for (const p of base.presets) compare(p.values);
      for (const field of base.fields) {
        for (const choice of field.options) compare({[field.id]:choice.id});
      }
    }
  }
  console.log('Passed offline navigation and ' + count + ' comparisons with the hosted Go model.');
}
main().catch(error => {console.error(error);process.exitCode = 1});
