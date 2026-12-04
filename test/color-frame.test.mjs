import test from 'node:test';
import assert from 'node:assert/strict';
import {VideoFrame} from '../web/src/frame.mjs';
function luma(seq,Y,{ntsc=true,line=22,pixels=16}={}){const payload=new Uint8Array(8+pixels),dv=new DataView(payload.buffer);dv.setUint16(0,line,true);payload[2]=8|(ntsc?32:0);payload.fill(Math.round(64+Y*149),8);return {header:{seq,lines:1,pixels,status:ntsc?7:3,gap:0},payload};}
function color(seq,U,V,{ntsc=true,line=22,flags=8,burst=32}={}){const segments=16,payload=new Uint8Array(42),dv=new DataView(payload.buffer);dv.setUint16(0,line,true);payload[2]=flags|(ntsc?32:0);payload[3]=burst;for(let k=0;k<segments;k++){dv.setInt8(10+k*2,Math.round(U*149));dv.setInt8(11+k*2,Math.round(V*149));}return {header:{seq,lines:1,segments},payload};}
test('known red, green and blue YUV values reconstruct the expected RGB without swapping chroma',()=>{
 for(const RGB of [[.75,0,0],[0,.75,0],[0,0,.75],[.75,.75,0],[.5,.5,.5]]){
  const [r,g,b]=RGB,Y=.299*r+.587*g+.114*b,f=new VideoFrame();f.colorEnabled=true;f.ingest(luma(1,Y),0);f.ingestColor(color(2,.493*(b-Y),.877*(r-Y)),0);const rgba=f.rgba(1);
  RGB.forEach((value,i)=>assert.ok(Math.abs(rgba[i]-value*255)<5,`${RGB} channel ${i}: ${rgba[i]}`));
 }
});
test('weak or expired chroma becomes monochrome and cannot leave stale colours',()=>{
 const f=new VideoFrame();f.colorEnabled=true;f.ingest(luma(1,.5),0);f.ingestColor(color(2,.2,0),0);assert.notEqual(f.rgba(1)[0],f.rgba(1)[2]);
 f.ingestColor(color(3,.2,0,{flags:12,burst:2}),10);let rgb=f.rgba(11);assert.equal(rgb[0],rgb[1]);assert.equal(rgb[1],rgb[2]);
 f.ingestColor(color(4,.2,0),20);rgb=f.rgba(1521);assert.equal(rgb[0],rgb[2]);assert.equal(f.status(1521).colorCoverage,0);
});
test('PAL/NTSC changes clear colour and mismatched or duplicate records are ignored',()=>{
 const f=new VideoFrame();f.colorEnabled=true;f.ingest(luma(1,.5),0);f.ingestColor(color(2,.2,0),0);assert.equal(f.ingestColor(color(2,0,.2),1),false);
 f.ingest(luma(3,.5,{ntsc:false,line:23}),2);assert.equal(f.status(2).colorCoverage,0);assert.equal(f.ingestColor(color(4,.2,0),3),false);assert.equal(f.ingestColor(color(5,.2,0,{ntsc:false,line:23}),4),true);
});
test('deinterlacing uses the latest field row and preserves observed row coverage',()=>{
 const f=new VideoFrame();f.ingest(luma(1,.1),0);f.ingest(luma(2,.9,{line:285}),20);const rgba=f.rgba(21);assert.equal(rgba[0],rgba[16*4]);assert.ok(rgba[0]>220);assert.equal(f.status(21).coverage,2/480);
 f.deinterlace=false;assert.ok(f.rgba(21)[0]<30);
});
test('colour payload lengths are checked before changing frame state',()=>{
 const f=new VideoFrame(),packet=color(1,.2,0);packet.payload=packet.payload.slice(1);assert.throws(()=>f.ingestColor(packet),/Incomplete/);assert.equal(f.lastSeq,null);
});

test('automatic colour gain follows a trusted burst with bounded amplification and unchanged hue',()=>{
 const f=new VideoFrame();f.colorEnabled=true;f.ingest(luma(1,.5),0);f.ingestColor(color(2,.05,.1,{burst:16}),0);assert.equal(f.chromaGain,1.25);
 const rgb=Uint8Array.from(f.rgba(1)),y=f.data[0],r=rgb[0]-y,b=rgb[2]-y;assert.ok(Math.abs((r*.877)/(b*.493)-2)<.15);
 f.autoColor=false;assert.ok(f.rgba(1)[0]<rgb[0]);
 f.reset();assert.equal(f.chromaGain,1);assert.equal(f.burstHistory.length,0);
});
test('weak bursts do not drive automatic colour gain',()=>{
 const f=new VideoFrame();f.colorEnabled=true;f.ingest(luma(1,.5),0);f.ingestColor(color(2,.1,.2,{burst:5}),0);assert.equal(f.chromaGain,1);assert.equal(f.burstHistory.length,0);
});
