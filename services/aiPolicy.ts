export const AI_MODE_KEY='olivia_optional_ai_mode_v1';
export type AiMode='auto'|'off'|'openai'|'claude'|'gemini';
export type AiProvider='openai'|'claude'|'gemini';
export function normalizeAiMode(value:unknown):AiMode{
 return value==='off'||value==='openai'||value==='claude'||value==='gemini'||value==='auto'?value:'auto';
}
let sessionMode:AiMode|undefined;
export function getAiMode():AiMode{
 try{return normalizeAiMode(typeof localStorage==='undefined'?sessionMode:localStorage.getItem(AI_MODE_KEY)??sessionMode)}
 catch{return sessionMode??'auto'}
}
export function setAiMode(mode:AiMode):boolean{
 sessionMode=normalizeAiMode(mode);
 try{localStorage.setItem(AI_MODE_KEY,sessionMode);return true}catch{return false}
}
export function providerOrder(mode:AiMode,preferClaude=false):AiProvider[]{
 if(mode==='off')return [];
 if(mode==='auto')return preferClaude?['claude','openai']:['openai','claude'];
 return [mode];
}
export function assertAiProvider(provider:AiProvider):void{
 const mode=getAiMode();
 if(!providerOrder(mode).includes(provider))throw Error(mode==='off'?'Valgfri AI er deaktivert i Innstillinger.':'AI-leverandøren er ikke aktivert i Innstillinger.');
}
