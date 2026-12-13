import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const script=readFileSync('public/donaanna-letter.js','utf8');
function start(){
  const nodes={},calls=[];
  let code=204,handler;
  const root={querySelector(q){return nodes[q]??={hidden:true,focus(){}}}};
  const fields={address:{value:'trial@example.invalid'},consent:{checked:false},website:{value:''},pin:{focus(){}}};
  const form=Object.assign(root.querySelector('form'),{elements:fields,reset(){},addEventListener(_,fn){handler=fn}});
  const fetch=async (url,options)=>{calls.push(options);return {status:code}};
  vm.runInNewContext(script,{document:{querySelector:()=>root},window:{fetch},fetch,AbortController,setTimeout,clearTimeout});
  return {form,fields,calls,submit:async(status=204)=>{code=status;await handler({preventDefault(){}})}};
}
test('consent is explicit and the request excludes votes and tracking',async()=>{
 const p=start();await p.submit();assert.equal(p.calls.length,0);
 p.fields.consent.checked=true;await p.submit();
 assert.deepEqual(JSON.parse(p.calls[0].body),{email:'trial@example.invalid',consent:true});
 assert.equal(p.calls[0].referrerPolicy,'no-referrer');
 assert.equal(p.form.hidden,false);
 p.fields.pin.value='01234567';await p.submit(422);assert.equal(p.form.hidden,false);
 await p.submit();assert.equal(JSON.parse(p.calls[2].body).code,'01234567');assert.equal(p.form.hidden,true);
});
test('service failure never registers as a successful subscription',async()=>{
 const p=start();p.fields.consent.checked=true;await p.submit(503);
 assert.equal(p.fields.address.readOnly,false);assert.equal(p.form.hidden,false);
});
