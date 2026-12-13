import {useLayoutEffect,useRef} from 'react';
export type DraftState={dirty:boolean;busy:boolean;uncertain:boolean};
export function investmentLeaveDecision(states:DraftState[]):'block'|'confirm'|'allow'{
 return states.some(s=>s.busy||s.uncertain)?'block':states.some(s=>s.dirty)?'confirm':'allow';
}
// Only in-memory flags, never draft content or identifiers.
const guards=new Map<symbol,DraftState>();
export function guardInvestmentNavigation(){
 const decision=investmentLeaveDecision([...guards.values()]);
 if(decision==='block'){window.alert('Lagring pågår eller er ikke bekreftet. Vent til den er avklart, eller bruk «Avslutt uavklart forsøk» før du bytter arbeidsflate.');return false;}
 return decision==='allow'||window.confirm('Du har en ulagret prosjektregistrering, måling eller erfaring. Vil du forlate arbeidsflaten uten å lagre?');
}
export function useInvestmentDraftGuard(dirty:boolean,busy:boolean,uncertain:boolean){
 const key=useRef(Symbol('investment-draft'));
 useLayoutEffect(()=>{
  const id=key.current;
  guards.set(id,{dirty,busy,uncertain});
  const beforeUnload=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  if(dirty||busy||uncertain)window.addEventListener('beforeunload',beforeUnload);
  return()=>{guards.delete(id);window.removeEventListener('beforeunload',beforeUnload)};
 },[dirty,busy,uncertain]);
}
export function assertInvestmentOnline(online=typeof navigator==='undefined'||navigator.onLine!==false){
 if(!online)throw Error('Ingen nettforbindelse. Registreringen er fortsatt i denne åpne arbeidsflaten. Koble til nettet og prøv igjen; ingenting sendes automatisk.');
}
