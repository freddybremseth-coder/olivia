// Same-tab coordination only. Does not grant authorization or encrypt local records.
export function createFieldSessionGate(){
 let activities=0,logout=false;
 return {
  beginActivity(){
   if(logout)throw Error('Utlogging pågår. Ingen ny feltregistrering eller synkronisering startet.');
   activities++;let released=false;
   return ()=>{if(!released){released=true;activities--;}};
  },
  beginLogout(){
   if(logout||activities>0)return null;
   logout=true;let released=false;
   return ()=>{if(!released){released=true;logout=false;}};
  },
 };
}
export const fieldSessionGate=createFieldSessionGate();
export function fieldLogoutMessage(pending:number|null,unassigned:number|null){
 if(pending===null||unassigned===null)return 'Lokal feltkø kunne ikke kontrolleres. Usynkroniserte poster kan finnes på denne enheten. De slettes ikke ved utlogging. Vil du logge ut likevel?';
 if(pending>0||unassigned>0)return pending+' feltposter for din konto og '+unassigned+' eldre poster uten bekreftet eier finnes lokalt. De slettes ikke ved utlogging. Vil du logge ut likevel?';
 return null;
}
