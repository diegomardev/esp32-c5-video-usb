// SPDX-License-Identifier: GPL-3.0-only
import {VideoFrame} from './frame.mjs';
export function videoOptions(value={}){const o={frequency:5843,gain:34,pixels:128,standard:0,budget:400,...value};
 if(!Number.isInteger(o.frequency)||o.frequency<5345||o.frequency>5945||!Number.isInteger(o.gain)||o.gain<30||o.gain>45||![64,128,256].includes(o.pixels)||![0,1,2].includes(o.standard)||!Number.isInteger(o.budget)||o.budget<50||o.budget>850)throw Error('Invalid video settings');return o;
}
export class VideoReceiver{
 constructor({transport,canStart=()=>true,acquire=async()=>()=>{},onState=()=>{}}){Object.assign(this,{transport,canStart,acquire,onState});this.frame=new VideoFrame();this.state='disconnected';this.generation=0;this.errors=0;this.unsubscribe=transport.subscribe(m=>this.message(m));}
 change(state,error=null){this.state=state;this.onState({state,error});}
 message(m){if(m.kind==='lines'&&this.state==='receiving')this.frame.ingest(m);else if(m.kind==='error')this.errors++;else if(m.kind==='fault'||m.kind==='closed'){this.streaming=false;this.generation++;this.identified=false;this.release?.();this.release=null;this.change('disconnected',m.error??null);}else if(m.kind==='text'&&m.line.startsWith('END VFM ')){this.streaming=false;if(this.state==='receiving'){this.release?.();this.release=null;this.change('ready');}}}
 async identify(){
  let info;const deadline=performance.now()+8000;for(;;){try{info=await this.transport.command('INFO',l=>l.startsWith('C5SDR ')||l.startsWith('INFO '),500,{allowTimeout:true});break;}catch(error){if(!this.transport.connected||performance.now()>=deadline||!error.message.startsWith('USB response timeout:'))throw error;}}
  if(!info.startsWith('C5SDR '))throw Error('Firmware Laptimer: requiere firmware experimental de vídeo; no se ha cambiado la configuración.');
  const caps=await this.transport.command('CAPS',l=>l.startsWith('CAPS ')),tokens=new Set(caps.split(/\s+/).slice(1));
  if(!tokens.has('DEMODFM')||!tokens.has('PARLIO'))throw Error('Firmware sin DEMODFM/PARLIO');this.identified=true;this.change('ready');return {info,caps:[...tokens]};
 }
 async start(value){
  const options=videoOptions(value);if(!this.identified||this.state!=='ready'||!this.canStart())throw Error('Video unavailable while timing or USB is busy');
  const generation=++this.generation;this.change('starting');
  this.operation=(async()=>{try{this.release=await this.acquire();if(typeof this.release!=='function')throw Error('Radio lease unavailable');
   for(const command of [`FREQ ${options.frequency-2}`,`GAIN MANUAL ${options.gain}`,'VFMSRC 1']){if(generation!==this.generation)return;await this.transport.command(command);}
   if(generation!==this.generation)return;this.frame.reset();await this.transport.command(`VFM 2 2 ${options.pixels} ${options.standard} 0 1 ${options.budget}`,l=>l.startsWith('OK VFM '),8000);this.streaming=true;
   if(generation===this.generation)this.change('receiving');
  }catch(error){this.release?.();this.release=null;if(this.transport.connected)this.change('ready',error.message);throw error;}})();return this.operation;
 }
 async stop(){this.generation++;if(this.state==='disconnected')return;this.change('stopping');await this.operation?.catch(()=>{});
  try{if(this.streaming&&this.transport.connected)await this.transport.command('STOP',l=>l.startsWith('END VFM '),8000);}finally{this.streaming=false;this.release?.();this.release=null;if(this.transport.connected)this.change('ready');}
 }
 async destroy(){await this.stop();this.unsubscribe();}
}
