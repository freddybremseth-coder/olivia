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
  html=html.replace('</body>','<script>'+pilotJS+'</script></body>');
  const widths=[320,390,768,1440];
  const markup=html.replaceAll('&','&amp;').replaceAll('"','&quot;');
  const frames=widths.map(width=>'<iframe width="'+width+'" height="900" srcdoc="'+markup+'"></iframe>').join('');
  const probe=`<script>window.onload=()=>{
    const result=Array.from(document.querySelectorAll('iframe'),frame=>{
      const doc=frame.contentDocument;
      doc.querySelectorAll('main details').forEach(section=>section.open=true);
      doc.querySelectorAll('form,button.year-print,.pilot-poll,.tree-compare').forEach(el=>el.hidden=false);
      const root=doc.documentElement;
      const btn=doc.querySelector('.year-download').getBoundingClientRect();
      const options=doc.querySelectorAll('.hunt-options button');
      const detail=doc.querySelector('.hunt-detail img');
      const next=doc.querySelector('.hunt-next');
      let fits=()=>root.scrollWidth<=root.clientWidth;
      let valid=fits() && !doc.querySelector('.hunt-board').hidden;
      for(const correct of [1,0,2]){
        options[(correct+1)%3].click();
        valid=valid && next.hidden && fits();
        const option=options[correct];
        option.click();
        valid=valid && !next.hidden && option.classList.contains('found') &&
          detail.src===option.querySelector('img').src && fits();
        next.click();
      }
      valid=valid && next.hidden && !options[0].disabled && !doc.querySelector('.hunt-options .found');
      return [Number(frame.width),valid,btn.height>=44,doc.querySelectorAll('dt').length];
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

test('interest changes at Madrid midnight in October and ends after the pilot',async()=>{
  const {treePilot}=await import(tree);
  const a=treePilot(new Date('2027-09-30T21:59:59Z')),b=treePilot(new Date('2027-09-30T22:00:00Z'));
  assert.match(a,/tree_home/);assert.doesNotMatch(a,/tree_shared/);
  assert.match(b,/tree_individual/);assert.doesNotMatch(b,/tree_biar/);
  assert.doesNotMatch(treePilot(new Date('2027-12-31T23:00:00Z')),/data-choice|\.ics/);
});

test('photo calendar includes four local all-day Sundays with separate UIDs and no invitation',async()=>{
  let content,headers;
  await handler({query:{via:'fotodager'}},{writeHead(n,h){assert.equal(n,200);headers=h;},end(s){content=s;}});
  assert.match(headers['Content-Type'],/^text\/calendar/);
  assert.match(headers['Content-Disposition'],/attachment/);
  assert.doesNotMatch(content,/ATTENDEE|ORGANIZER|METHOD:REQUEST/);
  assert.equal(new Set(content.match(/^UID:.*$/gm)).size,4);
  assert(!content.replaceAll('\r\n','').includes('\n'));
  assert(content.split('\r\n').every(l=>Buffer.byteLength(l)<=75));
  const events=content.split('BEGIN:VEVENT\r\n').slice(1);
  assert.equal(events.length,4);
  events.forEach((s,i)=>{
    const date=new Date(Date.UTC(2027,i*3,[3,4,4,3][i]));
    assert.equal(date.getUTCDay(),0);
    const ymd=()=>date.toISOString().slice(0,10).replaceAll('-','');
    assert(s.includes('DTSTART;VALUE=DATE:'+ymd()));
    date.setUTCDate(date.getUTCDate()+1);
    assert(s.includes('DTEND;VALUE=DATE:'+ymd()));
    assert(s.includes('URL:https://www.donaanna.com/oliventreet#trekort'));
  });
});

const pilotJS=readFileSync('public/donaanna-pilot.js','utf8');
test('interest submits only the chosen option, allows retry and blocks repeat success',async()=>{
  let status=503,send;
  const calls=[],button={addEventListener:(k,cb)=>send=cb,dataset:{choice:'tree_home'},textContent:'Også ta bilder'},result={focus(){}},group={hidden:false};
  const poll={querySelectorAll:()=>[button],querySelector:q=>q.includes('group')?group:result};
  const fetch=async(url,args)=>{calls.push(args);return {status};};
  vm.runInNewContext(pilotJS,{document:{querySelector:q=>q==='.pilot-poll'?poll:null},window:{fetch,AbortController},AbortController,fetch,setTimeout,clearTimeout});
  await Promise.all([send(),send()]);
  assert.equal(calls.length,1);assert.equal(group.hidden,false);
  assert.equal(calls[0].credentials,'omit');assert.equal(calls[0].referrerPolicy,'no-referrer');
  assert.deepEqual(JSON.parse(calls[0].body),{topic:'tree_home'});
  status=204;await send();await send();assert.equal(calls.length,2);
  assert.equal(group.hidden,true);assert.match(result.textContent,/registrert/);
});

test('photo comparison stays local, rejects non-images and releases replaced and cleared files',()=>{
  let change,clear,leave;const revoked=[],slot={appendChild(img){this.image=img;}},msg={};
  const input={parentElement:{querySelector:s=>s==='small'?msg:slot},addEventListener:(k,f)=>change=f};
  const box={querySelectorAll:()=>[input],querySelector:()=>({addEventListener:(k,f)=>clear=f})};
  const URL={createObjectURL:f=>'blob:'+f.name,revokeObjectURL:u=>revoked.push(u)};
  vm.runInNewContext(pilotJS,{document:{querySelector:q=>q==='.tree-compare'?box:null},window:{URL,addEventListener:(k,f)=>leave=f},URL,Image:class {}});
  const select=(name,type='image/jpeg')=>{input.files=[{type,name,size:250}];change();};
  select('x','image/svg+xml');assert(!slot.image);
  select('first');assert.equal(slot.image.src,'blob:first');
  select('second');clear();select('third');leave();
  assert.deepEqual(revoked,['blob:first','blob:second','blob:third']);
});

test('the tree article leads to a local archive game independent of the selected tree',async()=>{
  const {readingLinks}=await import(editorial);
  const html=(await import(tree)).yearFeature('');
  assert.match(readingLinks('ett-tre-i-biar',[]),/href="\/oliventreet#fotolek"/);
  assert.doesNotMatch(readingLinks('other',[]),/#fotolek/);
  assert.match(html,/id="fotolek"/);
  assert.match(html,/ennå ikke valgt treet/);
  const source=html.split('class="hunt-options"')[1].split('</div>')[0];
  const frames=[...source.matchAll(/--x:(\d+)%;--y:(\d+)%[\s\S]*?src="([^"]+)"/g)];
  assert.equal(new Set(frames.map(f=>f[3])).size,3);
  for(const [,x,y,url] of frames){
    assert(+x+25<=100 && +y+12.5<=100);
    assert.equal(readFileSync('public'+url).toString('ascii',8,12),'WEBP');
  }
  assert.doesNotMatch(pilotJS.slice(pilotJS.indexOf('var board=')),/fetch|Storage|sendBeacon/);
});

test('the original tree sign generates A4, press PDF and SVG without a selected lot',()=>{
  const html=readFileSync('components/Dona-Anna-skiltmal.html','utf8');
  const js=html.split('<script>')[1].split('</script>')[0];
  const fields={};
  const getElementById=id=>fields[id]??={value:'',setAttribute(){},addEventListener(key,fn){this[key]=fn;}};
  const context=vm.createContext({document:{getElementById}});
  vm.runInContext(js,context);
  assert.match(fields.view.innerHTML,/<svg/);
  fields.name.value='<bad>';
  fields.name.input();
  assert.equal(fields.press.disabled,true);
  fields.name.value='Blåbær';
  fields.name.input();
  assert.equal(fields.press.disabled,false);
  for(const proof of [true,false]){
    const file=vm.runInContext('pdf(drawing,'+proof+')',context);
    assert.match(file,/^%PDF-/);
    assert.ok(file.includes('https://www.donaanna.com/oliventreet'));
    assert.equal(file.includes('/BleedBox'),!proof);
  }
});

test('grove planner uses only entered values, including corrections and invalid fields',()=>{
  const field={count:{value:'25'},gap:{valueAsNumber:6,validity:{valid:true}},time:{valueAsNumber:10,validity:{valid:true}},result:{},tip:{}};
  const root={querySelector:s=>field[s.slice(7)],addEventListener(k,f){this[k]=f;}};
  vm.runInNewContext(readFileSync('public/donaanna-grove.js','utf8'),{document:{getElementById:()=>root}});
  assert.equal(field.result.textContent,'900 m² · 4 t 10 min per økt');
  field.count.value='1';
  root.input();
  assert.equal(field.result.textContent,'36 m² · 10 min per økt');
  field.gap.valueAsNumber=NaN;
  root.input();
  assert.doesNotMatch(field.result.textContent,/NaN|m²/);
});
