import test from 'node:test';
import assert from 'node:assert/strict';
import {VflParser,crc32,vflHeader,vfcHeader} from '../web/src/protocol.mjs';
const enc=new TextEncoder();
function packet(payload,seq=1){const h=enc.encode(`VFL ${seq} 12345 ${payload.length/24} 16 0 ${crc32(payload).toString(16).padStart(8,'0')} -1000 2000 3\n`),all=new Uint8Array(h.length+payload.length);all.set(h);all.set(payload,h.length);return all;}
test('matches standard CRC32 and parses fragmented headers and binary payloads',()=>{
 assert.equal(crc32(enc.encode('123456789')),0xcbf43926);const payload=Uint8Array.from({length:48},(_,i)=>i),bytes=packet(payload),messages=[],parser=new VflParser(m=>messages.push(m));
 for(const byte of bytes)parser.push(Uint8Array.of(byte));assert.equal(messages.length,1);assert.equal(messages[0].header.lines,2);assert.deepEqual(messages[0].payload,payload);assert.equal(parser.buffer.length,0);
});
test('handles several frames, zero-line heartbeat, text and payload newlines in one USB read',()=>{
 const payload=new Uint8Array(24).fill(10),a=packet(payload,1),b=packet(new Uint8Array(0),2),end=enc.encode('END VFM 2 0 0 0 0 0 0 stop\n'),all=new Uint8Array(a.length+b.length+end.length);all.set(a);all.set(b,a.length);all.set(end,a.length+b.length);const messages=[],parser=new VflParser(m=>messages.push(m));parser.push(all);assert.equal(messages.length,3);assert.equal(messages[0].kind,'lines');assert.equal(messages[1].header.lines,0);assert.equal(messages[2].kind,'text');
});
test('corrupt frames cannot reach the image; the next valid packet is recovered',()=>{
 const bad=packet(new Uint8Array(24)),good=packet(new Uint8Array(24),2);bad[bad.length-1]=1;const all=new Uint8Array(bad.length+good.length);all.set(bad);all.set(good,bad.length);const out=[],parser=new VflParser(m=>out.push(m));parser.push(all);assert.equal(parser.stats.crcErrors,1);assert.equal(out.filter(m=>m.kind==='lines').length,1);assert.equal(out.at(-1).header.seq,2);
});
test('bounded headers reject impossible payloads, unbounded text and unsupported protocols',()=>{
 for(const h of ['VFL 1 1 99999 128 0 00000000 0 0 3','VFL 1 1 1 9999 0 00000000 0 0 3','VFL 1 1 1 128 0 wrongcrc 0 0 3','VFL -1 1 1 128 0 00000000 0 0 3'])assert.throws(()=>vflHeader(h));
 assert.throws(()=>new VflParser().push(enc.encode('x'.repeat(1025))),/limit/);assert.throws(()=>new VflParser().push(enc.encode('GPK 1 0 1\n')),/Unsupported/);
});

function colorPacket(payload,seq=2,segments=16){const header=enc.encode(`VFC ${seq} 12345 ${payload.length/(10+2*segments)} ${2+2*segments} 17 ${crc32(payload).toString(16).padStart(8,'0')} 2\n`);return Uint8Array.from([...header,...payload]);}
test('parses fragmented colour interleaved with luma, with a shared packet sequence',()=>{
 const luma=packet(new Uint8Array(24)),color=colorPacket(new Uint8Array(42)),out=[],parser=new VflParser(m=>out.push(m));
 for(const b of Uint8Array.from([...luma,...color]))parser.push(Uint8Array.of(b));
 assert.deepEqual(out.map(m=>m.kind),['lines','color']);assert.equal(out[1].header.segments,16);assert.equal(out[1].payload.length,42);assert.equal(parser.buffer.length,0);
});
test('rejects invalid colour shapes and corrupted colour without losing the next packet',()=>{
 for(const text of ['VFC 1 0 1 9 1 00000000 2','VFC 1 0 1 132 1 00000000 2','VFC 1 0 1 34 1 00000000 3','VFC 1 0 9999 34 1 00000000 2'])assert.throws(()=>vfcHeader(text));
 const bad=colorPacket(new Uint8Array(42));bad[bad.length-1]=1;const good=packet(new Uint8Array(24),3),out=[],parser=new VflParser(m=>out.push(m));parser.push(Uint8Array.from([...bad,...good]));assert.equal(parser.stats.crcErrors,1);assert.equal(out.at(-1).header.seq,3);
});
