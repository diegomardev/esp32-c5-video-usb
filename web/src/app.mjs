// SPDX-License-Identifier: GPL-3.0-only
import {mountVideoViewer} from './viewer.mjs';
import {FlasherView} from './flasher-view.mjs';
let viewer;
const updateFlasher=()=>{if(viewer)document.querySelector('#flash-video').disabled=viewer.isBusy();};
viewer=mountVideoViewer({onState:updateFlasher});
const flasher=new FlasherView({language:viewer.language,appBusy:viewer.isBusy,
 notify:viewer.setError,getPort:()=>viewer.transport.port,disconnectApp:viewer.disconnect,
 onBusy:viewer.setBusy,onReconnect:async port=>{viewer.setBusy(true);viewer.setError('');try{await viewer.connectPort(port);}catch(e){viewer.setError(e.message);await viewer.disconnect();}finally{viewer.setBusy(false);}}
});
document.querySelector('#flash-video').addEventListener('click',()=>flasher.open());
updateFlasher();
