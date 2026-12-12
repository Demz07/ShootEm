// Integer-coordinate, transparent pixel renderer. No external artwork is used.
export class PaletteManager {
  constructor(overrides = {}) { Object.assign(this, { outline:'#171923', shadow:'#252b3a', mid:'#596579', light:'#b7c4d8', red:'#e74c3c', blue:'#42c8ff', green:'#82d65b', gold:'#f5c451', white:'#e8f3f5' }, overrides); }
}
export class PixelCanvas {
  constructor(width, height, factory = () => document.createElement('canvas')) {
    this.canvas = factory(); this.canvas.width=width; this.canvas.height=height;
    this.ctx=this.canvas.getContext('2d'); this.ctx.imageSmoothingEnabled=false;
  }
  rect(x,y,w,h,c) { this.ctx.fillStyle=c; this.ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h)); return this; }
  // Pixel clusters expressed as rows, with '.' transparent.
  pattern(x,y,rows,colors) { rows.forEach((row,dy)=>[...row].forEach((ch,dx)=>{if(colors[ch]) this.rect(x+dx,y+dy,1,1,colors[ch]);})); return this; }
  sprite(img,x,y,w=img.width,h=img.height){this.ctx.drawImage(img,Math.round(x),Math.round(y),w,h);return this;}
}
export class AnimationGenerator {
  constructor(animations, state='idle') {this.animations=animations;this.state=state;this.time=0;this.finished=false;this.onEvent=null;}
  set(state) {if(state!==this.state && this.animations[state]) {this.state=state;this.time=0;this.finished=false;}}
  update(dt) {const a=this.animations[this.state]; if(!a)return; const before=Math.floor(this.time*a.fps);this.time+=dt;let after=Math.floor(this.time*a.fps);if(!a.loop && after>=a.frames.length){after=a.frames.length-1;this.finished=true;} if(before!==after && this.onEvent)this.onEvent(this.state,after%a.frames.length);}
  get frame() {const a=this.animations[this.state];if(!a)return null;let i=Math.floor(this.time*a.fps);return a.frames[a.loop?i%a.frames.length:Math.min(i,a.frames.length-1)];}
}
