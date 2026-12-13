import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const analytics = readFileSync('public/donaanna-analytics.js','utf8');
function simulate(url,referrer='',privacy=false,nav='navigate') {
  const events=[],listeners=[];
  const loc=new URL(url,'https://www.donaanna.com');
  const document={referrer,visibilityState:'visible',removeEventListener(){},
    addEventListener(type,fn){if(type==='click')listeners.push(fn)}};
  vm.runInNewContext(analytics,{URL,URLSearchParams,document,
    navigator:{globalPrivacyControl:privacy},window:{location:loc,performance:{getEntriesByType:()=>[{type:nav}]}},
    fetch:async (url,args)=>{if(url.endsWith('/donaanna-arrivals')) {
      assert.equal(args.credentials,'omit');assert.equal(args.referrerPolicy,'no-referrer');
      events.push(JSON.parse(args.body));
    } return {status:204}}
  });
  const click=href=>listeners[0]?.({isTrusted:true,target:{closest:()=>({href})}});
  return {events,click};
}
test('Instagram profile link measures an entry and first internal reading click without a post ID',()=>{
  const {events,click}=simulate('/fra-instagram?utm_source=instagram&utm_medium=organic&utm_content=visitor&email=private');
  click('https://www.pinosoecolife.com/magasin');
  click('https://www.donaanna.com/blogg/hvorfor-vi-valgte-biar?example=test');
  click('https://www.donaanna.com/blogg/dyrke-hvitlok-i-spania');
  assert.deepEqual(events,[
    {channel:'instagram',kind:'arrival',path:'/fra-instagram',content:''},
    {channel:'instagram',kind:'read',path:'/blogg/hvorfor-vi-valgte-biar',content:''}
  ]);
});
test('only an organic Facebook post code can be sent for verification',()=>{
  const id='camp_mrun_autopilot_donaanna_facebook_20261209_h20_0_facebook';
  assert.equal(simulate('/blogg?utm_source=facebook&utm_medium=organic&utm_content='+id).events[0].content,id);
  assert.equal(simulate('/blogg?utm_content=private','https://l.facebook.com/more').events[0].content,'');
  assert.equal(simulate('/','https://l.instagram.com/').events[0].channel,'instagram');
});
test('ignore internal, paid, unknown, private and reload traffic',()=>{
  for (const args of [['/'],['/?utm_source=facebook&utm_medium=paid'],['/?utm_source=instagram','https://www.donaanna.com/'],['/?utm_source=instagram','',true],['/?utm_source=facebook','',false,'reload'],['/olivia?utm_source=facebook']]) {
    assert.equal(simulate(...args).events.length,0);
  }
});
test('a social shortcut on the home page can lead to reading without a second arrival',()=>{
  const {events,click}=simulate('/fra-instagram?fra=forside#tema','https://www.donaanna.com/');
  click('https://www.donaanna.com/laer-a-smake-olivenolje');
  assert.deepEqual(events,[{channel:'instagram',kind:'read',path:'/laer-a-smake-olivenolje',content:''}]);
});
test('Instagram bio URLs and Facebook aliases count without passing click identifiers or a vote',()=>{
  const {events,click}=simulate('/brev?utm_source=ig&utm_medium=social&utm_content=link_in_bio&fbclid=private');
  click('https://www.donaanna.com/brev#stem');
  click('https://www.donaanna.com/livet-pa-landet#film');
  assert.deepEqual(events,[
    {channel:'instagram',kind:'arrival',path:'/brev',content:''},
    {channel:'instagram',kind:'read',path:'/livet-pa-landet',content:''}
  ]);
  assert.equal(simulate('/brev?utm_source=fb&utm_medium=social').events[0].channel,'facebook');
  assert.equal(simulate('/brev?utm_source=ig&utm_medium=paid').events.length,0);
  assert.equal(simulate('/brev?utm_source=ig','',true).events.length,0);
});
