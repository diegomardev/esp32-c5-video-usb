import test from 'node:test';
import assert from 'node:assert/strict';
import {VideoReceiver} from '../web/src/receiver.mjs';
function fixture(){
 let at=0,acquired=0,released=0;const sent=[],states=[];
 const t={connected:true,subscribe(fn){this.listener=fn;return ()=>{};},async command(c){sent.push(c);if(c==='INFO')return 'C5SDR 6 burst 16380';if(c==='CAPS')return 'CAPS DEMODFM PARLIO VFMCOLOR VBSD32';if(c==='STOP'){const line='END VFM 1 1 0 0 1 1 0 stop';t.listener({kind:'text',line});return line;}if(c.startsWith('VFM '))return 'OK VFM 20000000 2 256 0 0 1 800000 8192';return 'OK';}};
 const r=new VideoReceiver({transport:t,now:()=>at,acquire:async()=>{acquired++;return ()=>released++;},onState:s=>states.push(s)});
 return {r,t,sent,states,time(value){at=value;},ownership(){return {acquired,released};}};
}
function heartbeat(seq){return {kind:'lines',header:{seq,lines:0,pixels:256,status:0,gap:0},payload:new Uint8Array()};}
function picture(seq){const payload=new Uint8Array(264),v=new DataView(payload.buffer);v.setUint16(0,22,true);payload[2]=40;payload.fill(100,8);return {kind:'lines',header:{seq,lines:1,pixels:256,status:7,gap:0},payload};}
test('no signal at startup causes one volatile recalibration on the same USB port and radio lease',async()=>{
 const f=fixture();await f.r.identify();await f.r.start({capture:'d32'});f.time(1000);f.t.listener(heartbeat(500));assert.equal(f.sent.filter(c=>c==='STOP').length,0);
 f.time(1600);f.t.listener(heartbeat(501));assert.equal(f.r.state,'recovering');await f.r.operation;
 assert.equal(f.r.state,'receiving');assert.equal(f.r.recoveries,1);assert.deepEqual(f.ownership(),{acquired:1,released:0});assert.equal(f.sent.filter(c=>c==='STOP').length,1);assert.equal(f.sent.filter(c=>c==='PLSB AUTO').length,2);
 assert.equal(f.sent.filter(c=>c.startsWith('VFM ')).length,2);assert.ok(!f.sent.some(c=>/SAVE|STORE|FLASH/.test(c)));
 // The firmware starts a new packet sequence; it must not be discarded as old.
 f.time(1650);f.t.listener(picture(0));assert.equal(f.r.frame.receivedLines,1);await f.r.stop();assert.equal(f.ownership().released,1);
});
test('valid picture rows keep the receiver stable without periodic restarts',async()=>{
 const f=fixture();await f.r.identify();await f.r.start();for(let i=0;i<30;i++){f.time(i*500);f.t.listener(picture(i));}
 assert.equal(f.r.recoveries,0);assert.equal(f.sent.filter(c=>c==='STOP').length,0);await f.r.stop();
});
test('manual stop during recalibration cancels the next capture and releases ownership once',async()=>{
 const f=fixture();await f.r.identify();await f.r.start();let finishStop;const base=f.t.command;f.t.command=c=>c==='STOP'?(f.sent.push(c),new Promise(resolve=>finishStop=resolve)):base(c);
 f.time(2000);const recovery=f.r.checkSignal();f.time(9000);f.t.listener(heartbeat(1));assert.equal(f.r.recoveries,1);
 const stopping=f.r.stop();finishStop('END VFM 1 1 0 0 1 1 0 stop');await Promise.all([recovery,stopping]);
 assert.equal(f.r.state,'ready');assert.equal(f.sent.filter(c=>c.startsWith('VFM ')).length,1);assert.equal(f.sent.filter(c=>c==='STOP').length,1);assert.equal(f.ownership().released,1);
});
test('disconnect during recalibration cannot restart or retain ownership',async()=>{
 const f=fixture();await f.r.identify();await f.r.start();let failStop;const base=f.t.command;f.t.command=c=>c==='STOP'?(f.sent.push(c),new Promise((_,reject)=>failStop=reject)):base(c);
 f.time(2000);const recovery=f.r.checkSignal();f.t.connected=false;f.t.listener({kind:'closed'});failStop(Error('USB disconnected'));await recovery;
 assert.equal(f.r.state,'disconnected');assert.equal(f.sent.filter(c=>c.startsWith('VFM ')).length,1);assert.equal(f.ownership().released,1);
});
test('failed reconfiguration is reported and does not start another stream',async()=>{
 const f=fixture();await f.r.identify();await f.r.start();const base=f.t.command;f.t.command=c=>c.startsWith('FREQ ')?Promise.reject(Error('ERR tune')):base(c);
 f.time(2000);await assert.rejects(f.r.checkSignal(),/ERR tune/);assert.equal(f.r.state,'ready');assert.equal(f.ownership().released,1);assert.equal(f.sent.filter(c=>c.startsWith('VFM ')).length,1);assert.equal(f.states.at(-1).error,'ERR tune');
});
test('recovery is bounded by the no-picture interval and respects the timing guard',async()=>{
 const f=fixture();await f.r.identify();await f.r.start();f.time(2000);await f.r.checkSignal();f.time(2100);assert.equal(f.r.checkSignal(),null);assert.equal(f.r.recoveries,1);
 f.r.canStart=()=>false;f.time(8000);assert.equal(f.r.checkSignal(),null);assert.equal(f.r.recoveries,1);await f.r.stop();
});

test('manual stop while the replacement VFM is being acknowledged sends its final STOP',async()=>{
 const f=fixture();await f.r.identify();await f.r.start();let acknowledge;const base=f.t.command;f.t.command=c=>c.startsWith('VFM ')?(f.sent.push(c),new Promise(resolve=>acknowledge=resolve)):base(c);
 f.time(2000);const recovery=f.r.checkSignal();for(let i=0;i<20&&!acknowledge;i++)await Promise.resolve();assert.ok(acknowledge);
 const stopping=f.r.stop();acknowledge('OK VFM 20000000 2 256 0 0 1 800000 8192');await Promise.all([recovery,stopping]);
 assert.equal(f.r.state,'ready');assert.equal(f.sent.filter(c=>c==='STOP').length,2);assert.equal(f.ownership().released,1);assert.equal(f.r.streaming,false);
});
