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
