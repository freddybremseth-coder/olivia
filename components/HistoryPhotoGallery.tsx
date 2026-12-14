import React from 'react';
import InternalFarmImage from './InternalFarmImage';
export default function HistoryPhotoGallery({title,references,empty,large=false}:{title:string;references?:string[];empty?:string;large?:boolean}){
 const photos=Array.isArray(references)?references.filter(value=>typeof value==='string'&&value.trim().length>0):[];
 return <section className="mt-3 space-y-2" aria-label={title}>
  <p className="text-xs font-bold text-slate-300">{title} · {photos.length} {photos.length===1?'bilde':'bilder'}</p>
  {!photos.length?<p className="text-xs text-slate-500">{empty||'Ingen bilder registrert.'}</p>:<div className={'grid gap-2 '+(large?'grid-cols-1 sm:grid-cols-2':'grid-cols-2 sm:grid-cols-3')}>
   {photos.map((reference,index)=><figure key={reference+'-'+index} className="overflow-hidden rounded-xl border border-white/10 bg-black/30">
    <InternalFarmImage reference={reference} alt={title+' '+(index+1)} className={large?'w-full h-56 object-contain':'w-full h-36 object-contain'}/>
    <figcaption className="px-2 py-1 text-[10px] text-slate-400">Bilde {index+1}</figcaption>
   </figure>)}
  </div>}
 </section>;
}
