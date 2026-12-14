import { treeStories, treeTitle, treePath } from './treeYear.js';
import { estatePhotos } from './estatePhotos.js';

const links = [
  ["Gården","/#estate"],["Oljesmaking","/#oljesmaking"],["Produkter","/produkter"],
  ["Historien","/om-dona-anna"],["Kunnskap","/kunnskap-og-boker"],["Livet på landet","/livet-pa-landet"]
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
  produkter:'color', guider:'grove', personvern:'roots', artikler:'green',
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
  'gardsliv':'Livet på landet','familieliv':'Familieliv på gården','matglede':'Matglede og oppskrifter','olivenproduksjon':'Fra tre til flaske',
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
    ${slug==='ett-tre-i-biar'?`<a href="${treePath}#fotolek">Prøv fotoleken · Finner du igjen treet?</a>`:''}
    ${treeStories.includes(slug)?`<a href="${treePath}">Følg serien · ${treeTitle}</a><a href="${treePath}#navn">Hva skal vi kalle treet?</a>`:''}
    ${pair?'<a href="/blogg/'+pair[0]+'">'+pair[1]+'</a>':''}
    ${topic?'<a href="'+topic.url+'">Tema · '+topic.name+'</a>':''}
    <a href="/kunnskap-og-boker">Kunnskap og bøker</a></nav>`;
}

const choices = [
  ["harvest","Når plukker vi olivenene?","Se etter flere farger på samme gren. Frukten kan modne i ulikt tempo på ett og samme tre.","/tidlig-hostet-olivenolje","Les om valget av høstedag"],
  ["mill","Fra høstekasse til oljemølle","Se for deg at bilen er full av oliven. Hvor lenge må kassene vente før møllen kan ta dem imot? Det er verdt å avklare før den første frukten plukkes.","/blogg/fra-oliven-til-olje-pa-mollen","Følg olivenene inn på møllen"],
  ["taste","Smak to oljer hjemme","Be noen skjenke to oljer i hvert sitt glass uten å vise deg flaskene. Lukt på begge før du smaker. Hva merker du først?","/laer-a-smake-olivenolje","Prøv smakeøvelsen"]
];
export const choiceAssets = '<link rel="stylesheet" href="/donaanna-choices.css"><link rel="stylesheet" href="/donaanna-letter.css"><script defer src="/donaanna-letter.js"></script><script defer src="/donaanna-choices.js?v=3"></script>';
export function storyChoice(currentPath = "") {
  if (currentPath === "/blogg/bordoliven-olivia-os" || currentPath === "/brev") {
    return `<section class="da-choice" id="stem" aria-labelledby="da-question">
      <div><span class="da-small">Smakspanelet · Doña Anna</span>
      <h2 id="da-question">Hvilken smak vil du ha på bordoliven?</h2>
      <p>Velg én favoritt. Vi tar med oss svarene når vi velger neste smak vi vil utforske i Biar.</p>
      ${currentPath === "/brev" ? '<a class="da-panel-story" href="/blogg/bordoliven-olivia-os">Les hvordan vi prøver oss frem med sitron →</a>' : ""}
      <noscript>Slå på JavaScript for å stemme.</noscript></div>
      <div><form hidden aria-labelledby="da-question">
        ${[["sitron","Sitron"],["rosmarin","Rosmarin"],["hvitlok","Hvitløk"],["chili","Chili"]].map(([value,label])=>`<label><input required type="radio" name="topic" value="${value}"><span>${label}</span></label>`).join("")}
        <button type="submit">Stem på min favoritt <span aria-hidden="true">→</span></button>
        <small>Vi teller stemmer per dag og smak uten navn eller e-post. <a href="/personvern">Personvern</a></small>
      </form><div role="status" aria-live="polite" tabindex="-1"></div>
        <p data-taste-note hidden></p>
        <div class="da-flavour-tally" data-tally hidden aria-live="polite">
          <p data-tally-summary></p>
          ${["Sitron","Rosmarin","Hvitløk","Chili"].map((label,i)=>`<div data-result="${i}" hidden><span>${label}</span><meter min="0" max="1" value="0" aria-label="${label}"></meter><span data-count></span></div>`).join("")}
        </div>
      </div>
    </section>`;
  }
  return `<section class="da-choice" id="velg" aria-labelledby="da-question">
    <div><span class="da-small">Anna &amp; Freddy · Biar</span>
      <h2 id="da-question">Hva vil du se mer av fra gården?</h2>
      <p>Vi tar med oss ønskene deres når vi planlegger neste historie. Velg ett tema og få et tips med én gang.</p>
    </div>
    <div>
      <form hidden aria-labelledby="da-question">
        ${choices.map(([value,label])=>`<label><input required type="radio" name="topic" value="${value}"><span>${label}</span></label>`).join("")}
        <button type="submit">Send mitt ønske <span aria-hidden="true">→</span></button>
        <small>Vi teller svar per dag og tema, uten navn eller e-post. <a href="/personvern">Personvern</a></small>
      </form>
      <div role="status" aria-live="polite" tabindex="-1"></div>
      ${choices.map(([value,,tip,url,label])=>`<div data-tip="${value}" hidden>
        <p>${tip}</p>
        <a class="da-tip-link" href="${url===currentPath?'/livet-pa-landet?type=artikler#tema':url}">${url===currentPath?'Finn flere historier fra gården':label} →</a>
      </div>`).join("")}
      <div class="da-networks"><a href="https://www.instagram.com/dona_anna_olives/" target="_blank" rel="noopener noreferrer">Følg oss på Instagram ↗</a>
        <a href="https://www.facebook.com/groups/1837377830741494" target="_blank" rel="noopener noreferrer">Bli med i Facebook-gruppen ↗</a></div>
      <noscript>Del gjerne ønsket ditt med oss på Instagram eller i Facebook-gruppen.</noscript>
    </div>
  </section>`;
}

export const renderFarmLetter = (standalone = false) => `<section class="da-letter" id="nyhetsbrev" aria-label="Brev fra olivenlunden">
  <small>Anna &amp; Freddy · Biar</small>
  ${standalone ? '<h1>Brev fra olivenlunden</h1>' : '<h2>Brev fra olivenlunden</h2>'}
  <p>Hva skjer mellom blomstring og høsting? Få små historier fra gården, oppskrifter og nyheter om oljene og bordolivenene våre.</p>
  <form hidden method="post">
    <label>E-postadresse<input type="email" name="address" required maxlength="254" autocomplete="email" placeholder="din@epost.no"></label>
    <input type="text" name="website" tabindex="-1" hidden autocomplete="off" aria-hidden="true">
    <label class="da-agree"><input type="checkbox" required name="consent"> Ja, jeg vil motta Brev fra olivenlunden med historier, oppskrifter og produktnyheter fra Doña Anna på e-post.</label>
    <label hidden data-confirm>Engangskode fra e-posten<input name="pin" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" autocomplete="one-time-code"></label>
    <button type="submit">Send meg en kode →</button>
    <button type="button" hidden>Endre e-postadresse</button>
  </form>
  <div role="status" tabindex="-1" aria-live="polite"></div>
  <noscript>Slå på JavaScript for å melde deg på.</noscript>
  <p class="da-note">Påmeldingen er frivillig. Du kan melde deg av i hvert brev. <a href="/personvern">Personvern</a></p>
</section>`;

export const farmLetter = renderFarmLetter();
