import test from 'node:test';
import assert from 'node:assert/strict';
import {WebSerialTransport} from '../web/src/transport.mjs';
function fakePort(respond=()=>{}){let input;const commands=[];let closes=0;const port={readable:new ReadableStream({start(c){input=c;}}),writable:new WritableStream({write(bytes){const c=new TextDecoder().decode(bytes).trim();commands.push(c);respond(c,line=>input.enqueue(new TextEncoder().encode(line)));}}),async open(){},async close(){closes++;}};return {port,commands,send:line=>input.enqueue(new TextEncoder().encode(line)),end:()=>input.close(),get closes(){return closes;}};}
test('USB replies resolve commands, EOF closes the port and rejects pending operations',async()=>{
 const p=fakePort((c,send)=>{if(c==='INFO')send('C5SDR 6 burst 16380\n');}),t=new WebSerialTransport(),events=[];t.subscribe(e=>events.push(e));await t.open(p.port);assert.match(await t.command('INFO',l=>l.startsWith('C5SDR ')),/C5SDR/);const pending=t.command('CAPS');await new Promise(r=>setTimeout(r,0));p.end();await assert.rejects(pending,/disconnected/);await t.loop;assert.equal(t.connected,false);assert.equal(p.closes,1);assert.ok(events.some(e=>e.kind==='closed'));
});
test('closing invalidates queued commands rather than writing into a later connection',async()=>{
 const p=fakePort(),t=new WebSerialTransport();await t.open(p.port);const a=t.command('INFO'),b=t.command('CAPS');const settled=Promise.allSettled([a,b]);await new Promise(r=>setTimeout(r,0));await t.close();assert.ok((await settled).every(r=>r.status==='rejected'));assert.deepEqual(p.commands,['INFO']);assert.equal(p.closes,1);
});
test('boot handshake retries can time out without closing the transport',async()=>{
 const p=fakePort(),t=new WebSerialTransport();await t.open(p.port);await assert.rejects(t.command('INFO',()=>false,5,{allowTimeout:true}),/timeout/);assert.equal(t.connected,true);await t.close();
});
