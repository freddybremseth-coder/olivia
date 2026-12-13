export function partitionFieldQueue<T extends {ownerId?:string}>(rows:T[],ownerId:string){
 return {own:rows.filter(r=>!!ownerId&&r.ownerId===ownerId),unassigned:rows.filter(r=>!r.ownerId).length};
}
export function committedLocalTransaction<T>(tx:IDBTransaction,close:()=>void,run:(ok:(value:T)=>void,fail:(reason?:unknown)=>void)=>void):Promise<T>{
 return new Promise<T>((resolve,reject)=>{
  let result:T,received=false,settled=false;
  const ok=(value:T)=>{result=value;received=true;};
  const fail=(reason?:unknown)=>{if(!settled){settled=true;close();reject(reason);}};
  tx.onabort=()=>fail(tx.error||new Error('Lokal feltkø ble avbrutt.'));
  tx.onerror=()=>fail(tx.error||new Error('Feil i lokal feltkø.'));
  tx.oncomplete=()=>{if(!settled){settled=true;close();if(received)resolve(result);else reject(new Error('Lokal lagring ikke bekreftet.'));}};
  try{run(ok,fail)}catch(error){try{tx.abort()}catch{}fail(error);}
 });
}
