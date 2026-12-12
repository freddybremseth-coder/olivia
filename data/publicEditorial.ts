import { estatePhotos } from './estatePhotos.js';

const links = [
  ["Gården","/#estate"],["Oljesmaking","/#oljesmaking"],["Produkter","/produkter"],
  ["Historien","/om-dona-anna"],["Kunnskap","/kunnskap-og-boker"],["Magasin","/magasin"],["Livet på landet","/livet-pa-landet"]
];
export const fonts = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;family=Playfair+Display:ital,wght@0,500;0,600;1,500&amp;display=swap">';
export const editorialStyles = fonts + '<link rel="stylesheet" href="/donaanna-header.css"><link rel="stylesheet" href="/donaanna-reading.css">';
export function masthead(section: string) {
  const menu = links.map(([label,href])=>`<a href="${href}"${href===section?' aria-current="location"':''}>${label}</a>`).join("");
  const services = `<a class="da-sample" href="/#tasting">Be om smaksprøve</a><a href="/olivia" rel="nofollow">Olivia OS</a><a class="da-business" href="/b2b" rel="nofollow">Bedriftsportal</a>`;
  return `<header class="mast"><div class="da-bar">
    <a href="/" class="da-signature" aria-label="Doña Anna – forsiden"><img src="/labels/dona-anna-figure.svg" alt="" width="26" height="43"><span>Doña Anna<small>Biar · Alicante</small></span></a>
    <nav class="da-destinations" aria-label="Hovedmeny">${menu}</nav>
    <div class="da-services">${services}</div>
    <details class="mobile-nav"><summary>Meny</summary><nav aria-label="Mobilmeny">${menu}${services}</nav></details>
  </div></header>`;
}
const covers: Record<string,keyof typeof estatePhotos> = {
  'om-dona-anna':'heritageTree','kunnskap-og-boker':'branches', 'laer-a-smake-olivenolje':'green',
  'laer-a-smake-vin':'grove','olivenolje-fra-biar':'wholeTree','tidlig-hostet-olivenolje':'mixed',
  'olivenolje-for-restauranter':'dark','bordoliven-fra-biar':'green', 'raiz-antigua':'hollow',
  'verde-alto':'mixed','verde-vivo':'green','cocina-viva':'branches','mesa-gordal-noble':'color',
  produkter:'color', guider:'grove', personvern:'roots', magasin:'wholeTree', artikler:'green',
  blogg:'heritageTree', oppskrifter:'branches'
};
export function coverFor(slug: string) {
  return estatePhotos[covers[slug] || 'grove'];
}
export function navSection(slug: string) {
  if (['produkter','verde-alto','verde-vivo','cocina-viva','mesa-gordal-noble','raiz-antigua'].includes(slug)) return '/produkter';
  if (slug==='om-dona-anna') return '/om-dona-anna';
  return slug==='personvern' ? '' : '/kunnskap-og-boker';
}
const topics: Record<string, string> = {
  'gardsliv':'Livet på landet','olivenproduksjon':'Fra tre til flaske',
  'regenerativt-landbruk':'Regenerativt landbruk','selvforsyning':'Selvforsyning','var-historie':'Vår historie'
};
export function theme(tags: unknown) {
  const key = Object.keys(topics).find(k=>Array.isArray(tags) && tags.includes('tema:'+k));
  return key ? { name: topics[key], url:'/livet-pa-landet?type=artikler&amp;tema='+key+'#tema' } : undefined;
}
export function readingLinks(slug: string, tags: unknown) {
  const related: Record<string,[string,string]> = {
    'arbeid-i-en-olivenlund':['olivenaret-i-biar','Følg oliventreet gjennom året'],
    'olivenaret-i-biar':['arbeid-i-en-olivenlund','Hva krever en olivenlund av arbeid?'],
    'fra-oliven-til-olje-pa-mollen':['kilo-oliven-per-liter-olje','Hvor mye frukt går det til en liter olje?'],
    'kilo-oliven-per-liter-olje':['fra-oliven-til-olje-pa-mollen','Fra høstekasse til mølle'],
    'honer-i-olivenlunden-rotasjon':['plantedekke-i-olivenlunden','Hva vokser mellom trærne?'],
    'plantedekke-i-olivenlunden':['honer-i-olivenlunden-rotasjon','Høner i olivenlunden'],
    'dyrke-hvitlok-i-spania':['selvforsynt-med-olivenolje','Kan en familie lage sin egen olivenolje?'],
    'selvforsynt-med-olivenolje':['dyrke-hvitlok-i-spania','Dyrk hvitløk i Spania'],
    'hvorfor-vi-valgte-biar':['changlot-real-i-biar','De gamle Changlot Real-trærne i Biar'],
    'changlot-real-i-biar':['hvorfor-vi-valgte-biar','Hvorfor vi valgte Biar']
  };
  const pair=related[slug];
  const topic=theme(tags);
  return `<nav class="read-on" aria-label="Les videre">
    ${pair?'<a href="/blogg/'+pair[0]+'">'+pair[1]+'</a>':''}
    ${topic?'<a href="'+topic.url+'">Tema · '+topic.name+'</a>':''}
    <a href="/kunnskap-og-boker">Kunnskap og bøker</a></nav>`;
}
