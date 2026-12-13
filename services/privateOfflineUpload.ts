import {privateFieldMediaReference,parseFieldMediaReference} from './privateFieldMediaReference';
export type OfflineMediaVersion=1|2;
export type OfflineMediaRoute='legacy-complete'|'public-v1'|'private-v2';
export function offlineMediaRoute(version:OfflineMediaVersion|undefined,previous:string[],imageCount:number):OfflineMediaRoute{
 if(!Number.isInteger(imageCount)||imageCount<0||imageCount>8||previous.length>imageCount)throw Error('Ugyldig bildehistorikk.');
 if(version===2)return 'private-v2';
 if(version===1)return 'public-v1';
 if(version!==undefined)throw Error('Ukjent opplastingsversjon.');
 if(!previous.length)return 'private-v2';
 if(previous.length!==imageCount||previous.some(ref=>parseFieldMediaReference(ref).kind!=='legacy'))throw Error('Eldre bildehistorikk er ufullstendig. Kontroller registreringen før synkronisering.');
 return 'legacy-complete';
}
export function privateOfflinePath(path:string){
 const prefix='agent-evidence/';
 if(!path.startsWith(prefix))throw Error('Ugyldig offline-bildesti.');
 const privatePath=path.slice(prefix.length);
 privateFieldMediaReference(privatePath);
 return privatePath;
}
export function privateOfflineReference(path:string){
 return privateFieldMediaReference(privateOfflinePath(path));
}
