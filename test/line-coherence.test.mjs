import test from 'node:test';
import assert from 'node:assert/strict';
import {captureAgeMs,coherentTime,rowPlan} from '../web/src/line-coherence.mjs';
import {VideoFrame} from '../web/src/frame.mjs';
function line(seq,row,Y,stamp){const data=new Uint8Array(24),v=new DataView(data.buffer);v.setUint16(0,22+row/2,true);data[2]=40;v.setUint32(4,stamp>>>0,true);data.fill(64+Y,8);return {header:{seq,lines:1,pixels:16,status:7,gap:0},payload:data};}
test('capture age follows t16 rollover and rejects stale rows even if USB delivers them together',()=>{
 assert.equal(captureAgeMs(0x1000,0xfffff000),8192/16000);
 assert.equal(coherentTime(0,10,1600000,10,80),false);assert.equal(coherentTime(0xfffff000,10,0x1000,10,80),true);
});
test('missing rows interpolate nearby current rows and do not reach across a large RF hole',()=>{
 const p=rowPlan([{y:0,source:7},{y:4,source:9}],80);assert.deepEqual(p[2],{a:7,b:9,mix:.5});assert.equal(p[70],undefined);
});
test('old bright lines cannot remain over a new dark picture',()=>{
 const f=new VideoFrame();f.ingest(line(1,2,140,0),0);f.ingest(line(2,0,20,1600000),100);f.ingest(line(3,4,20,1600000+1000),101);
 const rgb=f.rgba(102);assert.ok(rgb[(2*16)*4]<50,'stale bright line must be replaced with current neighbours');
 f.coherent=false;assert.ok(f.rgba(102)[(2*16)*4]>200,'the previous rendering kept the old line');
});
test('a temporary pause retains the last coherent composition, then expires it',()=>{
 const f=new VideoFrame();f.ingest(line(1,0,80,0),0);assert.ok(f.rgba(500)[0]>0);assert.equal(f.rgba(2001)[0],0);
});
