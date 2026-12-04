// SPDX-License-Identifier: GPL-3.0-only
import {readFileSync,writeFileSync} from 'node:fs';
const html=readFileSync('web/index.html','utf8');
const markup=html.slice(html.indexOf('<div class="notice">'),html.indexOf('<section class="integration panel">'));
if(!markup.startsWith('<div class="notice">'))throw Error('Missing viewer workspace');
const css=readFileSync('web/style.css','utf8').replaceAll(':root',':host').replaceAll('html[data-theme=light]',':host([data-theme=light])');
writeFileSync('web/src/viewer-template.mjs','// SPDX-License-Identifier: GPL-3.0-only\n// Generated from web/index.html and web/style.css; verified by test/shared-viewer.test.mjs.\nexport const viewerMarkup='+JSON.stringify(markup)+';\nexport const viewerStyle='+JSON.stringify(css)+';\nexport function createViewerRoot(host){const root=host.attachShadow({mode:"open"});root.innerHTML="<style>"+viewerStyle+"</style>"+viewerMarkup;return root;}\n');
