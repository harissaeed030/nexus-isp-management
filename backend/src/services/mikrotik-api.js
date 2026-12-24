import net from "node:net";
import tls from "node:tls";

function encodeLength(n){if(n<0x80)return Buffer.from([n]);if(n<0x4000)return Buffer.from([(n>>8)|0x80,n&255]);if(n<0x200000)return Buffer.from([(n>>16)|0xc0,(n>>8)&255,n&255]);if(n<0x10000000)return Buffer.from([(n>>24)|0xe0,(n>>16)&255,(n>>8)&255,n&255]);return Buffer.from([0xf0,(n>>24)&255,(n>>16)&255,(n>>8)&255,n&255]);}
function word(v){const b=Buffer.from(String(v));return Buffer.concat([encodeLength(b.length),b]);}
function sentence(words){return Buffer.concat([...words.map(word),Buffer.from([0])]);}
class RouterSocket {
 // One set of listeners for the socket's whole life, so an error on an idle connection
 // is recorded instead of crashing the process. Timers exist only while a read is waiting.
 constructor(socket,timeout,commandTimeout){
  this.commandTimeout=commandTimeout;this.socket=socket;this.timeout=timeout;this.buffer=Buffer.alloc(0);this.failure=null;this.waiter=null;
  socket.on("data",chunk=>{this.buffer=Buffer.concat([this.buffer,chunk]);this.waiter?.();});
  socket.on("error",error=>this.fail(error));
  socket.on("end",()=>this.fail(new Error("Router closed connection")));
  socket.on("close",()=>this.fail(new Error("Router closed connection")));
 }
 fail(error){this.failure??=error;this.socket.destroy();this.waiter?.();}
 async readWord(){while(true){if(this.buffer.length){const a=this.buffer[0];let n=0,h=1;if(a<0x80)n=a;else if((a&0xc0)===0x80){if(this.buffer.length<2){await this.more();continue;}n=((a&0x3f)<<8)|this.buffer[1];h=2;}else if((a&0xe0)===0xc0){if(this.buffer.length<3){await this.more();continue;}n=((a&0x1f)<<16)|(this.buffer[1]<<8)|this.buffer[2];h=3;}else if((a&0xf0)===0xe0){if(this.buffer.length<4){await this.more();continue;}n=((a&15)*0x1000000)+(this.buffer[1]<<16)+(this.buffer[2]<<8)+this.buffer[3];h=4;}else{if(this.buffer.length<5){await this.more();continue;}n=this.buffer.readUInt32BE(1);h=5;}if(this.buffer.length>=h+n){const out=this.buffer.subarray(h,h+n);this.buffer=this.buffer.subarray(h+n);return out.toString();}}await this.more();}}
 async more(){
  if(this.failure)throw this.failure;
  const size=this.buffer.length;
  await new Promise(resolve=>{
   const timer=setTimeout(()=>this.fail(new Error("Router operation timed out")),this.timeout);
   this.waiter=()=>{clearTimeout(timer);this.waiter=null;resolve();};
  });
  if(this.buffer.length===size&&this.failure)throw this.failure;
 }
 async readSentence(){const words=[];while(true){const w=await this.readWord();if(w==="")return words;words.push(w);}}
 async write(words){this.socket.write(sentence(words));}
 async command(words){
  if(this.failure)throw this.failure;
  await this.write(words);
  const rows=[];let trap=null;
  // The per-read timer restarts on every chunk, so cap the whole command as well.
  const deadline=setTimeout(()=>this.fail(new Error("Router command deadline exceeded")),this.commandTimeout);
  try{
   while(true){
    const s=await this.readSentence();
    const message=()=>s.find(x=>x.startsWith("=message="))?.slice(9)||"RouterOS command failed";
    if(s[0]==="!re"){const row={};for(const x of s.slice(1)){if(x.startsWith("=")){const i=x.indexOf("=",1);if(i>0)row[x.slice(1,i)]=x.slice(i+1);}}rows.push(row);}
    // RouterOS follows !trap with !done: read it so the next command starts clean.
    else if(s[0]==="!trap")trap??=new Error(message());
    else if(s[0]==="!fatal"){const error=new Error(s[1]?.startsWith("=")?message():s[1]||"RouterOS command failed");this.fail(error);throw error;}
    else if(s[0]==="!done"){if(trap)throw trap;return rows;}
   }
  }catch(error){throw trap||error;}
  finally{clearTimeout(deadline);}
 }
 close(){this.fail(new Error("Router connection closed"));}
}
export class MikroTikApi {
 constructor({host,port=8729,username,password,timeout=8000,tlsOptions={},secure=port!==8728,commandTimeout=30000}){this.config={host,port,username,password,timeout,tlsOptions,secure,commandTimeout};}
 async connect(){this.close();const c=this.config,socket=!c.secure?net.connect({host:c.host,port:c.port}):tls.connect({host:c.host,port:c.port,servername:net.isIP(c.host)?undefined:c.host,...c.tlsOptions});const eventName=c.secure?"secureConnect":"connect";await new Promise((resolve,reject)=>{const cleanup=()=>{clearTimeout(timer);socket.off(eventName,onConnect);socket.off("error",onError);};const onConnect=()=>{cleanup();resolve();};const onError=error=>{cleanup();reject(error);};const timer=setTimeout(()=>{cleanup();socket.destroy();reject(new Error("Router connection timed out"));},c.timeout);socket.once(eventName,onConnect);socket.once("error",onError);});this.client=new RouterSocket(socket,c.timeout,c.commandTimeout);try{await this.client.command(["/login","=name="+c.username,"=password="+c.password]);return this;}catch(error){this.close();throw error;}}
 async command(path,params={}){if(!this.client)throw new Error("Router is not connected");const words=[path,...Object.entries(params).map(([k,v])=>"="+k+"="+String(v))];return this.client.command(words);}
 async test(){if(!this.client)await this.connect();const rows=await this.command("/system/resource/print");return {identity:(await this.command("/system/identity/print"))[0]?.name||"MikroTik",version:rows[0]?.version||"unknown",board:rows[0]?.board_name||"unknown"};}
 close(){this.client?.close();this.client=null;}
}
export function createMikroTikAdapter(config){return new MikroTikApi(config);}
export const safeRouterError=e=>{const message=String(e?.message||"Router operation failed");return message.replace(/(password|passphrase|secret|token)=[^\s]+/gi,"$1=[REDACTED]").slice(0,240);};