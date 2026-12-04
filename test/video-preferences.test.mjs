import test from 'node:test';
import assert from 'node:assert/strict';
import {readVideoPreferences,saveVideoPreferences,recommendedVideoOptions} from '../web/src/video-preferences.mjs';
function memory(){let saved=null;return {getItem(){return saved;},setItem(_,v){saved=v;}};}
test('new sessions use 128 pixels and zero fine-tune; explicit capture selection survives reload',()=>{
 const s=memory(),defaults=readVideoPreferences(s);assert.equal(defaults.pixels,128);assert.equal(defaults.loOffset,0);assert.equal(defaults.capture,'d32');
 saveVideoPreferences(s,{...defaults,capture:'d32',frequency:5843});assert.equal(readVideoPreferences(s).capture,'d32');
});
test('corrupt or invalid preferences fall back safely without transmitting USB commands',()=>{
 for(const value of ['not json','{"pixels":99999}','null']){const p=readVideoPreferences({getItem(){return value;}});assert.equal(p.pixels,128);assert.equal(p.loOffset,0);}
});
test('unavailable storage keeps the viewer usable and invalid edits never overwrite settings',()=>{
 const s=memory();saveVideoPreferences(s,{capture:'d32'});assert.throws(()=>saveVideoPreferences(s,{pixels:512}));assert.equal(readVideoPreferences(s).capture,'d32');
 const blocked={getItem(){throw Error('disabled');},setItem(){throw Error('disabled');}};assert.equal(readVideoPreferences(blocked).pixels,128);assert.equal(saveVideoPreferences(blocked,{}),false);
});

test('recommended capture falls back for older firmware without D32',()=>{
 assert.equal(recommendedVideoOptions(new Set(['PARLIO','VBSD32'])).capture,'d32');assert.equal(recommendedVideoOptions(new Set(['PARLIO'])).capture,'iq');
});

test('legacy profile moves once to the measured coherent-picture resolution; new explicit 256 choice persists',()=>{
 const values=new Map([['c5-video-options-v1',JSON.stringify({pixels:256,gain:35,frequency:5806,capture:'d32'})]]);
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const migrated=readVideoPreferences(storage);assert.equal(migrated.pixels,128);assert.equal(migrated.gain,35);assert.equal(migrated.frequency,5806);
 saveVideoPreferences(storage,{...migrated,pixels:256});assert.equal(readVideoPreferences(storage).pixels,256);
 assert.equal(recommendedVideoOptions(new Set(['PARLIO','VBSD32','VFRAMES'])).pixels,128);
 assert.equal(recommendedVideoOptions(new Set(['PARLIO','VBSD32'])).pixels,256);
});
