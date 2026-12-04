import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {buildWeb} from '../scripts/build-web.mjs';
function fixture(t){const base=mkdtempSync(join(tmpdir(),'c5-site-'));t.after(()=>rmSync(base,{recursive:true,force:true}));const root=join(base,'web');mkdirSync(join(root,'src'),{recursive:true});writeFileSync(join(root,'index.html'),'<link href="./style.css"><script type="module" src="./src/app.mjs"></script>');writeFileSync(join(root,'style.css'),'body{color:white}');writeFileSync(join(root,'src/app.mjs'),"import {x} from './dependency.mjs';\nexport const answer=x;\n");writeFileSync(join(root,'src/dependency.mjs'),'export const x=1;');return {base,root};}
test('changing a nested dependency changes its URL and the entry URL; unchanged builds stay stable',t=>{
 const {base,root}=fixture(t),a=buildWeb(root,join(base,'out-a')),same=buildWeb(root,join(base,'out-same'));assert.equal(a.app,same.app);
 const manifest=JSON.parse(readFileSync(join(base,'out-a/asset-manifest.json'))),entry=readFileSync(join(base,'out-a',a.app),'utf8');assert.ok(entry.includes(manifest['src/dependency.mjs'].split('/').at(-1)));assert.ok(readFileSync(join(base,'out-a/index.html'),'utf8').includes(a.app));
 writeFileSync(join(root,'src/dependency.mjs'),'export const x=2;');const b=buildWeb(root,join(base,'out-b'));assert.notEqual(a.app,b.app);assert.equal(a.css,b.css);
});
test('cyclic imports fail publication instead of emitting a mixed release',t=>{
 const {base,root}=fixture(t);writeFileSync(join(root,'src/dependency.mjs'),"import './app.mjs';");assert.throws(()=>buildWeb(root,join(base,'out')),/Cyclic/);assert.throws(()=>buildWeb(root,root),/outside/);
});
