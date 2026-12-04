// SPDX-License-Identifier: GPL-3.0-only
// Hash the complete ESM dependency graph so Pages/browser caches cannot mix
// a new HTML page with the previous release's renderer or USB controller.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,readdirSync,copyFileSync} from 'node:fs';
import {resolve,relative,dirname,basename,extname,join,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const moduleReference=/(['"])(\.\.?\/[^'"\s]+\.mjs)\1/g;
const digest=text=>createHash('sha256').update(text).digest('hex').slice(0,16);
export function buildWeb(source,output){
 const root=resolve(source),out=resolve(output),modules=new Map(),pending=new Set();
 if(root===out||root.startsWith(out+sep)||out.startsWith(root+sep))throw Error('Build output must be outside the source directory');
 const write=(name,body)=>{const target=join(out,name);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,body);};
 function emitModule(input){
  const file=resolve(input);if(!file.startsWith(root+sep))throw Error('Module outside web source');
  if(modules.has(file))return modules.get(file);
  if(pending.has(file))throw Error('Cyclic module dependency: '+relative(root,file));pending.add(file);
  const text=readFileSync(file,'utf8').replace(moduleReference,(_,quote,spec)=>{
   const dependency=emitModule(resolve(dirname(file),spec));
   let path=relative(dirname(relative(root,file)),dependency).split(sep).join('/');
   if(!path.startsWith('.'))path='./'+path;return quote+path+quote;
  });
  const name=join(dirname(relative(root,file)),basename(file,'.mjs')+'.'+digest(text)+'.mjs');
  write(name,text);modules.set(file,name);pending.delete(file);return name;
 }
 const app=emitModule(join(root,'src/app.mjs')).split(sep).join('/');
 const css=readFileSync(join(root,'style.css'));
 const cssName='style.'+digest(css)+'.css';write(cssName,css);
 const original=readFileSync(join(root,'index.html'),'utf8');
 const html=original.replace('"./src/app.mjs"','"./'+app+'"').replace('"./style.css"','"./'+cssName+'"');
 if(html===original||html.includes('"./src/app.mjs"')||html.includes('"./style.css"'))throw Error('Missing source entry point');
 write('index.html',html);
 function assets(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const file=join(dir,entry.name);if(entry.isDirectory())assets(file);else if(!file.endsWith('.mjs')&&file!==join(root,'index.html')&&file!==join(root,'style.css')){const name=relative(root,file);mkdirSync(dirname(join(out,name)),{recursive:true});copyFileSync(file,join(out,name));}}}
 assets(root);
 const manifest=Object.fromEntries([...modules].map(([file,name])=>[relative(root,file).split(sep).join('/'),name.split(sep).join('/')]));
 manifest['style.css']=cssName;write('asset-manifest.json',JSON.stringify(manifest,null,2)+'\n');return {app,css:cssName,modules:modules.size};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
 console.log(JSON.stringify(buildWeb(join(root,'web'),join(root,'work/site'))));
}
