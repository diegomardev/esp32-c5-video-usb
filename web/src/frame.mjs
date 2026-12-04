// SPDX-License-Identifier: GPL-3.0-only
// ITU active-line positions follow ESPsoup's documented PAL/NTSC VFL format.
export function activeRow(line,ntsc){
 if(ntsc){if(line>=22&&line<=261)return 2*(line-22);if(line>=285&&line<=524)return 2*(line-285)+1;}
 else{if(line>=23&&line<=310)return 2*(line-23);if(line>=336&&line<=623)return 2*(line-336)+1;}
 return -1;
}
export class VideoFrame{
 constructor(){this.reset();}
 reset(){this.width=128;this.height=576;this.ntsc=false;this.data=new Uint8Array(this.width*this.height);this.rowAt=new Float64Array(this.height).fill(-Infinity);this.lastPacket=-Infinity;this.lastSeq=null;this.locked=false;this.receivedLines=0;this.gapSamples=0;}
 ingest({header:h,payload},at=performance.now()){
  if(payload.length!==h.lines*(8+h.pixels))throw Error('Incomplete line payload');
  if(this.lastSeq!==null){const delta=(h.seq-this.lastSeq)>>>0;if(!delta||delta>=0x80000000)return false;}this.lastSeq=h.seq;this.gapSamples+=h.gap;
  const ntsc=Boolean(h.status&4);if(ntsc!==this.ntsc||h.pixels!==this.width){this.ntsc=ntsc;this.width=h.pixels;this.height=ntsc?480:576;this.data=new Uint8Array(this.width*this.height);this.rowAt=new Float64Array(this.height).fill(-Infinity);}
  this.lastPacket=at;this.locked=Boolean(h.status&2);if(!this.locked)return false;
  const dv=new DataView(payload.buffer,payload.byteOffset,payload.byteLength);let changed=false;
  for(let i=0;i<h.lines;i++){const o=i*(8+h.pixels),line=dv.getUint16(o,true),flags=dv.getUint8(o+2);
   if(!(flags&8)||(flags&4)||(flags&64)||Boolean(flags&32)!==ntsc)continue;
   const row=activeRow(line,ntsc);if(row<0)continue;
   for(let x=0;x<this.width;x++)this.data[row*this.width+x]=Math.max(0,Math.min(255,Math.round((payload[o+8+x]-64)*255/149)));
   this.rowAt[row]=at;this.receivedLines++;changed=true;
  }
  return changed;
 }
 status(at=performance.now(),ttl=2000){const fresh=[...this.rowAt].filter(t=>at-t<=ttl).length;return {width:this.width,height:this.height,standard:this.ntsc?'NTSC':'PAL',locked:this.locked&&at-this.lastPacket<=ttl,coverage:fresh/this.height,lines:this.receivedLines,gapSamples:this.gapSamples};}
 rgba(at=performance.now(),ttl=2000){const out=new Uint8ClampedArray(this.data.length*4);for(let y=0;y<this.height;y++)for(let x=0;x<this.width;x++){const i=y*this.width+x,v=at-this.rowAt[y]<=ttl?this.data[i]:0;out[i*4]=out[i*4+1]=out[i*4+2]=v;out[i*4+3]=255;}return out;}
}
