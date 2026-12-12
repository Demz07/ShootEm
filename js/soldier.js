import {PixelCanvas,AnimationGenerator} from './pixel/engine.js';

// All colors and outlines are hand-placed pixel clusters. Each soldier uses a
// stable, selectable uniform, skin tone and headgear across every animation.
export const UNIFORMS=[
 {name:'FOREST',dark:'#354c36',base:'#68814a',light:'#b5c879'},
 {name:'DESERT',dark:'#634a31',base:'#ac8552',light:'#ead3a1'},
 {name:'NIGHT',dark:'#303d55',base:'#60768e',light:'#aabdd0'},
 {name:'CRIMSON',dark:'#663c3c',base:'#a95648',light:'#e7a185'},
 {name:'ARCTIC',dark:'#52656a',base:'#a4b8b1',light:'#e0ead3'},
 {name:'VIOLET',dark:'#50435f',base:'#816c8c',light:'#c7b3cf'}
];
export const SKINS=['#e7bd94','#c98c63','#9c644c','#714736'];
export const HEADS=['HELMET','BANDANA','CAP','GOGGLES'];
export function normalizeLook(value){return {uniform:Number.isInteger(value?.uniform)&&value.uniform>=0&&value.uniform<UNIFORMS.length?value.uniform:0,skin:Number.isInteger(value?.skin)&&value.skin>=0&&value.skin<SKINS.length?value.skin:0,head:Number.isInteger(value?.head)&&value.head>=0&&value.head<HEADS.length?value.head:0};}
export function randomLook(){const a=new Uint32Array(3);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(a);else for(let i=0;i<3;i++)a[i]=Math.random()*4294967296;return {uniform:a[0]%UNIFORMS.length,skin:a[1]%SKINS.length,head:a[2]%HEADS.length};}
const O='#182129',D='#28343a';
const states={idle:[4,5,true],run:[8,13,true],jump:[2,7,false],fall:[2,5,true],jet:[4,12,true],crouch:[2,5,true],shoot:[3,16,false],reload:[5,9,false],damage:[2,12,false],death:[6,9,false]};
export class SoldierGenerator{
 constructor(look,factory){this.look=normalizeLook(look);this.factory=factory;}
 frame(state='idle',f=0){const c=new PixelCanvas(48,48,this.factory),p=UNIFORMS[this.look.uniform],skin=SKINS[this.look.skin];const run=state==='run',dead=state==='death';const bob=state==='idle'?(f===2?1:0):run?([0,1,0,-1,0,1,0,-1][f%8]):0;const dy=(state==='crouch'?5:0)+bob+(dead?Math.min(f,3):0);const stride=run?[0,3,5,3,0,-3,-5,-3][f%8]:state==='jump'?3:state==='fall'?-3:state==='jet'?2:0;const r=(x,y,w,h,color)=>c.rect(x,y+dy,w,h,color);
 // Jet pack and antenna, behind the torso.
 r(7,18,8,15,O);r(8,19,6,12,p.dark);r(9,20,4,2,p.light);r(8,30,7,4,D);r(9,33,5,2,'#b5b9a0');r(8,15,2,4,O);
 // Two separately animated legs, kneepads and heavy boots.
 const leg=(x,off,back)=>{const lift=run&&((back&&stride<0)||(!back&&stride>0))?Math.ceil(Math.abs(stride)/2):0;r(x+off,30,7,11-lift,O);r(x+off+1,31,5,8-lift,back?p.dark:p.base);r(x+off+1,34,5,2,p.light);r(x+off+2,38-lift,4,2,D);r(x+off-1,40-lift,9,4,O);r(x+off,40-lift,7,2,back?p.dark:'#8c8b6c');r(x+off,42-lift,7,1,'#c9bb8c');};leg(16,-Math.round(stride/2),true);leg(23,Math.round(stride/2),false);
 // Tactical vest, utility pouches and shoulder patches.
 r(13,17,16,15,O);r(14,18,14,12,p.base);r(15,18,11,2,p.light);r(15,21,12,6,p.dark);r(17,22,8,3,p.base);r(19,22,4,1,p.light);r(14,28,15,3,D);r(16,28,3,3,'#c6b17b');r(22,28,3,3,'#c6b17b');r(26,25,3,4,O);r(27,25,2,3,p.light);
 r(10,18,8,8,O);r(11,19,6,5,p.base);r(12,19,4,1,p.light);r(12,21,3,2,'#e4ad58');
 // A human face remains visible below all four distinct head silhouettes.
 r(13,7,17,11,O);r(14,8,15,8,skin);r(16,8,12,1,'#f2ceaa');r(25,11,3,2,O);r(27,11,2,1,'#ede7d4');r(27,15,2,1,'#774d3e');r(13,13,3,4,p.dark);r(17,16,10,2,D);
 if(this.look.head===0){r(11,5,19,5,O);r(13,4,15,2,p.dark);r(12,6,17,3,p.base);r(14,6,11,1,p.light);r(25,7,6,2,p.dark);r(10,9,4,6,O);r(11,10,2,3,p.base);}
 if(this.look.head===1){r(12,5,18,4,O);r(13,5,16,3,'#554236');r(13,8,16,2,'#bd5e45');r(10,9,4,3,'#bd5e45');r(9,11,2,5,'#bd5e45');}
 if(this.look.head===2){r(12,5,17,4,O);r(14,4,13,2,p.dark);r(13,6,15,2,p.base);r(21,8,11,2,O);r(21,8,10,1,p.light);}
 if(this.look.head===3){r(12,5,18,4,O);r(13,5,16,3,p.dark);r(14,8,16,3,D);r(19,8,9,2,'#86d9dc');r(21,8,4,1,'#e9ffff');r(11,9,4,4,p.base);}
 // Weapon arm and glove; muzzle is anchored independently at the same hand.
 r(15,23,6,8,O);r(16,24,4,5,p.base);r(19,27,9,5,O);r(20,27,7,3,skin);r(26,25,4,5,O);r(27,26,3,3,p.dark);
 if(state==='jet'){r(11,32,4,2,'#f5b34f');r(12,34,2,2,'#ffee91');}if(state==='reload'){r(21,29,5,4,O);r(22,30,3,2,skin);r(24,33+f%2,3,2,'#f5c451');}if(state==='shoot'&&f===0)r(16,22,3,2,p.light);
 if(state==='damage'&&f%2===0){c.ctx.globalCompositeOperation='source-atop';c.rect(0,0,48,48,'#fff4d8');c.ctx.globalCompositeOperation='source-over';}
 if(dead&&f>=4){const fallen=new PixelCanvas(48,48,this.factory);fallen.ctx.translate(46,0);fallen.ctx.rotate(Math.PI/2);fallen.sprite(c.canvas,0,0);return fallen.canvas;}return c.canvas;}
 animations(){return Object.fromEntries(Object.entries(states).map(([name,[count,fps,loop]])=>[name,{fps,loop,frames:Array.from({length:count},(_,i)=>this.frame(name,i))}]));}
}
const animationCache=new Map();
export function soldierAnimations(look){const l=normalizeLook(look),key=`${l.uniform}:${l.skin}:${l.head}`;if(!animationCache.has(key))animationCache.set(key,new SoldierGenerator(l).animations());return animationCache.get(key);}
export function soldierAnimator(look){return new AnimationGenerator(soldierAnimations(look));}
