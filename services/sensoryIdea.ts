export const aromas=['Sitron','Rosmarin','Hvitløk','Chili','Appelsin','Timian','Oregano','Fennikel','Basilikum','Pepper'];
export function describeIdea(data:unknown,choices:string[]){
 const v=data as {primary?:unknown;accent?:unknown;style?:unknown};
 if(!v || typeof v.primary!=='string'|| !choices.includes(v.primary)||!aromas.includes(v.primary))throw Error('Ugyldig hovedaroma');
 const a=v.accent;
 if(a!==null && (typeof a!=='string'||!choices.includes(a)||!aromas.includes(a)||a===v.primary))throw Error('Ugyldig biaroma');
 const notes=new Map([['duft','i duften når glasset åpnes'],['bit','i den første biten'],['slutt','i ettersmaken']]);
 const note=typeof v.style==='string'?notes.get(v.style):undefined;
 if(!note)throw Error('Ugyldig smaksstil');
 return 'Prøv et smaksuttrykk med '+v.primary.toLowerCase()+' '+note+(a?', med et svakt hint av '+a.toLowerCase():'')+'. Er smaken av oliven fortsatt tydelig?';
}
