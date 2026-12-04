import {readdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
for(const directory of ['web/src','scripts','test'])for(const name of readdirSync(directory).filter(n=>n.endsWith('.mjs'))){const r=spawnSync(process.execPath,['--check',`${directory}/${name}`],{stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status??1);}
const html=readFileSync('web/index.html','utf8');for(const path of ['./style.css','./src/app.mjs'])if(!html.includes(path))throw Error('Missing web entry point');
console.log('JavaScript syntax and web entry points checked');
