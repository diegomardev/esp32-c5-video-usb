import assert from 'node:assert/strict';
import test from 'node:test';
import {selectEspPort} from '../web/src/usb-port.mjs';
const port=()=>({getInfo:()=>({usbVendorId:0x303a})});
test('reuses a unique Espressif port already authorised to this origin',async()=>{
 const p=port();assert.equal(await selectEspPort({getPorts:async()=>[p],requestPort:()=>{throw Error('unexpected permission prompt');}}),p);
});
test('requires a chooser for first use or several authorised boards',async()=>{
 for(const ports of [[],[port(),port()],[{getInfo:()=>({usbVendorId:123})}]]){
  let called=0;const p=port();assert.equal(await selectEspPort({getPorts:async()=>ports,requestPort:async filters=>{called++;assert.deepEqual(filters,{filters:[{usbVendorId:0x303a}]});return p;}}),p);assert.equal(called,1);
 }
});
