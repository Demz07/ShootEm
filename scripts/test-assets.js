import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {AssetLibrary,SpriteExporter} from '../js/pixel/library.js';
import {AnimationGenerator} from '../js/pixel/engine.js';
const factory=()=>createCanvas(1,1);
const a=new AssetLibrary(42,factory),b=new AssetLibrary(42,factory),c=new AssetLibrary(43,factory);
assert.equal(a.items.length,100);assert.deepEqual(await new SpriteExporter(a).png(a.get('characters/player/run').frames[0]),await new SpriteExporter(b).png(b.get('characters/player/run').frames[0]));
assert.notDeepEqual(await new SpriteExporter(a).png(a.get('environment/tiles/ground').frames[0]),await new SpriteExporter(c).png(c.get('environment/tiles/ground').frames[0]));
for(const kind of ['player','soldier','heavy','fast','robot','drone','boss']){const prefix=kind==='player'?'characters/player':`characters/enemies/${kind}`;for(const state of ['idle','run','jump','fall','crouch','shoot','reload','damage','death']){const x=a.get(`${prefix}/${state}`);assert.ok(x,`${prefix}/${state}`);assert.ok(x.frames.every(f=>f.width===x.frames[0].width&&f.height===x.frames[0].height));}}
const anim=new AnimationGenerator({idle:{fps:2,loop:true,frames:[1,2]},shoot:{fps:2,loop:false,frames:[3,4]}});anim.update(.6);assert.equal(anim.frame,2);anim.set('shoot');anim.update(3);assert.equal(anim.frame,4);assert.equal(anim.finished,true);
const files=await new SpriteExporter(a).files();assert.equal(files.length,400);assert.ok(files.some(([path])=>path==='spritesheets/metadata.json'));
const png=await new SpriteExporter(a).png(a.get('characters/player/idle').frames[0]);assert.deepEqual([...png.slice(0,8)],[137,80,78,71,13,10,26,10]);
console.log('Asset determinism, frames, animations, metadata, PNGs and exports passed.');
