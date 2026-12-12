import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {AssetLibrary,SpriteExporter} from '../js/pixel/library.js';
import {enforceArenaBounds} from '../js/arena.js';
import {SoldierGenerator,normalizeLook} from '../js/soldier.js';
import {AnimationGenerator} from '../js/pixel/engine.js';
const factory=()=>createCanvas(1,1);
const body={x:-20,y:-10,w:25,vx:-50,vy:-20};enforceArenaBounds(body,2700);assert.deepEqual(body,{x:0,y:8,w:25,vx:0,vy:0});body.x=2800;body.vx=40;enforceArenaBounds(body,2700);assert.equal(body.x,2675);assert.equal(body.vx,0);
const human=new SoldierGenerator({uniform:0,skin:0,head:0},factory),otherHuman=new SoldierGenerator({uniform:3,skin:2,head:1},factory);assert.notDeepEqual(human.frame('idle',0).toBuffer('image/png'),otherHuman.frame('idle',0).toBuffer('image/png'));assert.notDeepEqual(human.frame('run',1).toBuffer('image/png'),human.frame('run',3).toBuffer('image/png'));assert.equal(human.animations().jet.frames.length,4);assert.deepEqual(normalizeLook({uniform:999,skin:-1,head:8}),{uniform:0,skin:0,head:0});
const a=new AssetLibrary(42,factory),b=new AssetLibrary(42,factory),c=new AssetLibrary(43,factory);
assert.equal(a.items.length,100);assert.deepEqual(await new SpriteExporter(a).png(a.get('characters/player/run').frames[0]),await new SpriteExporter(b).png(b.get('characters/player/run').frames[0]));
assert.notDeepEqual(await new SpriteExporter(a).png(a.get('environment/tiles/ground').frames[0]),await new SpriteExporter(c).png(c.get('environment/tiles/ground').frames[0]));
for(const kind of ['player','soldier','heavy','fast','robot','drone','boss']){const prefix=kind==='player'?'characters/player':`characters/enemies/${kind}`;for(const state of ['idle','run','jump','fall','crouch','shoot','reload','damage','death']){const x=a.get(`${prefix}/${state}`);assert.ok(x,`${prefix}/${state}`);assert.ok(x.frames.every(f=>f.width===x.frames[0].width&&f.height===x.frames[0].height));}}
const anim=new AnimationGenerator({idle:{fps:2,loop:true,frames:[1,2]},shoot:{fps:2,loop:false,frames:[3,4]}});anim.update(.6);assert.equal(anim.frame,2);anim.set('shoot');anim.update(3);assert.equal(anim.frame,4);assert.equal(anim.finished,true);
const files=await new SpriteExporter(a).files();assert.equal(files.length,400);assert.ok(files.some(([path])=>path==='spritesheets/metadata.json'));
const png=await new SpriteExporter(a).png(a.get('characters/player/idle').frames[0]);assert.deepEqual([...png.slice(0,8)],[137,80,78,71,13,10,26,10]);
console.log('Asset determinism, frames, animations, metadata, PNGs and exports passed.');
