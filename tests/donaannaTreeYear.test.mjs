import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';

function moduleUrl(name, imports={}) {
  let src = readFileSync(name+'.ts','utf8');
  for (const [file,url] of Object.entries(imports)) src = src.replaceAll("'"+file+".js'", "'"+url+"'");
  return 'data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(src)).toString('base64');
}
const photos = moduleUrl('data/estatePhotos');
const tree = moduleUrl('data/treeYear',{'./estatePhotos':photos});
const editorial = moduleUrl('data/publicEditorial',{'./estatePhotos':photos,'./treeYear':tree});
const {default:handler} = await import(moduleUrl('api/public-social-feed',{
  '../data/estatePhotos':photos,'../data/publicEditorial':editorial,'../data/treeYear':tree
}));

test('year page limits reading links to published farm stories and survives unavailable data',async t=>{
  const env = {...process.env};
  t.after(()=>{process.env=env;});
  process.env.SUPABASE_URL='https://test.invalid';
  process.env.VITE_SUPABASE_ANON_KEY='test';
  const live={slug:'ett-tre-i-biar',brand_id:'donaanna',destination_id:'blogg',status:'published',
    title:'Biar <test>',published_at:'2026-01-01T00:00:00Z'};
  const rows=[live,live,...[
    {slug:'changlot-real-i-biar',status:'draft'}, {slug:'hul-stamme-i-biar',published_at:'2999-01-01T00:00:00Z'},
    {slug:'fire-bilder-fra-samme-sted',brand_id:'other'}, {slug:'olivenaret-i-biar',published_at:null},
    {slug:'other'}
  ].map(item=>({...live,title:'hidden-title',...item}))];
  const request = t.mock.method(global,'fetch',async()=>({ok:true,json:async()=>rows}));
  async function render(){
    let html;
    await handler({query:{via:'oliventreet'}},{writeHead(n){assert.equal(n,200);},end(data){html=data;}});
    assert.equal(html.match(/<dt>/g).length,12);
    assert.equal(html.match(/class="year-season"/g).length,4);
    return html;
  }
  const html=await render();
  const url=request.mock.calls[0].arguments[0];
  assert.equal(url.searchParams.get('status'),'eq.published');
  assert.match(url.searchParams.get('published_at'),/^lte\./);
  assert.equal(html.match(/href="\/blogg\/ett-tre-i-biar"/g).length,1);
  assert.match(html,/Biar &lt;test&gt;/);
  assert.doesNotMatch(html,/hidden-title/);
  request.mock.mockImplementation(async()=>{throw Error('offline');});
  assert.match(await render(),/Se alle artiklene fra gården/);
});

test('print opens all seasons and restores exactly the previous selections',()=>{
  const states=[true,false,true,false], sections=states.map(open=>({open}));
  const callbacks={},listen=(name,action)=>{callbacks[name]=action;};
  const button={hidden:true,addEventListener:listen};
  vm.runInNewContext(readFileSync('public/donaanna-tree.js','utf8'),{
    document:{querySelector:()=>button,querySelectorAll:()=>sections},
    window:{addEventListener:listen, print(){callbacks.beforeprint();assert(sections.every(s=>s.open));callbacks.afterprint();}}
  });
  assert.equal(button.hidden,false);
  callbacks.click();
  assert.deepEqual(sections.map(s=>s.open),states);
});

test('printable project card is available and the name invitation opens an unsent email',async()=>{
  const {yearFeature}=await import(tree);
  const html=yearFeature('');
  const file=html.match(/class="year-download" href="([^"]+)"/)?.[1];
  assert.equal(file,'/donaanna/trekort-2027.pdf');
  const bytes=readFileSync('public'+file);
  assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
  assert.match(bytes.toString('latin1'),/\/AcroForm/);
  assert.match(html,/id="navn"/);
  assert.match(html,/href="mailto:info@donaanna\.com\?subject=/);
});

test('Doña Anna tree project fits small phones, tablets and desktop in Chrome',async t=>{
  const {execFileSync}=await import('node:child_process');
  const {mkdtempSync,writeFileSync,rmSync,existsSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const {pathToFileURL}=await import('node:url');
  const chrome='/usr/bin/google-chrome';
  if(!existsSync(chrome) && !process.env.GITHUB_ACTIONS)return t.skip('Requires Chrome on Linux');
  const dir=mkdtempSync(join(tmpdir(),'donaanna-tree-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  t.mock.method(global,'fetch',async()=>({ok:false}));
  let html;
  await handler({query:{via:'oliventreet'}},{writeHead(){},end(s){html=s;}});
  // Exercise the real responsive styles with local assets only, without telemetry.
  html=html.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,tag=>{
    const css=tag.match(/href="\/(donaanna-[a-z-]+\.css)(?:\?v=\d+)?"/)?.[1];
    return css?'<style>'+readFileSync('public/'+css,'utf8')+'</style>':'';
  }).replace(/<img [^>]+>/g,tag=>tag.replace('src="/','src="'+pathToFileURL(join(process.cwd(),'public')).href+'/'));
  const widths=[320,390,768,1440];
  const markup=html.replaceAll('&','&amp;').replaceAll('"','&quot;');
  const frames=widths.map(width=>'<iframe width="'+width+'" height="900" srcdoc="'+markup+'"></iframe>').join('');
  const probe=`<script>window.onload=()=>{
    const result=Array.from(document.querySelectorAll('iframe'),frame=>{
      const doc=frame.contentDocument;
      doc.querySelectorAll('main details').forEach(section=>section.open=true);
      doc.querySelectorAll('form,button.year-print').forEach(el=>el.hidden=false);
      const root=doc.documentElement;
      const btn=doc.querySelector('.year-download').getBoundingClientRect();
      return [Number(frame.width),root.scrollWidth<=root.clientWidth,btn.height>=44,doc.querySelectorAll('dt').length];
    });
    document.title=JSON.stringify(result);
  };</script>`;
  writeFileSync(join(dir,'layout.html'),'<!doctype html><title>loading</title>'+frames+probe);
  const result=execFileSync(chrome,['--headless','--disable-gpu','--disable-background-networking',
    '--user-data-dir='+dir+'/profile','--dump-dom',pathToFileURL(join(dir,'layout.html')).href],
    {encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']});
  assert.equal(result.match(/<title>(.*?)<\/title>/)?.[1],JSON.stringify(widths.map(w=>[w,true,true,12])));
});

test('suggestion form posts just one name and only confirms on 204',async()=>{
  let send,code=503;
  const calls=[],button={},field={value:'x@example.com',focus(){}},status={focus(){}};
  const form={elements:{candidate:field},hidden:true,addEventListener(k,fn){send=fn;},querySelector:()=>button};
  const fetch=async(url,args)=>{calls.push({url,...args});return {status:code};};
  vm.runInNewContext(readFileSync('public/donaanna-tree.js','utf8'),{
    document:{querySelector:s=>s==='.tree-suggest'?form:s==='.tree-result'?status:null},
    window:{fetch,AbortController},AbortController,fetch,setTimeout,clearTimeout
  });
  const click=()=>send({preventDefault(){}});
  assert.equal(form.hidden,false);
  await click();assert.equal(calls.length,0);
  field.value='  La   Nieve  ';
  await Promise.all([click(),click()]);
  assert.equal(calls.length,1);assert.equal(form.hidden,false);
  assert.match(status.textContent,/ikke bekrefte/);
  assert.equal(calls[0].credentials,'omit');assert.equal(calls[0].referrerPolicy,'no-referrer');
  assert.deepEqual(JSON.parse(calls[0].body),{name:'La Nieve'});
  code=429;await click();assert.equal(form.hidden,false);assert.equal(button.disabled,false);
  code=204;await click();assert.equal(form.hidden,true);assert.match(status.textContent,/Takk! «La Nieve»/);
  await click();assert.equal(calls.length,3);
});
