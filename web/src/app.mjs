// SPDX-License-Identifier: GPL-3.0-only
import {WebSerialTransport} from './transport.mjs';
import {selectEspPort} from './usb-port.mjs';
import {VideoReceiver} from './receiver.mjs';
import {VideoFrame} from './frame.mjs';
import {CanvasVideoView} from './renderer.mjs';
import {demoPackets} from './demo.mjs';
const $=s=>document.querySelector(s),transport=new WebSerialTransport(),renderer=new CanvasVideoView($('#video'));
let language=localStorage.getItem('video-language')??'es',theme=localStorage.getItem('video-theme')??'dark',demo=false,demoFrame=null,demoSeq=0,lastDemo=-Infinity,lastPaint=-Infinity,busy=false,error='';
const en={brand:'ANALOG VIDEO · USB',eyebrow:'FIRST STAGE · MONOCHROME VIEWER',title:'The picture, from the radio.',intro:'An independent PAL/NTSC video experiment over USB, designed for future Laptimer integration.',notice:'First real NTSC reception achieved with the experimental firmware. Picture quality and stability are still being tested. This website does not flash the board.',sync:'Sync',coverage:'Recent rows',lines:'Received lines',freshness:'The picture is assembled line by line. Rows older than two seconds are hidden so stale images are not mistaken for live video.',controlLabel:'RECEIVER',controlTitle:'One channel at a time.',channel:'Video channel',frequency:'Frequency · MHz',gain:'Gain',standard:'Standard',resolution:'Pixels per line',connect:'Connect ESP32-C5',start:'Start video',stop:'Stop',demo:'View demo',details:'Preparing the test',prepare:'Current Laptimer firmware does not transmit images. Compatible video firmware, a prior backup and a restoration plan are required. Turn on the VTX before starting video. If it was turned on afterwards, stop and start again to readjust the signal. Two websites cannot open the same USB port at once.',firmwareGuide:'Firmware guide ↗',integrationLabel:'READY FOR LAPTIMER',integrationTitle:'A reusable viewer.',integrationText:'Protocol, picture assembly, USB transport and rendering are separate. A future integration can share the interface and reserve the radio before starting video.',architecture:'View architecture ↗'};
const es={};document.querySelectorAll('[data-i18n]').forEach(e=>es[e.dataset.i18n]=e.textContent);
const t=(a,b)=>language==='en'?b:a;
function preferences(){document.documentElement.lang=language;document.documentElement.dataset.theme=theme;document.title=t('ESP32-C5 · Vídeo por USB','ESP32-C5 · USB video');for(const e of document.querySelectorAll('[data-i18n]'))e.textContent=(language==='en'?en:es)[e.dataset.i18n];$('#language').textContent=language==='en'?'ES':'EN';$('#language').setAttribute('aria-label',language==='en'?'Cambiar a español':'Switch to English');$('#theme').textContent=theme==='dark'?'☀':'☾';$('#theme').setAttribute('aria-label',t('Cambiar tema','Change theme'));$('#video').setAttribute('aria-label',t('Imagen de vídeo analógico','Analog video image'));renderState();}
const receiver=new VideoReceiver({transport,onState:({error:message})=>{if(message)error=message;renderState();}});
function renderState(){
 const active=receiver.state==='receiving',connected=transport.connected,transition=busy||['starting','stopping'].includes(receiver.state);
 $('#connect').textContent=connected?t('Desconectar ESP32-C5','Disconnect ESP32-C5'):t('Conectar ESP32-C5','Connect ESP32-C5');$('#connect').disabled=transition;
 $('#start').disabled=!connected||receiver.state!=='ready'||transition||demo;$('#stop').disabled=!active||transition;$('#demo').disabled=connected||transition;$('#demo').textContent=demo?t('Cerrar demostración','Close demo'):t('Ver demostración','View demo');
 for(const field of ['channel','frequency','gain','standard','pixels'])$('#'+field).disabled=active||transition||demo;
 $('#source').dataset.mode=demo?'demo':receiver.state;$('#source').textContent=demo?t('DEMOSTRACIÓN · SIN RF','DEMO · NO RF'):active?t('ESP32-C5 · USB','ESP32-C5 · USB'):connected?t('USB CONECTADO','USB CONNECTED'):t('SIN CONEXIÓN','DISCONNECTED');
 $('#demo-watermark').hidden=!demo;$('#demo-watermark').textContent=t('DEMOSTRACIÓN · SIN SEÑAL RF','DEMO · NO RF SIGNAL');
 const messages={disconnected:t('Sin conexión USB.','USB disconnected.'),ready:t('Firmware compatible. Listo para iniciar.','Compatible firmware. Ready to start.'),starting:t('Preparando captura de un canal…','Preparing single-channel capture…'),receiving:t('Recibiendo líneas de vídeo.','Receiving video lines.'),stopping:t('Deteniendo captura…','Stopping capture…')};
 $('#status').textContent=error||(demo?t('Patrón sintético. No mide ni recibe RF.','Synthetic pattern. No RF measurement or reception.'):messages[receiver.state]??'');
}
const bands=[['R',[5658,5695,5732,5769,5806,5843,5880,5917]],['A',[5865,5845,5825,5805,5785,5765,5745,5725]],['B',[5733,5752,5771,5790,5809,5828,5847,5866]],['E',[5705,5685,5665,5645,5885,5905,5925,5945]],['F',[5740,5760,5780,5800,5820,5840,5860,5880]],['L',[5362,5399,5436,5473,5510,5547,5584,5621]]];
$('#channel').innerHTML=bands.map(([band,fs])=>`<optgroup label="${band}">${fs.map((f,i)=>`<option value="${band}${i+1}" data-frequency="${f}" ${band==='R'&&i===5?'selected':''}>${band}${i+1} · ${f} MHz</option>`).join('')}</optgroup>`).join('')+'<option value="manual">Manual</option>';
$('#channel').addEventListener('change',()=>{const f=$('#channel').selectedOptions[0].dataset.frequency;if(f)$('#frequency').value=f;});$('#frequency').addEventListener('input',()=>$('#channel').value='manual');
$('#language').addEventListener('click',()=>{language=language==='es'?'en':'es';localStorage.setItem('video-language',language);preferences();});$('#theme').addEventListener('click',()=>{theme=theme==='dark'?'light':'dark';localStorage.setItem('video-theme',theme);preferences();});
$('#connect').addEventListener('click',async()=>{if(busy)return;if(demo){demo=false;demoFrame=null;renderer.clear();}busy=true;error='';renderState();try{
 if(transport.connected){await receiver.stop();await transport.close();}
 else{if(!navigator.serial)throw Error(t('Usa Chrome o Edge en HTTPS o localhost.','Use Chrome or Edge on HTTPS or localhost.'));const port=await selectEspPort(navigator.serial);await transport.open(port);await receiver.identify();}
 }catch(e){error=e.message;await transport.close();}finally{busy=false;renderState();}});
$('#start').addEventListener('click',async()=>{error='';try{await receiver.start({frequency:Number($('#frequency').value),gain:Number($('#gain').value),pixels:Number($('#pixels').value),standard:Number($('#standard').value)});}catch(e){error=e.message;}renderState();});
$('#stop').addEventListener('click',async()=>{try{await receiver.stop();}catch(e){error=e.message;}renderState();});
$('#demo').addEventListener('click',()=>{demo=!demo;error='';if(demo){demoFrame=new VideoFrame();demoSeq=0;lastDemo=-Infinity;}else renderer.clear();renderState();});
function paint(at){requestAnimationFrame(paint);if(document.hidden)return;
 if(demo&&at-lastDemo>=125){lastDemo=at;for(const packet of demoPackets(demoSeq++))demoFrame.ingest(packet,at);}
 if(at-lastPaint<100)return;lastPaint=at;const frame=demo?demoFrame:receiver.frame,state=frame.status(at),active=demo||receiver.state==='receiving';
 if(active)renderer.draw(frame,at);else renderer.clear();
 $('#format').textContent=active?`${state.standard} · ${state.width} × ${state.height} · B/N`:'PAL / NTSC · B/N';$('#sync').textContent=active?(state.locked?t('Estable','Locked'):t('Buscando','Searching')):'—';$('#coverage').textContent=active?Math.round(state.coverage*100)+'%':'0%';$('#lines').textContent=active?state.lines.toLocaleString(language):'0';$('#errors').textContent=String(transport.parser?.stats.crcErrors??0);
 $('#overlay').hidden=active&&state.locked&&state.coverage>0;
 $('#overlay-title').textContent=receiver.state==='receiving'?t('Buscando sincronismo','Searching for sync'):t('Esperando imagen','Waiting for picture');$('#overlay-note').textContent=receiver.state==='receiving'?t('No se muestra imagen sin líneas verificadas y sincronismo vertical.','No picture is shown without verified lines and vertical sync.'):t('Conecta un C5 con firmware compatible o abre la demostración.','Connect a C5 with compatible firmware or open the demo.');
}
preferences();requestAnimationFrame(paint);
