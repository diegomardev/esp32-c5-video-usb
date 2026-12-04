import test from 'node:test';
import assert from 'node:assert/strict';
import {VideoFrame,activeRow} from '../web/src/frame.mjs';
import {demoPackets} from '../web/src/demo.mjs';
function line(seq=1,{line=23,flags=8,status=3,level=213,pixels=16}={}){const payload=new Uint8Array(8+pixels),dv=new DataView(payload.buffer);dv.setUint16(0,line,true);payload[2]=flags;payload.fill(level,8);return {header:{seq,lines:1,pixels,status,gap:0},payload};}
test('maps both interlaced fields to active PAL and NTSC rows',()=>{
 for(const [l,n,r] of [[23,false,0],[310,false,574],[336,false,1],[623,false,575],[22,true,0],[261,true,478],[285,true,1],[524,true,479],[1,false,-1],[625,false,-1]])assert.equal(activeRow(l,n),r);
});
test('renders luminance only with vertical lock and expires old rows',()=>{
 const f=new VideoFrame();assert.equal(f.ingest(line(1,{status:1}),0),false);assert.equal(f.receivedLines,0);
 assert.equal(f.ingest(line(2),10),true);assert.equal(f.data[0],255);assert.equal(f.status(20).coverage,1/576);assert.equal(f.rgba(20)[0],255);assert.equal(f.status(2011).locked,false);assert.equal(f.rgba(2011)[0],0);
 assert.equal(f.ingest(line(3,{line:336,flags:10,level:64}),2020),true);assert.equal(f.data[16],0);
});
test('discards duplicates, out-of-order frames, VBI and mismatched standards',()=>{
 const f=new VideoFrame();f.ingest(line(5),0);assert.equal(f.ingest(line(5),1),false);assert.equal(f.ingest(line(4),2),false);f.ingest(line(6,{flags:12}),3);assert.equal(f.receivedLines,1);f.ingest(line(7,{flags:40}),4);assert.equal(f.receivedLines,1);
 f.ingest(line(8,{line:22,flags:40,status:7}),5);assert.equal(f.height,480);assert.equal(f.status(5).coverage,1/480);
});
test('handles sequence rollover and incomplete records without inventing image data',()=>{
 const f=new VideoFrame();f.ingest(line(0xffffffff),0);assert.equal(f.ingest(line(0),1),true);const p=line(1);p.payload=p.payload.slice(1);assert.throws(()=>f.ingest(p),/Incomplete/);
});
test('explicit demo supplies all rows as synthetic packets and expires after stopping',()=>{
 const f=new VideoFrame();for(const p of demoPackets(0))f.ingest(p,0);assert.equal(f.status(0).coverage,1);assert.equal(f.receivedLines,576);assert.equal(f.status(2001).coverage,0);
});
