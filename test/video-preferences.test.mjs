import test from 'node:test';
import assert from 'node:assert/strict';
import {readVideoPreferences,saveVideoPreferences,recommendedVideoOptions} from '../web/src/video-preferences.mjs';
function memory(){let saved=null;return {getItem(){return saved;},setItem(_,v){saved=v;}};}
test('new sessions use 256 pixels and zero fine-tune; explicit capture selection survives reload',()=>{
 const s=memory(),defaults=readVideoPreferences(s);assert.equal(defaults.pixels,256);assert.equal(defaults.loOffset,0);assert.equal(defaults.capture,'d32');
 saveVideoPreferences(s,{...defaults,capture:'d32',frequency:5843});assert.equal(readVideoPreferences(s).capture,'d32');
});
test('corrupt or invalid preferences fall back safely without transmitting USB commands',()=>{
 for(const value of ['not json','{"pixels":99999}','null']){const p=readVideoPreferences({getItem(){return value;}});assert.equal(p.pixels,256);assert.equal(p.loOffset,0);}
});
test('unavailable storage keeps the viewer usable and invalid edits never overwrite settings',()=>{
 const s=memory();saveVideoPreferences(s,{capture:'d32'});assert.throws(()=>saveVideoPreferences(s,{pixels:512}));assert.equal(readVideoPreferences(s).capture,'d32');
 const blocked={getItem(){throw Error('disabled');},setItem(){throw Error('disabled');}};assert.equal(readVideoPreferences(blocked).pixels,256);assert.equal(saveVideoPreferences(blocked,{}),false);
});

test('recommended capture falls back for older firmware without D32',()=>{
 assert.equal(recommendedVideoOptions(new Set(['PARLIO','VBSD32'])).capture,'d32');assert.equal(recommendedVideoOptions(new Set(['PARLIO'])).capture,'iq');
});
