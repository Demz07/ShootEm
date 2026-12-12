import {PixelCanvas,PaletteManager} from './engine.js';
import {makeRng,hashString} from '../rng.js';
const O='#171923', S='#252b3a', L='#b7c4d8', W='#e8f3f5';
const PALETTES={player:['#386b67','#6caa8a','#b4ddba','#42c8ff'],soldier:['#723c42','#b35b58','#e19b7a','#f5c451'],heavy:['#514a68','#827a9a','#b4aac4','#e74c3c'],fast:['#635344','#b78c4f','#e9c878','#e74c3c'],robot:['#475568','#8494a2','#c4d5d6','#82d65b']};
const specs={idle:[4,5,true],run:[8,12,true],jump:[2,5,false],fall:[2,5,true],crouch:[2,4,true],shoot:[3,14,false],reload:[5,8,false],damage:[2,10,false],death:[6,9,false]};
export const weaponNames=['assault_rifle','submachine_gun','shotgun','sniper','light_machine_gun','laser','plasma_gun','rocket_launcher','energy_cannon','pistol'];
const weaponData={assault_rifle:[26,'#839383','#f5c451'],submachine_gun:[20,'#778993','#42c8ff'],shotgun:[25,'#a17d5b','#f5c451'],sniper:[31,'#778a80','#e74c3c'],light_machine_gun:[30,'#83795c','#f5c451'],laser:[27,'#637f99','#42c8ff'],plasma_gun:[22,'#6c678a','#82d65b'],rocket_launcher:[30,'#667e67','#e74c3c'],energy_cannon:[30,'#7b7296','#42c8ff'],pistol:[14,'#89949d','#f5c451']};
const title=s=>s.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
export class WeaponGenerator {
 constructor(factory){this.factory=factory;}
 generate(type){const [len,base,accent]=weaponData[type]||weaponData.assault_rifle; const p=new PixelCanvas(36,16,this.factory); const energy=['laser','plasma_gun','energy_cannon'].includes(type); const rocket=type==='rocket_launcher';
  // stock, receiver, upper rail and muzzle, each bordered by dark pixels
  p.rect(1,6,8,5,O).rect(2,7,7,3,base).rect(3,8,3,1,L);
  p.rect(7,4,len-8,8,O).rect(8,5,len-10,5,base).rect(9,5,len-12,1,L).rect(9,9,len-12,1,S);
  p.rect(10,2,9,2,O).rect(12,2,5,1,L);
  p.rect(11,10,5,5,O).rect(12,11,3,3,base);
  if(type!=='pistol')p.rect(18,10,5,5,O).rect(19,10,3,4,energy?accent:S);
  p.rect(len-2,5,4,4,O).rect(len-1,6,3,2,accent);
  if(rocket){p.rect(7,3,20,9,O).rect(8,4,18,7,base).rect(9,5,14,1,L).rect(22,4,2,7,accent).rect(26,5,3,5,S);}
  if(type==='sniper')p.rect(12,0,9,3,O).rect(13,1,7,1,L);
  if(type==='shotgun')p.rect(18,11,8,2,O).rect(19,11,6,1,'#d4aa72');
  if(type==='light_machine_gun')p.rect(16,10,9,5,O).rect(17,11,7,3,'#b29c61');
  if(energy){p.rect(10,6,12,2,S).rect(11,6,9,1,accent).rect(17,3,4,2,accent);}
  if(type==='pistol')p.rect(1,4,7,8,'#00000000');
  return p.canvas;
 }
}
export class CharacterGenerator {
 constructor(factory,seed=42,palette={}){this.factory=factory;this.seed=seed;this.palette=palette;}
 frame(kind='player',state='idle',frame=0){if(kind==='drone')return this.drone(frame,state);if(kind==='boss')return this.boss(state,frame);
  const p=new PixelCanvas(48,48,this.factory), colors=this.palette[kind]||PALETTES[kind]||PALETTES.player, [dark,base,hi,visor]=colors; const variant=makeRng(this.seed ^ hashString(kind)).int(0,2);
  const run=state==='run', dead=state==='death', crouch=state==='crouch', jump=state==='jump', fall=state==='fall';
  const bob=state==='idle'?(frame===2?1:0):run?(frame%4===1?1:0):0; const dy=(crouch?5:0)+bob+(dead?Math.min(frame,4)*2:0);
  const stride=run?[0,3,5,3,0,-3,-5,-3][frame%8]:jump?3:fall?-2:0;
  const rx=(x,y,w,h,c)=>p.rect(x,y+dy,w,h,c);
  // Rear equipment and articulated legs with separate dark outlines.
  rx(8,17,7,14,O);rx(9,19,5,10,dark);rx(10,20,3,3,hi);
  const leg=(x,offset,back)=>{rx(x+offset,31,7,11,O);rx(x+offset+1,32,5,7,back?dark:base);rx(x+offset+1,36,5,2,hi);rx(x+offset-1,40,9,4,O);rx(x+offset,40,7,2,back?dark:base);};
  leg(16,-Math.round(stride/2),true);leg(23,Math.round(stride/2),false);
  // torso silhouette, belt, armor plates and shoulder pad
  rx(13,16,17,17,O);rx(14,17,15,14,base);rx(15,18,11,2,hi);rx(15,21,13,6,dark);rx(17,21,8,4,base);rx(19,22,4,1,hi);rx(24,23,2,2,['#f5c451','#42c8ff','#e74c3c'][variant]);rx(14,28,15,3,S);rx(17,28,3,2,'#f5c451');rx(23,28,3,2,hi);
  rx(11,18,8,8,O);rx(12,19,6,5,base);rx(13,19,4,1,hi);
  // helmet contour + visor, bevels and comms
  rx(14,4,15,2,O);rx(11,6,20,12,O);rx(13,5,15,2,base);rx(12,7,18,8,base);rx(14,7,13,1,hi);rx(20,9,11,5,O);rx(21,9,9,3,visor);rx(22,9,5,1,W);rx(13,11,4,5,dark);rx(13,12,2,3,hi);rx(19,15,9,3,dark);rx(23,16,5,1,hi);
  // weapon arm and gloved hand; attachment at (27,23)
  rx(15,23,6,8,O);rx(16,24,4,5,base);rx(19,27,9,5,O);rx(20,27,7,3,hi);rx(26,25,4,5,O);rx(27,26,3,3,dark);
  if(state==='shoot' && frame===0){rx(28,23,4,3,hi);} if(state==='reload'){rx(20,28,5,4,O);rx(21,29,3,2,hi);rx(24,31+frame%2,3,3,'#f5c451');} if(dead){rx(10,35,20,3,S);}
  if(kind==='robot'){rx(16,18,10,8,S);rx(17,19,8,1,hi);rx(19,21,4,3,visor);rx(13,7,2,2,visor);rx(16,32,2,7,hi);}
  if(kind==='heavy'){rx(9,17,8,9,O);rx(10,18,6,6,base);rx(11,18,4,2,hi);rx(26,18,7,8,O);rx(27,19,5,5,base);rx(15,20,13,6,dark);rx(16,21,11,1,hi);}
  if(kind==='fast'){rx(12,5,2,5,'#f5c451');rx(11,9,2,4,'#f5c451');}
  if(state==='damage'&&frame%2===0){p.ctx.globalCompositeOperation='source-atop';p.rect(0,0,48,48,'#fff');p.ctx.globalCompositeOperation='source-over';}
  if(dead && frame>=4){const fallen=new PixelCanvas(48,48,this.factory);fallen.ctx.translate(46,0);fallen.ctx.rotate(Math.PI/2);fallen.sprite(p.canvas,0,0);return fallen.canvas;}
  return p.canvas;
 }
 drone(f,state){const p=new PixelCanvas(48,48,this.factory);const b=f%2; p.rect(8,19+b,32,12,O).rect(11,17+b,26,13,'#435569').rect(13,18+b,22,2,L).rect(17,21+b,14,7,S).rect(21,22+b,7,4,'#e74c3c').rect(22,22+b,4,1,W).rect(5,16+b,9,3,O).rect(34,16+b,9,3,O).rect(2,14+b,14,2,f%2?'#42c8ff':L).rect(32,14+b,14,2,f%2?L:'#42c8ff').rect(12,30+b,5,4,O).rect(31,30+b,5,4,O);if(state==='shoot')p.rect(20,29+b,8,3,'#e74c3c');if(state==='damage'&&f%2===0){p.ctx.globalCompositeOperation='source-atop';p.rect(0,0,48,48,'#fff');p.ctx.globalCompositeOperation='source-over';}if(state==='death')p.rect(13+f,18+b,4+f,4,'#f5c451');return p.canvas;}
 boss(state,f){const p=new PixelCanvas(96,96,this.factory);p.rect(19,27,58,48,O).rect(22,30,52,42,'#4b5265').rect(25,32,46,3,'#a3abb4').rect(30,39,36,26,S).rect(33,42,30,19,'#6d7480').rect(41,46,14,10,O).rect(43,48,10,6,'#e74c3c').rect(45,48,6,2,'#f5c451');p.rect(31,13,34,20,O).rect(34,15,28,16,'#606c79').rect(39,19,18,7,O).rect(41,21,14,3,'#e74c3c');p.rect(9,34,15,31,O).rect(11,37,11,24,'#77838a').rect(72,34,15,31,O).rect(74,37,11,24,'#77838a');p.rect(21,70,21,20,O).rect(24,72,15,13,'#6b7480').rect(54,70,21,20,O).rect(57,72,15,13,'#6b7480').rect(17,86,26,7,O).rect(53,86,26,7,O);if(state==='shoot')p.rect(2,43,10+f*2,5,f%2?'#f5c451':'#e74c3c');if(state==='damage'&&f%2===0){p.ctx.globalCompositeOperation='source-atop';p.rect(0,0,96,96,'#fff');p.ctx.globalCompositeOperation='source-over';}if(state==='death'){p.rect(26+f*3,35+f*4,8,8,'#e74c3c').rect(28+f*3,37+f*4,4,4,'#f5c451');}return p.canvas;}
 animations(kind){const result={};for(const [name,[count,fps,loop]] of Object.entries(specs))result[name]={fps,loop,frames:Array.from({length:count},(_,i)=>this.frame(kind,name,i))};return result;}
}
export class ProjectileGenerator {
 constructor(factory){this.factory=factory;}
 generate(type,frame=0){const p=new PixelCanvas(32,32,this.factory), c=type.includes('plasma')?'#82d65b':type.includes('laser')?'#42c8ff':'#f5c451';if(['explosion','muzzle_flash','impact','energy_burst','smoke','destruction'].includes(type)){const r=3+frame*2; const col=type==='smoke'?'#596579':type==='energy_burst'?'#42c8ff':'#e74c3c';p.rect(16-r,14,2*r,4,col).rect(14,16-r,4,2*r,col).rect(16-r+2,16-r+2,Math.max(2,2*r-4),Math.max(2,2*r-4),c).rect(14,14,4,4,W);for(let i=0;i<4;i++){const x=([3,27,7,24][i]+frame*([1,-1,1,-1][i])),y=[6,8,25,24][i];p.rect(x,y,2,2,col);}return p.canvas;}
 if(type==='rocket'||type==='explosive'){p.rect(5,13,21,7,O).rect(8,14,15,5,'#8d9892').rect(23,15,5,3,'#e74c3c').rect(4,11,6,3,'#e74c3c').rect(4,19,6,3,'#e74c3c').rect(1,15,5,3,'#f5c451');}
 else if(type==='plasma_orb'){p.rect(10,9,12,14,O).rect(8,12,16,8,O).rect(10,11,12,10,c).rect(12,12,6,4,W);}
 else {p.rect(4,14,type==='laser_beam'?24:14,type==='heavy_projectile'?5:3,O).rect(5,15,type==='laser_beam'?22:13,type==='heavy_projectile'?3:1,c).rect(14,15,4,1,W);}return p.canvas;}
}
export class EnvironmentGenerator {
 constructor(factory,seed=42){this.factory=factory;this.seed=seed;}
 tile(type){const p=new PixelCanvas(32,32,this.factory),r=makeRng(hashString(type)^this.seed);if(type==='ground'||type==='stone_platform'){p.rect(0,0,32,32,'#252b3a').rect(0,0,32,5,type==='ground'?'#678978':'#89969a').rect(0,5,32,2,'#171923');for(let i=0;i<11;i++){let x=r.int(0,29),y=r.int(9,29);p.rect(x,y,r.int(2,5),2,i%2?'#596579':'#3e4b59');}p.rect(2,1,7,1,'#b7c4d8').rect(19,2,6,1,'#b7c4d8');}
 else if(type==='metal_platform'||type==='industrial_wall'){p.rect(0,0,32,32,'#303b4a').rect(0,0,32,2,'#91a2ab').rect(0,30,32,2,O).rect(0,2,2,28,O).rect(30,2,2,28,'#596579');for(let x=4;x<32;x+=8)p.rect(x,5,3,2,'#b7c4d8').rect(x,25,3,2,S);p.rect(3,11,26,2,S).rect(3,14,26,1,'#596579');}
 else if(type==='crate'||type==='breakable'){p.rect(2,2,28,28,O).rect(4,4,24,24,'#8e7654').rect(5,5,22,2,'#c6ad7d').rect(7,9,18,14,S).rect(9,11,14,10,'#b19a6b').rect(14,11,3,10,'#705b46').rect(5,26,22,2,'#5e5041');}
 else if(type==='barrel'){p.rect(7,3,18,26,O).rect(9,5,14,22,'#a95043').rect(11,6,3,19,'#e98262').rect(8,9,16,3,S).rect(8,22,16,3,S).rect(13,13,6,6,'#f5c451').rect(15,14,2,4,O);}
 else if(type==='ladder'){p.rect(6,0,4,32,'#89969a').rect(22,0,4,32,'#89969a');for(let y=3;y<32;y+=8)p.rect(8,y,16,3,'#b7c4d8').rect(8,y+2,16,1,S);}
 else if(type==='pipe'){p.rect(0,10,32,12,O).rect(0,12,32,8,'#728b8c').rect(0,12,32,2,L).rect(11,9,5,14,S).rect(12,10,3,12,'#a2b6ae');}
 else if(type==='machinery'){p.rect(2,2,28,28,O).rect(4,4,24,24,'#546a71').rect(6,6,20,2,L).rect(6,11,13,13,S).rect(8,13,9,2,'#42c8ff').rect(8,17,9,2,'#82d65b').rect(21,12,3,3,'#e74c3c').rect(21,18,3,3,'#f5c451');}
 else if(type==='elevator'){p.rect(3,0,26,32,O).rect(5,2,22,30,'#596579').rect(7,4,8,25,'#364653').rect(17,4,8,25,'#364653').rect(15,3,2,27,'#b7c4d8').rect(9,6,4,1,'#42c8ff').rect(19,6,4,1,'#42c8ff');}
 else if(type==='background'){p.rect(0,0,32,32,'#405c60').rect(0,24,32,8,'#283f46').rect(3,10,9,14,'#304a50').rect(16,3,12,21,'#304a50').rect(19,7,2,3,'#82a49c').rect(23,7,2,3,'#82a49c').rect(19,13,2,3,'#82a49c');}
 else if(type==='hazard'){p.rect(0,25,32,7,S);for(let x=0;x<32;x+=8)p.pattern(x,16,['...LL...','..LLLL..','.LLLLLL.','LLLLLLLL'],{L:'#e74c3c'});}
 else {p.rect(3,2,26,29,O).rect(5,4,22,25,'#455868').rect(7,6,18,2,L).rect(9,11,14,12,S).rect(11,13,10,8,'#42c8ff').rect(12,14,6,1,W).rect(8,26,16,2,'#f5c451');}return p.canvas;}
}
export {specs, title, weaponData};
