'use strict';

// Match the project-site path and expose only built assets on loopback.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const http = require('node:http');
const cwd = path.resolve(__dirname, '..');
const web = path.join(cwd, 'web');
const port = Number(process.env.PORT || 4173);
const prefix = '/authentication-assurance-lab/';
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.svg':'image/svg+xml',
  '.txt':'text/plain; charset=utf-8', '.wasm':'application/wasm', '.png':'image/png'
};
const pages = new Set(['', 'overview/', 'ial/', 'fal/', 'walkthrough/']);
const assets = new Set([
  'app.js','site.js','overview.js','configurator.js','exchange.js','walkthrough.js',
  'style.css','site.css','walkthrough.css','ial.svg','aal.svg','fal.svg','mark.svg',
  'wasm_exec.js','lab.wasm','go-LICENSE.txt','assessment.css','assessment.js','authentication.css',
  'proofing.css','proofing.js','federation.css','federation.js','student.png'
]);
const env = {...process.env, GOOS:'js', GOARCH:'wasm'};
const goroot = execFileSync('go', ['env','GOROOT'], {cwd,env,encoding:'utf8'}).trim();
execFileSync('go', ['build','-trimpath','-ldflags=-s -w','-o','web/lab.wasm','.'], {cwd,env,stdio:'inherit'});
fs.copyFileSync(path.join(goroot,'lib','wasm','wasm_exec.js'),path.join(web,'wasm_exec.js'));
fs.copyFileSync(path.join(goroot,'LICENSE'),path.join(web,'go-LICENSE.txt'));
const server = http.createServer((req,res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const end = (code,headers={}) => {res.writeHead(code,headers);res.end()};
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return end(403);
  if (!['GET','HEAD'].includes(req.method)) return end(405);
  const p = req.url.split('?')[0];
  if (p === '/') return end(302, {Location:prefix+'overview/'});
  if (p === prefix.slice(0,-1)) return end(302,{Location:prefix});
  if (!p.startsWith(prefix)) return end(404);
  let file = p.slice(prefix.length);
  if (pages.has(file + '/')) return end(302,{Location:p + '/'});
  if (pages.has(file)) file += 'index.html';
  if (!assets.has(file) && !Array.from(pages).some(d => file===d+'index.html')) return end(404);
  fs.readFile(path.join(web,file), (error,data) => {
    if (error) return end(404);
    res.writeHead(200,{'Content-Type':types[path.extname(file)],'Content-Length':data.length});
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});
server.listen(port,'127.0.0.1', () => {
  console.log('Digital Identity Lab at http://127.0.0.1:' + port + prefix + 'overview/');
});
