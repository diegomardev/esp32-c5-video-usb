import test from 'node:test';
import assert from 'node:assert/strict';
import {CanvasVideoView} from '../web/src/renderer.mjs';
test('retained complete pictures do not trigger repeated RGB conversions; a new picture or saturation change redraws',()=>{
 const previous=globalThis.ImageData;globalThis.ImageData=class{constructor(bytes,w,h){this.data=bytes;this.width=w;this.height=h;}};
 try{
  let draws=0,conversions=0;const context={putImageData(){draws++;},fillRect(){}};
  const canvas={width:64,height:120,getContext(){return context;}},view=new CanvasVideoView(canvas);
  const frame={width:64,height:120,wholePicture:{},saturation:1,rgba(){conversions++;return new Uint8ClampedArray(64*120*4);}};
  view.draw(frame,0);for(let t=16;t<5000;t+=16)view.draw(frame,t);assert.equal(conversions,1);assert.equal(draws,1);
  frame.wholePicture={};view.draw(frame,5001);assert.equal(draws,2);
  frame.saturation=.5;view.draw(frame,5002);assert.equal(draws,3);
  view.clear();view.draw(frame,5003);assert.equal(draws,4);
 }finally{if(previous===undefined)delete globalThis.ImageData;else globalThis.ImageData=previous;}
});
