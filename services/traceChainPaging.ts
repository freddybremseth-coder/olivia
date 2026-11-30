const PAGE=100;
export async function paged(make:(from:number,to:number)=>PromiseLike<{data:any;error:any}>):Promise<Record<string,any>[]>{
 const rows:Record<string,any>[]=[];
 for(let from=0;;from+=PAGE){
  const {data,error}=await make(from,from+PAGE-1);
  if(error)throw error;
  if(!Array.isArray(data))throw new Error('Uventet svar fra sporbarhetsregisteret.');
  rows.push(...data);
  if(data.length<PAGE)return rows;
  if(from>=99900)throw new Error('Oppslaget er for stort. Avgrens til ett pakkelot; ingen fullstendighet kan bekreftes.');
 }
}
