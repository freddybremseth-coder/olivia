import { editorialStyles, choiceAssets, farmLetter, storyChoice, masthead, theme, readingLinks } from '../data/publicEditorial.js';
import { publishedEstatePhoto } from '../data/estatePhotos.js';
import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from '@supabase/supabase-js';

const SITE = 'https://www.donaanna.com';
const DESTINATIONS = new Set(['artikler', 'blogg', 'oppskrifter']);

// Editorial referrals: only known English editions, no visitor identifiers.
function oliveBookReferral(destination: string, slug: string, title: string) {
  const subject = (slug + ' ' + title).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const recipe = destination === 'oppskrifter' || /oppskrift|matlaging|middelhavskjokken|recipe|cooking/.test(subject);
  const oil = /olivenolje|olive.oil|polyfenol|polyphenol|middelhavskost/.test(subject);
  if (!recipe && !oil) return null;
  const book = recipe
    ? { id: 'olive-oil-cookbook', title: 'The Mediterranean Olive Oil Cookbook for Beginners', description: 'Oppskrifter og en praktisk måltidsplan for middelhavskjøkkenet.' }
    : { id: 'the-olive-oil-cure', title: 'The Olive Oil Cure', description: 'En bok om ekstra virgin olivenolje, kvalitet, polyfenoler og middelhavskost.' };
  const url = new URL('https://books.freddybremseth.com/en/book/' + book.id);
  url.search = new URLSearchParams({ utm_source: 'donaanna', utm_medium: 'referral', utm_campaign: 'olive_life', utm_content: recipe ? 'recipe_article' : 'olive_oil_article' }).toString();
  return { ...book, href: url.toString() };
}

function escapeHtml(value: unknown) {
  return String(value || '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch] || ch));
}

function inlineMarkup(value: string) {
  const input = String(value || '');
  const linkPattern = /\[([^\]]+)\]\((https:\/\/[^\s)]+|\/[^\s)]+)\)/g;
  let output = '';
  let lastIndex = 0;
  for (const match of input.matchAll(linkPattern)) {
    const index = match.index ?? 0;
    output += escapeHtml(input.slice(lastIndex, index));
    const href = match[2];
    const external = href.startsWith('https://');
    output += '<a href="' + escapeHtml(href) + '"' + (external ? ' rel="noopener"' : '') + '>' + escapeHtml(match[1]) + '</a>';
    lastIndex = index + match[0].length;
  }
  output += escapeHtml(input.slice(lastIndex));
  return output;
}

function articleMarkup(markdown: string) {
  const lines = String(markdown || '').split(/\r?\n/);
  const output: string[] = [];
  let unordered: string[] = [];
  let ordered: string[] = [];
  let firstHeading = true;

  function flushLists() {
    if (unordered.length) {
      output.push('<ul>' + unordered.map(item => '<li>' + inlineMarkup(item) + '</li>').join('') + '</ul>');
      unordered = [];
    }
    if (ordered.length) {
      output.push('<ol>' + ordered.map(item => '<li>' + inlineMarkup(item) + '</li>').join('') + '</ol>');
      ordered = [];
    }
  }

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushLists(); continue; }

    const image = line.match(/^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/);
    if (image) {
      flushLists();
      try {
        const src = new URL(image[2]);
        if (src.protocol === 'https:') {
          output.push('<figure class="article-figure"><img loading="lazy" decoding="async" src="' + escapeHtml(src.href) + '" alt="' + escapeHtml(image[1]) + '"></figure>');
          continue;
        }
      } catch {}
    }

    if (/^[-*]\s+/.test(line)) {
      if (ordered.length) flushLists();
      unordered.push(line.replace(/^[-*]\s+/, ''));
      continue;
    }

    if (/^\d+[.)]\s+/.test(line)) {
      if (unordered.length) flushLists();
      ordered.push(line.replace(/^\d+[.)]\s+/, ''));
      continue;
    }

    flushLists();
    const heading = line.match(/^(#{1,6})\s+(.+)/);
    if (heading) {
      const level = heading[1].length;
      if (firstHeading && level === 1) { firstHeading = false; continue; }
      firstHeading = false;
      const htmlLevel = Math.min(4, Math.max(2, level));
      output.push('<h' + htmlLevel + '>' + inlineMarkup(heading[2]) + '</h' + htmlLevel + '>');
    } else {
      firstHeading = false;
      output.push('<p>' + inlineMarkup(line) + '</p>');
    }
  }

  flushLists();
  return output.join('\n');
}

export default async function handler(
  req: IncomingMessage & { query?: Record<string, string | string[]> },
  res: ServerResponse,
) {
  const destination = typeof req.query?.destination === 'string' ? req.query.destination : '';
  const slug = typeof req.query?.slug === 'string' ? req.query.slug : '';
  if (!DESTINATIONS.has(destination) || !/^[a-z0-9][a-z0-9-]{0,89}$/.test(slug)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Siden finnes ikke');
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const publicReadKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !publicReadKey) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('Innholdet er midlertidig utilgjengelig');
    return;
  }

  const supabase = createClient(supabaseUrl, publicReadKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.from('website_posts')
    .select('title,slug,summary,markdown,image_url,published_at,updated_at,tags')
    .eq('brand_id', 'donaanna')
    .eq('destination_id', destination)
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .eq('slug', slug)
    .maybeSingle();

  if (error) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('Innholdet er midlertidig utilgjengelig');
    return;
  }
  if (!data) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Siden finnes ikke');
    return;
  }

  const title = String(data.title || '');
  const summary = String(data.summary || 'Les om oliven, olivenolje og livet på Doña Anna i Biar, Alicante.').slice(0, 250);
  const familyStory = destination === 'blogg' && slug === 'sma-skritt-i-biar';
  const authorName = familyStory ? 'Freddy Bremseth' : 'Doña Anna';
  const canonical = SITE + '/' + destination + '/' + encodeURIComponent(slug);
  const book = oliveBookReferral(destination, slug, title);
  const metaDescription = slug === 'varen-i-olivenlunden-biar' ? 'Hvordan ser våren ut på en olivengård i Spania? Følg Anna og Freddy i Biar fra de første blomstene til forventningene om neste avling.' : summary.slice(0, 160);
  const metaTitle = slug === 'varen-i-olivenlunden-biar' ? 'Vår i olivenlunden i Biar, Spania' : slug === 'tidlig-hostet-olivenolje-biar' ? 'Tidlig høstet olivenolje fra Biar' : title;
  let image = '';
  try {
    const source = String(data.image_url || '').trim();
    if (source) {
      const parsed = new URL(source, SITE);
      if (parsed.protocol === 'https:') image = parsed.href;
    }
  } catch {}

  const photo = publishedEstatePhoto(image);
  const imageAlt = escapeHtml(photo?.alt || title);
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': canonical + '#article',
        headline: title,
        description: summary,
        url: canonical,
        mainEntityOfPage: canonical,
        about: [{ '@type': 'Place', name: 'Biar, Alicante, Spania' }, { '@type': 'Thing', name: 'Olivenolje' }],
        image: image || undefined,
        inLanguage: 'nb-NO',
        articleSection: theme(data.tags)?.name,
        datePublished: data.published_at || undefined,
        dateModified: data.updated_at || data.published_at || undefined,
        ...(familyStory ? { author: { '@type': 'Person', name: authorName, url: SITE + '/livet-pa-landet#freddy' } } : { author: { '@id': SITE + '/#organization' } }),
        publisher: { '@id': SITE + '/#organization' },
        isPartOf: { '@id': SITE + '/#website' },
      },
      {
        '@type': 'Person',
        '@id': SITE + '/#anna-bremseth',
        name: 'Anna Bremseth',
        affiliation: { '@id': SITE + '/#organization' },
      },
      {
        '@type': 'Person',
        '@id': 'https://www.freddybremseth.com/#person',
        name: 'Freddy Bremseth',
        url: 'https://www.freddybremseth.com/',
      },
      {
        '@type': 'Organization',
        '@id': SITE + '/#organization',
        name: 'Doña Anna',
        url: SITE + '/',
        member: [
          { '@id': SITE + '/#anna-bremseth' },
          { '@id': 'https://www.freddybremseth.com/#person' },
        ],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Doña Anna', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: 'Livet på landet', item: SITE + '/livet-pa-landet?type=artikler' },
          { '@type': 'ListItem', position: 3, name: title, item: canonical },
        ],
      },
    ],
  };

  const category = theme(data.tags);
  const html = '<!doctype html><html lang="nb"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + escapeHtml(metaTitle) + ' | Doña Anna</title>' +
    '<meta name="description" content="' + escapeHtml(metaDescription) + '">' +
    '<link rel="canonical" href="' + escapeHtml(canonical) + '">' +
    '<meta property="og:type" content="article"><meta property="og:site_name" content="Doña Anna">' +
    '<meta property="og:url" content="' + escapeHtml(canonical) + '">' +
    '<meta property="og:title" content="' + escapeHtml(title) + '">' +
    '<meta property="og:description" content="' + escapeHtml(metaDescription) + '"><meta name="author" content="' + authorName + '">' +
    (image ? '<meta property="og:image" content="' + escapeHtml(image) + '"><meta property="og:image:alt" content="' + imageAlt + '">' : '') +
    '<meta name="twitter:card" content="' + (image ? 'summary_large_image' : 'summary') + '">' +
    '<meta name="twitter:title" content="' + escapeHtml(title) + '">' +
    '<meta name="twitter:description" content="' + escapeHtml(metaDescription) + '">' +
    (image ? '<meta name="twitter:image" content="' + escapeHtml(image) + '">' : '') +
    '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, '\\u003c') + '</script>' +
    '<link rel="stylesheet" href="/donaanna-footer.css">' + editorialStyles + choiceAssets + '</head><body class="reading">' +
    masthead('/livet-pa-landet') +
    '<main class="feature"><article><div class="opening"><div class="opening-copy">' +
    '<p class="eyebrow"><a href="' + (category?.url || '/' + destination) + '">' + escapeHtml(category?.name || destination) + '</a></p>' +
    '<h1>' + escapeHtml(title) + '</h1><p class="summary">' + escapeHtml(summary) + '</p>' +
    (slug === 'bordoliven-olivia-os' && destination === 'blogg' ? '<a href="#stem">Stem på din favoritt ↓</a>' : '') +
    '<p class="byline">Av <a href="' + (familyStory ? '/livet-pa-landet#freddy' : '/om-dona-anna') + '">' + authorName + '</a>' +
    (data.published_at ? ' · ' + escapeHtml(new Intl.DateTimeFormat('nb-NO',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Madrid'}).format(new Date(data.published_at))) : '') + '</p></div>' +
    (destination === 'blogg' && slug === 'smak-med-anna' ? '<video aria-label="Anna viser hvordan hun lukter og smaker på olivenolje. Se beskrivelsen under filmen." style="display:block;width:100%;max-width:390px;max-height:72vh;aspect-ratio:9/16;margin:auto;border-radius:16px;background:#0e2d24" controls preload="metadata" playsinline poster="/donaanna/smaking/anna.jpg" src="/donaanna/smaking/anna.mp4"></video><p style="text-align:center"><a href="/verde-vivo">Verde Vivo</a> · <a href="/raiz-antigua">Raíz Antigua</a></p>' : familyStory ? '<img class="hero-image" style="object-position:18% center" src="/donaanna/biar/sma-skritt.webp" alt="En liten jente i lys kjole går over den steinete jorda ved et oliventre i Biar." fetchpriority="high">' : image ? '<img class="hero-image" src="' + escapeHtml(photo?.src || image) + '" alt="' + imageAlt + '" fetchpriority="high">' : '') +
    '</div><div class="prose">' + articleMarkup(String(data.markdown || '')) +
    readingLinks(slug,data.tags) + storyChoice("/"+destination+"/"+slug) +
    farmLetter +
    '<aside class="author-card"><strong>Om Doña Anna</strong><p>Anna og Freddy Bremseth driver Doña Anna sammen i Biar, Alicante. <a href="/om-dona-anna">Les om gården</a> eller <a href="/livet-pa-landet#freddy">bli kjent med Freddy og bøkene hans</a>.</p></aside>' +
    '<section class="next"><h2>Hva vil du gjøre videre?</h2><p>Vil du bli bedre kjent med olivenoljen, eller har du lyst til å komme på besøk i Biar?</p><div class="next-links"><a href="/#portfolio">Se produktene</a><a href="/olivenolje-fra-biar">Olivenolje fra Biar</a><a href="/tidlig-hostet-olivenolje">Tidlig høstet olivenolje</a><a href="/olivenolje-for-restauranter">For restauranter</a><a href="/#tasting">Be om smaksprøve</a></div></section>' +
    (book ? '<aside class="author-card"><strong>Les videre – bok av Freddy Bremseth</strong><h2>' + escapeHtml(book.title) + '</h2><p>' + escapeHtml(book.description) + ' Boken er på engelsk.</p><a href="' + escapeHtml(book.href) + '">Se boken og tilgjengelige utgaver</a></aside>' : '') +
    (book ? '<aside class="author-card"><strong>Leserundersøkelse</strong><h2>Kunne du tenke deg en praktisk guide til en liten olivengård?</h2><p>Freddy Bremseth vurderer en håndbok om drift av 10–500 oliventrær. Se bokideen og foreslått pris i en kort engelsk leserundersøkelse. Ingen bestilling eller betaling.</p><a href="https://books.freddybremseth.com/market-test?source=donaanna" target="_blank" rel="noopener noreferrer">Delta i leserundersøkelsen</a></aside>' : '') +
    '<p><a href="/livet-pa-landet?type=artikler#tema">← Flere artikler fra gården</a></p></div></article></main>' +
    '<footer class="da-footer" aria-label="Doña Anna – kontakt og lenker"><div class="da-footer-inner"><div class="da-footer-grid"><div><div class="da-footer-brand"><img class="da-footer-mark" src="/labels/dona-anna-figure.svg" alt="" loading="lazy"><div><span class="da-footer-wordmark">DOÑA ANNA</span><span class="da-footer-kicker">Fra olivenlunden i Biar · Alicante</span></div></div><p class="da-footer-story">Oliven, jord og ekte mennesker. Doña Anna vokser frem på gården vår i Biar. Bli bedre kjent med oljene, oppdag historien og besøk oss for en personlig smaksopplevelse.</p><a class="da-footer-feature" href="/#oljesmaking">Opplev oljesmaking på gården →</a><div class="da-footer-social"><span class="da-footer-social-label">Følg oss</span><a class="da-footer-social-link" href="https://www.facebook.com/groups/1837377830741494" target="_blank" rel="noopener noreferrer" aria-label="Doña Anna olivenfellesskap på Facebook"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.98H7.9V12h2.54V9.8c0-2.5 1.49-3.88 3.77-3.88 1.1 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.9h-2.34v6.98A10 10 0 0 0 22 12Z"/></svg>Facebook · olivenfellesskapet</a><a class="da-footer-social-link" href="https://www.instagram.com/dona_anna_olives/" target="_blank" rel="noopener noreferrer" aria-label="Doña Anna på Instagram"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>Instagram · @dona_anna_olives</a></div></div><div><h2 class="da-footer-heading">Opplev og utforsk</h2><ul class="da-footer-links"><li><a href="/#oljesmaking">Oljesmaking og gårdsbesøk</a></li><li><a href="/#estate">Vår olivengård i Biar</a></li><li><a href="/produkter">Oljer og produkter</a></li><li><a href="/kunnskap-og-boker">Kunnskap og bøker</a></li><li><a href="/laer-a-smake-olivenolje">Lær å smake olivenolje</a></li><li><a href="/livet-pa-landet?type=artikler#tema">Artikler fra gården</a></li></ul></div><div><h2 class="da-footer-heading">For restauranter og faghandel</h2><ul class="da-footer-links"><li><a href="/#b2b">Samarbeid og B2B</a></li><li><a href="/olivenolje-for-restauranter">Olivenolje til restauranter</a></li><li><a href="/#tasting">Be om smaksprøve</a></li><li><a href="mailto:info@donaanna.com?subject=B2B%20Do%C3%B1a%20Anna">Kontakt bedriftsavdelingen</a></li></ul></div><div><h2 class="da-footer-heading">Kontakt og besøk</h2><div class="da-footer-contact"><div class="da-footer-contact-item"><span class="da-footer-contact-symbol" aria-hidden="true">✉</span><a href="mailto:info@donaanna.com">info@donaanna.com</a></div><div class="da-footer-contact-item"><span class="da-footer-contact-symbol" aria-hidden="true">⌖</span><div>Olivenlunden vår<br>Biar, Alicante, Spania<span class="da-footer-mapnote">Privat gård · besøk etter avtale</span></div></div><div class="da-footer-contact-item"><span class="da-footer-contact-symbol" aria-hidden="true">↗</span><div><a href="https://www.google.com/maps/search/?api=1&amp;query=Biar%2C%20Alicante%2C%20Spain" target="_blank" rel="noopener noreferrer">Se Biar på Google Maps</a><span class="da-footer-mapnote">Kartet viser området, ikke nøyaktig gårdsadresse</span></div></div><div class="da-footer-contact-item"><span class="da-footer-contact-symbol" aria-hidden="true">☎</span><span>Telefon oppgis ved avtale</span></div></div></div></div><div class="da-footer-rule"></div><div class="da-footer-bottom"><span>© 2026 Doña Anna · Anna &amp; Freddy · Biar, Alicante</span><nav class="da-footer-bottom-links" aria-label="Bunntekst og juridisk"><a href="/om-dona-anna">Historien vår</a><a href="/personvern">Personvern</a><a href="https://www.freddybremseth.com/" target="_blank" rel="noopener noreferrer">FreddyBremseth.com</a><a href="https://www.pinosoecolife.com/" target="_blank" rel="noopener noreferrer">Pinoso Eco Life</a></nav></div></div></footer><script src="/donaanna-analytics.js" defer></script></body></html>';

  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
  });
  res.end(html);
}
