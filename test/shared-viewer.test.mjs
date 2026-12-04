import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {viewerMarkup,viewerStyle} from '../web/src/viewer-template.mjs';
import {mountVideoViewer} from '../web/src/viewer.mjs';
test('standalone and embeddable viewer use the identical workspace DOM and scoped stylesheet',()=>{
 const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8');
 const workspace=html.slice(html.indexOf('<div class="notice">'),html.indexOf('<section class="integration panel">'));
 assert.equal(viewerMarkup,workspace);
 assert.equal(viewerStyle,readFileSync(new URL('../web/style.css',import.meta.url),'utf8').replaceAll(':root',':host').replaceAll('html[data-theme=light]',':host([data-theme=light])'));
 assert.equal(typeof mountVideoViewer,'function');
 for(const field of ['lo-offset','capture-mode','saturation','motion-mode','deinterlace','diagnostics-output','copy-diagnostics'])assert.ok(viewerMarkup.includes(`id="${field}"`));
});
