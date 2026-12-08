import type { IncomingMessage, ServerResponse } from "http";
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] || c));
function safeUrl(v: unknown, facebook = false) {
  try { const u = new URL(String(v)); return u.protocol === "https:" && !u.username && !u.password && (facebook ? u.hostname === "www.facebook.com" : u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/")) ? u.href : ""; } catch { return ""; }
}
export default async function handler(req: IncomingMessage & {query?: Record<string,string|string[]>},res: ServerResponse) {
  const source = req.query?.source;
  const url = new URL("https://realtyflow.chatgenius.pro/api/public/social-feed");
  url.searchParams.set("site","donaanna");
  if (source === "donaanna" || source === "pinosoecolife") url.searchParams.set("source",source);
  let cards = "", unavailable = false;
  try {
    const response = await fetch(url,{signal:AbortSignal.timeout(6000)});
    if (!response.ok) throw new Error("Feed unavailable");
    const {items} = await response.json();
    if (!Array.isArray(items)) throw new Error("Invalid feed");
    cards = items.map(post=>{
      const images = (Array.isArray(post.images)?post.images:[]).map((v:unknown)=>safeUrl(v)).filter(Boolean);
      const link = safeUrl(post.permalink,true);
      const date = Number.isFinite(Date.parse(post.publishedAt)) ? new Date(post.publishedAt).toLocaleDateString("nb-NO") : "";
      return '<article>'+images.map((image:string)=>'<img loading="lazy" referrerpolicy="no-referrer" src="'+esc(image)+'" alt="'+esc(post.title || "Bilde fra innlegget")+'">').join("")+'<p class="brand">'+esc(post.brand==="donaanna"?"Doña Anna":"PinosoEcoLife")+' · '+esc(date)+'</p><h2>'+esc(post.title)+'</h2><p class="copy">'+esc(post.text)+'</p>'+(link?'<a rel="noopener noreferrer" target="_blank" href="'+esc(link)+'">Se originalinnlegget</a>':'')+'</article>';
    }).join("");
  } catch { unavailable = true; }
  res.writeHead(unavailable?503:200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":unavailable?"no-store":"public, s-maxage=1800, stale-while-revalidate=3600"});
  res.end('<!doctype html><html lang="no"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Livet på landet | Doña Anna</title><meta name="description" content="Følg livet på olivengården i Biar og det spanske innlandet med Doña Anna og PinosoEcoLife."><link rel="canonical" href="https://www.donaanna.com/livet-pa-landet"><style>*{box-sizing:border-box}body{margin:0;background:#f4efe3;color:#191713;font:16px/1.65 Arial,sans-serif}header{background:#15120e;color:#fff;padding:22px max(24px,6vw)}header a{color:#d4af37}nav{display:flex;flex-wrap:wrap;gap:20px}main{max-width:1200px;margin:auto;padding:40px 24px}h1{font:600 clamp(2.6rem,6vw,4.8rem)/1.1 Georgia,serif}h2{font:600 1.5rem Georgia,serif}a{color:#765916}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:22px;margin-top:32px}article{background:white;border:1px solid #d5cbb7;padding:20px}article img{width:100%;max-height:300px;object-fit:cover}.brand{color:#765916;font-weight:bold}.copy{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><header><nav aria-label="Hovedmeny"><a href="/">DOÑA ANNA</a><a href="/magasin">Magasin</a><a href="/artikler">Artikler</a><a href="/livet-pa-landet" aria-current="page">Livet på landet</a></nav></header><main><h1>Livet på landet</h1><p>Fra olivenlunden i Biar til en mer selvforsynt hverdag i det spanske innlandet. Følg Doña Anna og PinosoEcoLife.</p><nav aria-label="Filtrer innlegg"><a href="/livet-pa-landet">Alle innlegg</a><a href="?source=donaanna">Doña Anna</a><a href="?source=pinosoecolife">PinosoEcoLife</a></nav><section class="grid">'+(cards||'<p>'+(unavailable?'Innleggene er midlertidig utilgjengelige.':'Her vises nye innlegg når de er klare.')+'</p>')+'</section><p><a href="https://www.pinosoecolife.com/livet-pa-landet">Utforsk livet i innlandet hos PinosoEcoLife</a></p></main></body></html>');
}
