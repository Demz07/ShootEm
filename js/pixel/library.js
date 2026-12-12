import { CharacterGenerator,WeaponGenerator,ProjectileGenerator,EnvironmentGenerator,weaponNames,title } from './generators.js';
import { PixelCanvas } from './engine.js';
export class AssetLibrary {
 constructor(seed=42,factory,palettes={}){this.seed=seed;this.factory=factory;this.characters=new CharacterGenerator(factory,seed,palettes);this.weapons=new WeaponGenerator(factory);this.projectiles=new ProjectileGenerator(factory);this.environment=new EnvironmentGenerator(factory,seed);this.items=[];this.build();}
 add(path,category,name,frames,fps=8,loop=true){this.items.push({path,category,name,frames,fps,loop});}
 build(){for(const kind of ['player','soldier','heavy','fast','robot','drone','boss']){const a=this.characters.animations(kind);for(const [state,anim] of Object.entries(a)){const root=kind==='player'?'characters/player':`characters/enemies/${kind}`;this.add(`${root}/${state}`,kind==='player'?'Player':'Enemies',`${title(kind)} · ${title(state)}`,anim.frames,anim.fps,anim.loop);}}
 for(const name of weaponNames)this.add(`weapons/${name}`,'Weapons',title(name),[this.weapons.generate(name)]);
 for(const name of ['bullet','heavy_projectile','shotgun_pellet','laser_beam','plasma_orb','rocket','explosive'])this.add(`projectiles/${name}`,'Projectiles',title(name),[this.projectiles.generate(name)]);
 for(const name of ['explosion','muzzle_flash','impact','energy_burst','smoke','destruction'])this.add(`effects/${name}`,'Effects',title(name),Array.from({length:5},(_,i)=>this.projectiles.generate(name,i)),12,false);
 for(const name of ['ground','stone_platform','metal_platform','industrial_wall','crate','barrel','ladder','hazard','breakable','door','pipe','machinery','elevator','background'])this.add(`environment/${['ground','industrial_wall'].includes(name)?'tiles':['stone_platform','metal_platform'].includes(name)?'platforms':name==='background'?'backgrounds':'objects'}/${name}`,'Environment',title(name),[this.environment.tile(name)]);
 }
 get(path){return this.items.find(x=>x.path===path);}
 sheet(item){const w=item.frames[0].width,h=item.frames[0].height,p=new PixelCanvas(w*item.frames.length,h,this.factory);item.frames.forEach((frame,i)=>p.sprite(frame,i*w,0));return p.canvas;}
 metadata(){return {version:1,seed:this.seed,pixelScale:1,animations:this.items.map(i=>({name:i.name,path:i.path,frameWidth:i.frames[0].width,frameHeight:i.frames[0].height,frameCount:i.frames.length,fps:i.fps,loop:i.loop,sheet:`spritesheets/${i.path.replaceAll('/','_')}.png`}))};}
}
export class SpriteExporter {
 constructor(library){this.library=library;}
 async files(){const files=[];for(const item of this.library.items){for(let i=0;i<item.frames.length;i++)files.push([`${item.path}/${String(i).padStart(2,'0')}.png`,await this.png(item.frames[i])]);files.push([`spritesheets/${item.path.replaceAll('/','_')}.png`,await this.png(this.library.sheet(item))]);}files.push(['spritesheets/metadata.json',new TextEncoder().encode(JSON.stringify(this.library.metadata(),null,2))]);return files;}
 async png(canvas){if(canvas.toBuffer)return new Uint8Array(canvas.toBuffer('image/png'));return new Uint8Array(await (await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))).arrayBuffer());}
 // Store-only ZIP writer; no network dependency, portable in browsers.
 async download(){const data=await this.files();const zip=makeZip(data);const url=URL.createObjectURL(new Blob([zip],{type:'application/zip'}));const a=document.createElement('a');a.href=url;a.download=`shootem-assets-${this.library.seed}.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
}
function makeZip(files){let chunks=[],central=[],offset=0;const enc=new TextEncoder();const u16=n=>[n&255,(n>>>8)&255],u32=n=>[...u16(n),...u16(n>>>16)];for(const [path,bytes] of files){const name=enc.encode(path),crc=crc32(bytes);const header=new Uint8Array([0x50,0x4b,3,4,...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(bytes.length),...u32(bytes.length),...u16(name.length),...u16(0)]);chunks.push(header,name,bytes);const record=new Uint8Array([0x50,0x4b,1,2,...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(bytes.length),...u32(bytes.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)]);central.push(record,name);offset+=header.length+name.length+bytes.length;}const size=central.reduce((n,x)=>n+x.length,0);const end=new Uint8Array([0x50,0x4b,5,6,...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(size),...u32(offset),...u16(0)]);return new Blob([...chunks,...central,end]);}
function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^(-(crc&1)&0xedb88320);}return (crc^0xffffffff)>>>0;}
