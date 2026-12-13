import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const analytics = readFileSync('public/donaanna-analytics.js', 'utf8');

test('Doña Anna tasting intent is a coarse next_step, never a fake delivered inquiry', () => {
  assert.match(analytics, /eventType: "next_step"/);
  assert.match(analytics, /target: productSlug \? "tasting_form_attempt_" \+ productSlug : "tasting_form_attempt"/);
  assert.ok(analytics.includes("form.querySelector('select#tasting-product')"));
  assert.ok(analytics.includes('Object.prototype.hasOwnProperty.call(productNames, selected)'));
  assert.doesNotMatch(analytics, /tasting_request_submitted/);
  assert.doesNotMatch(analytics, /tasting_request_delivered/);
  assert.doesNotMatch(analytics, /lead_created/);
  assert.match(analytics, /form\[data-testid="tasting-request-form"\]/);
});

test('privacy-minimal tracking never transmits visitor URL query or customer identity', () => {
  assert.match(analytics, /body: JSON.stringify\(\{/);
  assert.match(analytics, /discoverySource: discoverySource/);
  assert.doesNotMatch(analytics, /body:\s*JSON.stringify\(\{[^}]*email:/s);
  assert.doesNotMatch(analytics, /body:\s*JSON.stringify\(\{[^}]*utm_content:/s);
});

function harness(query='?product=verde-vivo'){
 const handlers=new Map(),requests=[],storage=new Map();
 const document={referrer:'',addEventListener:(event,fn)=>handlers.set(event,fn)};
 const window={location:new URL('https://www.donaanna.com/'+query),sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}};
 runInNewContext(analytics,{window,document,URL,URLSearchParams,fetch:(url,opts)=>{
  requests.push({url,body:JSON.parse(opts.body)});
  return Promise.resolve({status:204});
 }});
 return {handlers,requests};
}
test('records the actual selected coarse product rather than the incoming deep link',()=>{
 for(const [name,target] of [['Verde Vivo','verde-vivo'],['Verde Alto','verde-alto'],['Raíz Antigua','raiz-antigua'],['Cocina Viva','cocina-viva'],['Mesa · Gordal Noble (planlagt)','mesa-gordal-noble'],['',''],['__proto__',''],['private@example.com','']]){
  const {handlers,requests}=harness();
  const selectors=[];
  handlers.get('submit')({target:{matches:s=>s==='form[data-testid="tasting-request-form"]',querySelector:s=>{selectors.push(s);return {value:name}}}});
  assert.deepEqual(selectors,['select#tasting-product']);
  assert.equal(requests.length,1);
  assert.equal(requests[0].url,'https://realtyflow.chatgenius.pro/api/public/conversion-event');
  assert.deepEqual(requests[0].body,{eventType:'next_step',target:target?'tasting_form_attempt_'+target:'tasting_form_attempt',path:'/',discoverySource:null,landingPath:null});
 }
});
test('approved product deep links are tasting interest only, not delivered leads',()=>{
 const {handlers,requests}=harness('');
 const node={getAttribute:k=>k==='href'?'/?product=verde-alto#tasting':null};
 handlers.get('click')({target:{closest:()=>node}});
 assert.equal(requests.length,1);
 assert.equal(requests[0].body.eventType,'contact');
 assert.equal(requests[0].body.target,'tasting_interest');
 assert.equal(requests[0].body.path,'/');
});
