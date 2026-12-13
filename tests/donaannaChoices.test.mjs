import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const script=readFileSync('public/donaanna-choices.js','utf8');
function page(statusCode=204,id='',sessionStorage) {
  const tips=['harvest','mill','taste'].map(topic=>({dataset:{tip:topic},hidden:true}));
  let calls=[],handler;
  const message={textContent:'',focus(){}};
  const form={elements:Object.assign([{},{}],{topic:{value:'mill'}}),hidden:true,addEventListener(_,fn){handler=fn}};
  const root={id,querySelector:q=>q==='form'?form:q==='[role="status"]'?message:null,querySelectorAll:()=>tips};
  const fetch=async (url,options)=>{calls.push({url,options});return {status:statusCode}};
  vm.runInNewContext(script,{document:{querySelector:()=>root},window:{fetch,sessionStorage},fetch,AbortController,setTimeout,clearTimeout});
  return {form,message,calls,tips,send:()=>handler({preventDefault(){}})};
}
test('only an explicit response sends a topic, never a full URL or identity',async()=>{
  const p=page();assert.equal(p.calls.length,0);assert.equal(p.form.hidden,false);
  await Promise.all([p.send(),p.send()]);await p.send();
  assert.equal(p.calls.length,1);
  const {url,options}=p.calls[0];
  assert.equal(url,'https://realtyflow.chatgenius.pro/api/public/donaanna-topic');
  assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
  assert.deepEqual(JSON.parse(options.body),{topic:'mill'});
  assert.equal(p.form.hidden,true);
  assert.match(p.message.textContent,/Takk/);
  assert.deepEqual(p.tips.map(x=>x.hidden),[true,false,true]);
});
test('unknown topic blocked, failure offers reading without claiming a vote',async()=>{
  const p=page(503);p.form.elements.topic.value='other';await p.send();assert.equal(p.calls.length,0);
  p.form.elements.topic.value='taste';await p.send();
  assert.equal(p.form.hidden,false);assert.equal(p.form.elements[0].disabled,false);
  assert.match(p.message.textContent,/ikke bekreftet/);
  assert.deepEqual(p.tips.map(x=>x.hidden),[true,true,false]);
});
test('journal, articles and guides share invitation and community links',()=>{
  const shared=readFileSync('data/publicEditorial.ts','utf8');
  for(const name of ['article','evergreen','social-feed']) {
    const source=readFileSync('api/public-'+name+'.ts','utf8');
    assert.match(source,/storyChoice\(/);assert.match(source,/choiceAssets/);
  }
  for(const href of ['instagram.com/dona_anna_olives/','facebook.com/groups/1837377830741494','/blogg/fra-oliven-til-olje-pa-mollen','/laer-a-smake-olivenolje','/tidlig-hostet-olivenolje']) assert(shared.includes(href));
});
test('flavours stay separate, confirm only on success and suppress tab repeats',async()=>{
  for (const topic of ['sitron','rosmarin','hvitlok','chili']){
    const data=new Map();
    const tab={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
    const p=page(204,'stem',tab);
    await p.send(); assert.equal(p.calls.length,0);
    p.form.elements.topic.value=topic;
    await Promise.all([p.send(),p.send()]);
    assert.equal(p.calls.length,1);
    assert.deepEqual(JSON.parse(p.calls[0].options.body),{topic});
    assert.match(p.message.textContent,/registrert/);
    const again=page(204,'stem',tab);
    assert.equal(again.form.hidden,true);
    const failed=page(429,'stem');
    failed.form.elements.topic.value=topic;
    await failed.send();
    assert.equal(failed.form.hidden,false);
    assert.match(failed.message.textContent,/ikke bekreftet/);
  }
});
test('the panel shows a tip and real counts after five votes, independently of confirmation',async()=>{
  for (const [code,tally,visible] of [[200,{sitron:3,chili:2},true],[200,{},false],[503,null,false]]) {
    let handler;
    const calls=[];
    const values=[0,1,2,3].map(()=>({hidden:true,meter:{},n:{},querySelector(q){return q==='meter'?this.meter:this.n}}));
    const summary={},box={hidden:true,querySelector(q){return q==='[data-tally-summary]'?summary:values[Number(q.match(/[0-3]/)[0])]}};
    const message={focus(){}},note={hidden:true};
    const form={elements:Object.assign([{}],{topic:{value:'sitron'}}),hidden:true,addEventListener(_,fn){handler=fn}};
    const root={id:'stem',querySelector:q=>({form,'[data-tally]':box,'[data-taste-note]':note}[q]||message),querySelectorAll:()=>[]};
    const fetch=async (url,options)=>{
      calls.push(options);return options.method==='POST'?{status:204}:{status:code,json:async()=>tally};
    };
    vm.runInNewContext(script,{document:{querySelector:()=>root},window:{fetch},fetch,AbortController,setTimeout,clearTimeout});
    assert.equal(calls.length,0);
    await handler({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));
    assert.equal(calls.length,2);
    assert.equal(calls[1].body,undefined);
    assert.equal(calls[1].credentials,'omit');
    assert.match(message.textContent,/registrert/);
    assert.match(note.textContent,/sitronskall/);
    assert.equal(!values[0].hidden,visible);
    if(visible) {
      assert.deepEqual(values.map(v=>v.n.textContent),['3','0','0','2']);
      assert.equal(values[0].meter.value,0.6);
    }else if(code===200) assert.match(summary.textContent,/fem stemmer/);
    else assert.equal(box.hidden,true);
  }
});
