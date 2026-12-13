export const PRIVATE_FIELD_MEDIA_BUCKET='olivia-private-field-media';
const prefix='olivia-private-media:v1/';
const pattern=/^offline-v1\/[a-f0-9]{64}\/0[1-8]-[a-f0-9]{64}\.(jpg|png|webp|heic|heif)$/;
export function privateFieldMediaReference(path:string):string{
 if(!pattern.test(path))throw Error('Ugyldig privat bildereferanse.');
 return prefix+path;
}
export function parseFieldMediaReference(value:string):{kind:'private';path:string}|{kind:'legacy';url:string}|{kind:'invalid'}{
 if(value.startsWith(prefix)){
  const path=value.slice(prefix.length);
  return pattern.test(path)?{kind:'private',path}:{kind:'invalid'};
 }
 // Legacy farm image rows are URLs. Never reinterpret an unknown scheme as an object path.
 try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password&&u.hostname)return {kind:'legacy',url:value};}catch{}
 return {kind:'invalid'};
}
export function isPrivateFieldImage(blob:Blob){
 return blob.size>0&&blob.size<=10485760&&['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(blob.type);
}

/** Legacy vision payloads remain supported. Private references must never be treated as external URLs. */
export function canAutomaticallyReviewFieldImages(values:string[]){
 return values.every(value=>typeof value==='string'&&(value.startsWith('data:image/')||parseFieldMediaReference(value).kind==='legacy'));
}
