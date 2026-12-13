import {supabase} from './supabaseClient';
import {downloadPrivateFieldMedia} from './privateFieldMediaData';
import {prepareConsentedReferenceImages} from './consentedPruningVision';
export async function prepareFarmReferenceVision(selected:{value:string;label:string}[],consented:boolean,initialBase64Length=0,expectedOwnerId?:string){
 if(consented!==true)throw Error('Godkjenn bruk av lagrede referansebilder.');
 const {data,error}=await supabase.auth.getUser();
 const ownerId=data.user?.id;
 if(error||!ownerId||(expectedOwnerId&&ownerId!==expectedOwnerId))throw Error('Innlogging må bekreftes før bildeanalyse.');
 const assertOwner=async()=>{const {data,error}=await supabase.auth.getUser();if(error||data.user?.id!==ownerId)throw Error('Innloggingen er endret.');};
 const images=await prepareConsentedReferenceImages(selected,consented,ownerId,downloadPrivateFieldMedia,assertOwner,initialBase64Length);
 return {images,assertOwner};
}
