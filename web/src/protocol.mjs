// SPDX-License-Identifier: GPL-3.0-only
// VFL wire format: ESPsoup / Peter Holzhauser, docs/espsoup-c5.md.
export function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
const integer=(s,max=0xffffffff)=>/^\d+$/.test(s)&&Number.isSafeInteger(Number(s))&&Number(s)<=max;
export function vflHeader(line){
 const p=line.split(/\s+/);if(p.length!==10||p[0]!=='VFL'||!integer(p[1])||!integer(p[2],Number.MAX_SAFE_INTEGER)||!integer(p[3],256)||!integer(p[4],256)||Number(p[4])<16||!integer(p[5])||! /^[0-9a-f]{8}$/i.test(p[6])||! /^-?\d{1,9}$/.test(p[7])||! /^-?\d{1,9}$/.test(p[8])||!integer(p[9],15))throw Error('Invalid VFL header');
 const [seq,atUs,lines,pixels,gap]=p.slice(1,6).map(Number),bytes=lines*(8+pixels);if(bytes>65536)throw Error('VFL payload too large');
 return {seq,atUs,lines,pixels,gap,crc:parseInt(p[6],16),tipKhz:Number(p[7]),blankKhz:Number(p[8]),status:Number(p[9]),bytes};
}
export class VflParser{
 constructor(onMessage=()=>{}){this.onMessage=onMessage;this.reset();}
 reset(){this.buffer=new Uint8Array(0);this.header=null;this.stats={packets:0,crcErrors:0,invalidHeaders:0};}
 push(chunk){
  if(!(chunk instanceof Uint8Array))throw TypeError('Expected USB bytes');
  if(chunk.length+this.buffer.length>2097152)throw Error('USB input exceeds parser limit');
  const joined=new Uint8Array(this.buffer.length+chunk.length);joined.set(this.buffer);joined.set(chunk,this.buffer.length);this.buffer=joined;let offset=0;
  for(;;){
   if(this.header){const h=this.header;if(this.buffer.length-offset<h.bytes)break;
    const payload=this.buffer.slice(offset,offset+h.bytes);offset+=h.bytes;this.header=null;
    if(crc32(payload)!==h.crc){this.stats.crcErrors++;this.onMessage({kind:'error',code:'crc'});continue;}
    this.stats.packets++;this.onMessage({kind:'lines',header:h,payload});continue;
   }
   const nl=this.buffer.indexOf(10,offset);if(nl<0){if(this.buffer.length-offset>1024){this.stats.invalidHeaders++;throw Error('Invalid serial stream: text exceeds limit');}break;}
   if(nl-offset>1024){this.stats.invalidHeaders++;offset=nl+1;continue;}
   const line=new TextDecoder().decode(this.buffer.subarray(offset,nl)).replace(/\r$/,'');offset=nl+1;if(!line)continue;
   if(line.startsWith('VFL ')){try{this.header=vflHeader(line);}catch{this.stats.invalidHeaders++;this.onMessage({kind:'error',code:'header'});}continue;}
   // Colour and unrelated binary protocols need their own parser. Never read
   // their payload as luminance or invent a frame from arbitrary USB data.
   if(/^(VFC|DATA|DATAT|PDATA|BLK|GPK)\b/.test(line))throw Error('Unsupported binary stream; use monochrome VFM');
   this.onMessage({kind:'text',line});
  }
  if(offset)this.buffer=this.buffer.slice(offset);
 }
}
