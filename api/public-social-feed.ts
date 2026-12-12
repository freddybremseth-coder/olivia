import type { IncomingMessage, ServerResponse } from "http";
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] || c));
function safeUrl(v: unknown, facebook = false) {
  try { const u = new URL(String(v)); return u.protocol === "https:" && !u.username && !u.password && (facebook ? u.hostname === "www.facebook.com" : u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/")) ? u.href : ""; } catch { return ""; }
}
export default async function handler(req: IncomingMessage & {query?: Record<string,string|string[]>},res: ServerResponse) {
  const source = req.query?.source;
  const parsed=Number(req.query?.page||1);
  const page=Number.isSafeInteger(parsed)&&parsed>=1&&parsed<=100?parsed:1;
  const articles = req.query?.type === "artikler";
  let hasMore=false;
  function pageLink(n:number){const q=new URLSearchParams({page:String(n)});if(articles)q.set("type","artikler");else if(source==="donaanna"||source==="pinosoecolife")q.set("source",source);return "/livet-pa-landet?"+q.toString();}
  const url = new URL("https://realtyflow.chatgenius.pro/api/public/social-feed");
  url.searchParams.set("site","donaanna");
  url.searchParams.set("page",String(page));
  if (source === "donaanna" || source === "pinosoecolife") url.searchParams.set("source",source);
  url.searchParams.set("limit","60");
  let cards = "", unavailable = false;
  try {
    if (articles) {
      const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      const origin = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
      if (!key || !origin) throw new Error("Missing configuration");
      const endpoint = new URL("/rest/v1/website_posts",origin);
      endpoint.search = new URLSearchParams({
        select:"slug,title,summary,image_url,destination_id,published_at",
        brand_id:"eq.donaanna", destination_id:"in.(artikler,magasin,blogg)",
        status:"eq.published", published_at:"lte."+new Date().toISOString(),
        order:"published_at.desc,slug.asc", limit:"13", offset:String((page-1)*12)
      }).toString();
      const response = await fetch(endpoint,{headers:{apikey:key,Authorization:"Bearer "+key},signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error("Articles unavailable");
      const rows = await response.json();
      hasMore = rows.length > 12;
      cards = rows.slice(0,12).map((row:Record<string,string>)=>{
        if (!/^[a-z0-9][a-z0-9-]{0,89}$/.test(row.slug || "") ||
            !["artikler","magasin","blogg"].includes(row.destination_id)) return "";
        const image = safeUrl(row.image_url);
        return '<article>'+(image?'<img loading="lazy" src="'+esc(image)+'" alt="">':'')+
          '<p class="brand">Doña Anna · '+new Date(row.published_at).toLocaleDateString("nb-NO")+
          '</p><h2><a href="/'+row.destination_id+'/'+row.slug+'">'+esc(row.title)+'</a></h2><p>'+esc(row.summary)+'</p></article>';
      }).join("");
    } else {
    const response = await fetch(url,{signal:AbortSignal.timeout(6000)});
    if (!response.ok) throw new Error("Feed unavailable");
    const result = await response.json();
    const {items} = result;
    hasMore=result.hasMore===true;
    if (!Array.isArray(items)) throw new Error("Invalid feed");
    const links: string[] = [];
    const seen = new Set<string>();
    cards = items.map(post=>{
      const images = (Array.isArray(post.images)?post.images:[]).map((v:unknown)=>safeUrl(v)).filter(Boolean);
      const link = safeUrl(post.permalink,true);
      const date = Number.isFinite(Date.parse(post.publishedAt)) ? new Date(post.publishedAt).toLocaleDateString("nb-NO") : "";
      if (!post.text && !images.length) {
        if(link) links.push('<li><a rel="noopener noreferrer" target="_blank" href="'+esc(link)+'">Facebook · '+esc(date)+' ↗</a></li>');
        return "";
      }
      const signature = JSON.stringify([post.brand,post.text,images]);
      if (seen.has(signature)) return "";
      seen.add(signature);
      const headline = post.title && !/^AI-bilde:/i.test(post.title) && !/\b(?:post|reel|article|innlegg)\s*\(/i.test(post.title) ? String(post.title) : String(post.text || "").split(/[.!?\n]/)[0].slice(0,100); const copy = String(post.text || ""); const body = copy.startsWith(headline+"\n") ? copy.slice(headline.length).trim() : copy; return '<article>'+images.slice(0,1).map((image:string)=>'<img loading="lazy" referrerpolicy="no-referrer" src="'+esc(image)+'" alt="'+esc(headline || "Bilde fra innlegget")+'">').join("")+'<p class="brand">'+esc(post.brand==="donaanna"?"Doña Anna":"PinosoEcoLife")+' · '+esc(date)+'</p><h2>'+esc(headline)+'</h2><p>'+esc(body.length>150?body.slice(0,150).trimEnd()+'…':body)+'</p><details class="post-details"><summary>Les hele innlegget</summary><p class="copy">'+esc(body)+'</p>'+images.slice(1).map((image:string)=>'<img loading="lazy" src="'+esc(image)+'" alt="'+esc(headline)+'">').join('')+(link?'<a rel="noopener noreferrer" target="_blank" href="'+esc(link)+'">Se originalinnlegget</a>':'')+ '</details></article>';
    }).join("");
    if (links.length) cards += '<article><details class="post-details"><summary>Flere innlegg på Facebook ('+links.length+')</summary><ul>'+links.join("")+'</ul></details></article>';
    }
  } catch { unavailable = true; }
  res.writeHead(unavailable?503:200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":unavailable?"no-store":"public, s-maxage=1800, stale-while-revalidate=3600"});
  res.end('<!doctype html><html lang="no"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Livet på landet | Doña Anna</title><meta name="description" content="Følg livet på olivengården i Biar og det spanske innlandet med Doña Anna og PinosoEcoLife."><link rel="canonical" href="https://www.donaanna.com/livet-pa-landet"><style>*{box-sizing:border-box}body{margin:0;background:#f4efe3;color:#191713;font:16px/1.65 Arial,sans-serif}header{background:#15120e;color:#fff;padding:22px max(24px,6vw)}header a{color:#d4af37}nav{display:flex;flex-wrap:wrap;gap:20px}main{max-width:1200px;margin:auto;padding:40px 24px}h1{font:600 clamp(2.6rem,6vw,4.8rem)/1.1 Georgia,serif}h2{font:600 1.5rem Georgia,serif}a{color:#765916}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:22px;margin-top:32px;align-items:start}article{background:white;border:1px solid #d5cbb7;padding:20px}article img{width:100%;max-height:300px;object-fit:cover}article .brand{color:#765916;font-weight:bold}article .post-details summary{cursor:pointer;font-weight:bold;color:#765916;padding:10px 0}article img{aspect-ratio:4/3}.copy{white-space:pre-wrap;overflow-wrap:anywhere}.topbar{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:16px clamp(20px,5vw,70px);border-bottom:1px solid rgba(255,255,255,.1);background:rgba(13,13,13,.95);color:#fff;backdrop-filter:blur(16px)}.brand{flex-shrink:0;font:600 14px Georgia,serif;letter-spacing:.2em;text-decoration:none;color:#fff}.topnav{display:flex;flex-wrap:nowrap;align-items:center;gap:clamp(12px,1.6vw,22px)}.topnav a{white-space:nowrap;color:#d8d0c1;text-decoration:none;font-size:12px;text-transform:uppercase;letter-spacing:.1em}.topnav a:hover{color:#d4af37}.mobile-nav{display:none}.mobile-nav summary{list-style:none;cursor:pointer;border:1px solid rgba(255,255,255,.3);padding:10px 13px;color:#fff;font-size:12px;text-transform:uppercase}.mobile-nav summary::-webkit-details-marker{display:none}.mobile-nav-links{position:absolute;left:0;right:0;top:100%;display:grid;padding:12px 20px 22px;background:#0d0d0d;border-bottom:1px solid rgba(212,175,55,.3);box-shadow:0 20px 30px rgba(0,0,0,.25)}.mobile-nav-links a{display:block;color:#fff;text-decoration:none;font-size:14px;padding:12px;border-bottom:1px solid rgba(255,255,255,.1)}@media(max-width:900px){.topnav{display:none}.mobile-nav{display:block}}main nav[aria-label="Velg innhold"]{display:flex;flex-wrap:wrap;gap:12px;margin:26px 0}main nav[aria-label="Velg innhold"] a{padding:10px 18px;border:1px solid #827143;border-radius:26px;text-decoration:none}main nav[aria-label="Velg innhold"] a[aria-current]{background:#424a2e;color:white}</style></head><body><header class="topbar"><a class="brand" href="/" aria-label="Doña Anna – forsiden">DOÑA ANNA</a><nav class="topnav" aria-label="Hovedmeny"><a href="/#estate">Gården</a><a href="/#oljesmaking">Oljesmaking</a><a href="/produkter">Produkter</a><a href="/om-dona-anna">Historien</a><a href="/kunnskap-og-boker">Kunnskap</a><a href="/magasin">Magasin</a><a href="/livet-pa-landet">Livet på landet</a><a href="/olivia" rel="nofollow">Olivia OS</a><a href="/b2b" rel="nofollow">B2B Portal</a></nav><details class="mobile-nav"><summary>☰ Meny</summary><nav class="mobile-nav-links" aria-label="Mobilmeny"><a href="/#estate">Gården</a><a href="/#oljesmaking">Oljesmaking</a><a href="/produkter">Produkter</a><a href="/om-dona-anna">Historien</a><a href="/kunnskap-og-boker">Kunnskap</a><a href="/magasin">Magasin</a><a href="/livet-pa-landet">Livet på landet</a><a href="/olivia" rel="nofollow">Olivia OS</a><a href="/b2b" rel="nofollow">B2B Portal</a></nav></details></header><main><h1>Livet på landet</h1><p>Fra olivenlunden i Biar til en mer selvforsynt hverdag i det spanske innlandet. Følg Doña Anna og PinosoEcoLife.</p><nav aria-label="Velg innhold"><a href="/livet-pa-landet"'+(!articles?' aria-current="page"':'')+'>Sosiale medier</a><a href="?type=artikler"'+(articles?' aria-current="page"':'')+'>Artikler fra gården</a></nav>'+(articles?'<p>Om livet i Biar, olivenproduksjon og hvordan du velger og bruker olivenolje.</p>':'<nav aria-label="Filtrer innlegg"><a href="/livet-pa-landet">Alle innlegg</a><a href="?source=donaanna">Doña Anna</a><a href="?source=pinosoecolife">PinosoEcoLife</a></nav>')+'<section class="grid">'+(cards||'<p>'+(unavailable?'Innleggene er midlertidig utilgjengelige.':'Her vises nye innlegg når de er klare.')+'</p>')+'</section>'+(!unavailable?'<nav aria-label="Bla i innlegg" style="display:flex;gap:24px;justify-content:center;margin:32px 0">'+(page>1?'<a href="'+esc(pageLink(page-1))+'">← Nyere innlegg</a>':'')+(hasMore?'<a href="'+esc(pageLink(page+1))+'">Vis flere innlegg →</a>':'')+'</nav>':'')+'<p><a href="https://www.pinosoecolife.com/livet-pa-landet">Utforsk livet i innlandet hos PinosoEcoLife</a></p></main></body></html>');
}
