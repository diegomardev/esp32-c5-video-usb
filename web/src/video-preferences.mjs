// SPDX-License-Identifier: GPL-3.0-only
import {videoOptions} from './receiver.mjs';
const key='c5-video-options-v1';
export function recommendedVideoOptions(capabilities=null){return videoOptions({capture:capabilities&&!capabilities.has('VBSD32')?'iq':'d32'});}
export function readVideoPreferences(storage){
 try{const saved=storage.getItem(key);return saved?videoOptions(JSON.parse(saved)):recommendedVideoOptions();}
 catch{return recommendedVideoOptions();}
}
export function saveVideoPreferences(storage,value){
 const options=videoOptions(value);
 try{storage.setItem(key,JSON.stringify(options));return true;}catch{return false;}
}
