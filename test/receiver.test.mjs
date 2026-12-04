import test from 'node:test';
import assert from 'node:assert/strict';
import {VideoReceiver,videoOptions} from '../web/src/receiver.mjs';
function mock(info='C5SDR 6 burst 16380'){
 const sent=[],t={connected:true,subscribe(fn){this.listener=fn;return ()=>{};},async command(c){sent.push(c);if(c==='INFO')return info;if(c==='CAPS')return 'CAPS SPEC DEMODFM PARLIO VFMCOLOR';if(c.startsWith('VFM'))return 'OK VFM 20000000 2 128 0 0 1 400000 8192';if(c==='STOP')return 'END VFM 1 1 0 0 1 1 0 stop';return 'OK';}};return {t,sent};
}
test('detects existing Laptimer firmware using only INFO and refuses to retune it',async()=>{
 const {t,sent}=mock('INFO widscan58|esp32c5|1|0.3.4'),r=new VideoReceiver({transport:t});await assert.rejects(r.identify(),/Laptimer/);assert.deepEqual(sent,['INFO']);await assert.rejects(r.start(),/unavailable/);assert.equal(sent.length,1);
});
test('checks firmware capabilities before changing the radio',async()=>{
 const {t}=mock();t.command=async c=>c==='INFO'?'C5SDR 6 burst 16380':'CAPS SPEC';await assert.rejects(new VideoReceiver({transport:t}).identify(),/DEMODFM/);
});
test('reserves the radio, configures one channel without saving, and releases on stop',async()=>{
 const {t,sent}=mock();let reserved=0,released=0;const r=new VideoReceiver({transport:t,acquire:async()=>{reserved++;return ()=>released++;}});await r.identify();await r.start();assert.equal(r.state,'receiving');assert.equal(reserved,1);assert.ok(sent.includes('FREQ 5843'));assert.ok(sent.includes('GAIN MANUAL 34'));assert.ok(sent.includes('VFMSRC 1'));assert.ok(!sent.some(c=>/SAVE|FLASH|STORE|CFG/.test(c)));await r.stop();assert.equal(r.state,'ready');assert.equal(released,1);assert.equal(sent.at(-1),'STOP');
});
test('timing guard blocks video before acquiring or changing anything',async()=>{
 const {t,sent}=mock();const r=new VideoReceiver({transport:t,canStart:()=>false,acquire:async()=>{throw Error('must not acquire');}});await r.identify();await assert.rejects(r.start(),/timing/);assert.deepEqual(sent,['INFO','CAPS']);
});
test('cancelling startup stops after the current command and releases the radio',async()=>{
 const {t,sent}=mock();let releaseCommand,released=0;const original=t.command;t.command=c=>{if(c.startsWith('FREQ')){sent.push(c);return new Promise(resolve=>releaseCommand=resolve);}return original(c);};const r=new VideoReceiver({transport:t,acquire:async()=>()=>released++});await r.identify();const start=r.start();await new Promise(resolve=>setTimeout(resolve,0));const stop=r.stop();releaseCommand('OK');await Promise.all([start,stop]);assert.ok(!sent.some(c=>c.startsWith('VFM ')));assert.equal(released,1);assert.equal(r.state,'ready');
});
test('spontaneous end and disconnect free ownership without a stale stop request',async()=>{
 const {t,sent}=mock();let released=0;const r=new VideoReceiver({transport:t,acquire:async()=>()=>released++});await r.identify();await r.start();t.listener({kind:'text',line:'END VFM 1 1 0 0 1 1 0 stalled'});assert.equal(r.state,'ready');await r.stop();assert.equal(sent.filter(c=>c==='STOP').length,0);assert.equal(released,1);t.listener({kind:'closed'});assert.equal(r.state,'disconnected');assert.equal(r.identified,false);
});
test('settings are bounded and invalid inputs produce no USB commands',()=>{
 for(const value of [{frequency:6000},{gain:100},{pixels:512},{standard:3},{budget:900}])assert.throws(()=>videoOptions(value));
});

test('requests colour and twice the old USB budget by default, with no save commands',async()=>{
 const {t,sent}=mock(),r=new VideoReceiver({transport:t});await r.identify();await r.start();assert.ok(sent.includes('VFM 2 2 256 0 0 1 800 16 0 2'));assert.equal(r.frame.colorEnabled,true);
});
test('refuses colour before retuning when the firmware lacks VFMCOLOR; mono remains available',async()=>{
 const {t,sent}=mock(),original=t.command;t.command=c=>c==='CAPS'?Promise.resolve('CAPS DEMODFM PARLIO'):original(c);const r=new VideoReceiver({transport:t});await r.identify();await assert.rejects(r.start(),/VFMCOLOR/);assert.deepEqual(sent,['INFO']);await r.start({color:false});assert.ok(sent.includes('VFM 2 2 256 0 0 1 800'));assert.equal(r.frame.colorEnabled,false);
});

test('reads capture/sync/DC diagnostics only after stopping and never changes radio settings',async()=>{
 const {t,sent}=mock(),base=t.command;t.command=async c=>c.endsWith('?')?(sent.push(c),c==='DSTAT?'?'DSTAT vfm blocks 10':c==='PSTAT?'?'PSTAT lost 0':c==='DCCAL?'?'DCCAL after 0 0':c==='PCFG?'?'PCFG edge 0':'GAIN MANUAL 34'):base(c);
 const r=new VideoReceiver({transport:t});await r.identify();await r.start();const count=sent.length;await assert.rejects(r.diagnostics(),/Stop video/);assert.equal(sent.length,count);await r.stop();const before=sent.length,report=await r.diagnostics();assert.deepEqual(sent.slice(before),['DSTAT?','PSTAT?','DCCAL?','GAIN?','PCFG?']);assert.ok(report.includes('PSTAT lost 0'));
});

test('D32 mode is refused before retuning on old firmware',async()=>{
 const {t,sent}=mock(),r=new VideoReceiver({transport:t});await r.identify();const before=[...sent];await assert.rejects(r.start({capture:'d32'}),/D32/);assert.deepEqual(sent,before);
});
test('D32 capture and baseline explicitly select their matching volatile decoder mode',async()=>{
 const {t,sent}=mock(),base=t.command;t.command=async c=>c==='CAPS'?'CAPS DEMODFM PARLIO VFMCOLOR VBSD32':base(c);const r=new VideoReceiver({transport:t});await r.identify();await r.start({capture:'d32'});assert.ok(sent.includes('PVBS 1'));assert.ok(sent.includes('VFM 2 2 256 0 0 1 800 32 0 1'));await r.stop();await r.start();assert.ok(sent.includes('PVBS 0'));
});

test('new firmware assembles pictures on the ESP; heartbeats cannot erase the last good picture',async()=>{
 const {t,sent}=mock(),base=t.command;t.command=async c=>c==='CAPS'?'CAPS DEMODFM PARLIO VFMCOLOR VBSD32 VFRAMES':base(c);
 let at=100;const r=new VideoReceiver({transport:t,now:()=>at});await r.identify();await r.start({capture:'d32'});
 assert.ok(sent.includes('PVFRAME 1'));assert.ok(sent.includes('VFM 2 2 256 0 0 1 800 16 0 1'));
 const payload=new Uint8Array(120*(64+8)).fill(213,0,120*64);
 t.listener({kind:'picture',header:{seq:10,width:64,height:120,standard:2,segments:8,bytes:payload.length},payload});
 const good=r.frame.rgba(at).slice();at=500;
 t.listener({kind:'lines',header:{seq:11,lines:0,pixels:256,status:0,gap:0},payload:new Uint8Array()});
 assert.deepEqual(r.frame.rgba(at),good);assert.equal(r.frame.completeFrames,1);assert.equal(r.recoveries,0);
 at=2000;await r.checkSignal();assert.deepEqual(r.frame.rgba(at),good);assert.equal(r.frame.status(at).locked,false);
 assert.equal(r.frame.lastSeq,null);await r.stop();
});

test('diagnostics retain firmware identity and the final USB capture result',async()=>{
 const {t}=mock('C5SDR video-usb-0.3.0'),r=new VideoReceiver({transport:t});await r.identify();await r.start();
 t.listener({kind:'text',line:'END VFM 2 1 0 0 4 0 0 stop'});
 const original=t.command;t.command=async c=>({'DSTAT?':'DSTAT test','PSTAT?':'PSTAT test','DCCAL?':'DCCAL test','GAIN?':'GAIN MANUAL 34','PCFG?':'PCFG test'}[c]??original(c));
 const report=await r.diagnostics();assert.match(report,/FIRMWARE C5SDR video-usb-0.3.0/);assert.match(report,/USB END VFM 2 1 0 0 4 0 0 stop/);
});
