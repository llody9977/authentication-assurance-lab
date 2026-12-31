'use strict';

// Reuse the static pages, styles and Go rules without running a web
// server. The standalone review file contains no requests to live providers.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const dest = process.argv[2];
if (!dest || !dest.endsWith('.html')) throw Error('Supply the path of a new HTML file.');
const dir = path.join(__dirname, '..', 'web');
const read = name => fs.readFileSync(path.join(dir, name), 'utf8').replaceAll('\r\n','\n');
const svg = name => 'data:image/svg+xml;base64,' + Buffer.from(read(name)).toString('base64');
const digest = text => "'sha256-" + createHash('sha256').update(text).digest('base64') + "'";
const pages = ['overview','ial','aal','fal','walkthrough'];
const start = process.argv[3] || 'overview';
if (!pages.includes(start)) throw Error('Unknown initial page');
const bodies = pages.map(page => {
  const html = read((page === 'aal' ? '' : page + '/') + 'index.html');
  const body = html.split('<body data-page="' + page + '">')[1].split('</body>')[0]
    .replace(/src="\.\.\/(\w+\.svg)"/g, (_, name) => 'src="' + svg(name) + '"');
  const adjusted = body.replace(/src="\.\.?\/student\.png"/, 'data-portrait="alice"')
    .replace(/<noscript>[\s\S]*?<\/noscript>/g, '')
    .replace(/<(div|p) id="problem"[^>]*>[\s\S]*?<\/\1>/, '<p id="problem" class="notice error" role="alert" hidden>Couldn’t display this selection. Reopen the saved HTML file in a current browser.</p>')
    .replace(/<p id="failed"[^>]*>[\s\S]*?<\/p>/, '<p id="failed" class="notice error" role="alert" hidden>Signature checks are unavailable in this viewer. Save this file and open it directly in Chrome or Edge to run the walkthrough. No transaction was accepted.</p>');
  return '<template id="page-' + page + '">' + adjusted + '</template>';
});
// Precompute the exact outputs of the Go rules for file viewers that block
// WebAssembly. No live account, network resource or browser storage is needed.
const data = execFileSync('go',['run','-tags','offline','.'],{
  cwd:path.join(__dirname, '..'), encoding:'utf8', maxBuffer:16*1024*1024
}).trim();
assert.deepEqual(Object.keys(JSON.parse(data)).sort(), ['aal','fal','ial']);
const src = [
  fs.readFileSync(path.join(__dirname, 'review.js'),'utf8'),
  read('exchange.js'),
  read('assessment.js'),
  'function startPage(page) {',
  read('site.js'),
  "if(page === 'overview') {\n" + read('overview.js') + '\n}',
  "if(page === 'aal') {\n" + read('app.js') + '\n}',
  "if(page === 'ial') {\n" + read('proofing.js') + '\n}',
  "if(page === 'fal') {\n" + read('federation.js') + '\n}',
  "if(['ial','fal'].includes(page)) {\n" + read('configurator.js') + '\n}',
  "if(page === 'walkthrough') {\n" + read('walkthrough.js') + '\n}',
  '}',
  'reviewLab(startPage, ' + data + ');'
].join('\n').replaceAll('\r\n','\n');
const style = ['style.css','site.css','assessment.css','proofing.css','authentication.css','federation.css'].map(read).join('\n');
const walkStyle = read('walkthrough.css');
assert.ok(!src.includes('</script'));
const csp = "default-src 'none'; script-src " + digest(src) + "; style-src " +
  digest(style) + ' ' + digest(walkStyle) + "; img-src data:; form-action 'none'; base-uri 'none'";
const html = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="referrer" content="no-referrer">',
  '<meta http-equiv="Content-Security-Policy" content="' + csp + '">',
  '<title>Digital Identity Lab</title><link rel="icon" href="' + svg('mark.svg') + '">',
  '<style>' + style + '</style><style id="walk-style">' + walkStyle + '</style>',
  '</head><body><div id="preview" data-start="' + start + '"><p>Open the saved file in a current browser with JavaScript enabled.</p></div>',
  '<img id="offline-portrait" alt="" hidden src="data:image/png;base64,' + fs.readFileSync(path.join(dir,'student.png')).toString('base64') + '">',
  ...bodies,
  '<script>' + src + '</script>',
  '</body></html>'
].join('\n');
fs.writeFileSync(dest,html,{flag:'wx'});
console.log('Built offline lab at ' + path.resolve(dest));
