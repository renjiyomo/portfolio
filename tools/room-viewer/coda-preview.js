import {mount} from './avatar-preview.js';
import {createCoda} from './coda.js';

const panel=document.getElementById('coda-studio');
if (panel) mount(panel,{
  model:createCoda,
  description:'Coda, a round mint-green mascot with coral seed tufts, short flippers, and apricot paddle feet.',
  targetHeight:.60,
  labels:{Bowing:'Squishing'},
  palette:{light:[0xf1d8be,0xeed8b9],dark:[0x3c3530,0x4c4338]},
});
