// SPDX-License-Identifier: GPL-3.0-only
import {videoOptions} from './receiver.mjs';
const key='c5-video-options-v1';
export function readVideoPreferences(storage){
 try{const saved=storage.getItem(key);return saved?videoOptions(JSON.parse(saved)):videoOptions();}
 catch{return videoOptions();}
}
export function saveVideoPreferences(storage,value){
 const options=videoOptions(value);
 try{storage.setItem(key,JSON.stringify(options));return true;}catch{return false;}
}
