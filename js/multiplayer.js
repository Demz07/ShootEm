// WebRTC game transport. Public WebTorrent trackers only broker peer discovery;
// the creating browser simulates the match and validates received controls.
const APP_ID='shootem-pixel-frontier-v2';
const CODE_RE=/^[A-Z2-9]{6}$/;
export function createCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const bytes=new Uint8Array(6);crypto.getRandomValues(bytes);return [...bytes].map(n=>chars[n%chars.length]).join('');}
export function validCode(code){return CODE_RE.test(code);}
export class MultiplayerRoom {
 constructor({onPeer=()=>{},onLeave=()=>{},onWelcome=()=>{},onInput=()=>{},onSnapshot=()=>{},onError=()=>{}}={}){Object.assign(this,{onPeer,onLeave,onWelcome,onInput,onSnapshot,onError});this.peers=new Set();this.room=null;this.hostId=null;this.isHost=false;this.id=null;}
 async open(code,isHost,adapter){if(!validCode(code))throw new Error('Room code must be six letters or numbers 2–9.');const mod=adapter||await import('./vendor/trystero-torrent.js');this.id=mod.selfId;this.isHost=isHost;this.code=code;this.room=mod.joinRoom({appId:APP_ID},code.toLowerCase(),err=>this.onError(String(err?.message||err||'Connection failed')));
  const [send,get]=this.room.makeAction('game');this._send=send;
  get((msg,id)=>{if(!msg||typeof msg!=='object')return;
   if(msg.t==='hello'&&this.isHost){if(!this.peers.has(id))return;this.onPeer(id,msg);}
   else if(msg.t==='welcome'&&!this.isHost&&!this.hostId){this.hostId=id;this.onWelcome(id,msg);}
   else if(msg.t==='reject'&&!this.isHost&&!this.hostId)this.onError(String(msg.reason||'Room unavailable'));
   else if(msg.t==='input'&&this.isHost&&this.peers.has(id))this.onInput(id,msg.input);
   else if(msg.t==='snapshot'&&!this.isHost&&id===this.hostId)this.onSnapshot(msg.state);
  });
  this.room.onPeerJoin(id=>{this.peers.add(id);if(!this.isHost)this.send({t:'hello',...this.hello},id);});
  this.room.onPeerLeave(id=>{this.peers.delete(id);this.onLeave(id);if(id===this.hostId){this.hostId=null;this.onError('Host disconnected. Return to menu and join a new room.');}});
  return this;
 }
 send(message,id){if(!this._send)return;try{Promise.resolve(this._send(message,id)).catch(err=>console.warn('Peer send failed:',err));}catch(err){console.warn('Peer send failed:',err);}}
 close(){if(this.room)this.room.leave();this.room=null;this.peers.clear();this._send=null;this.hostId=null;}
}
