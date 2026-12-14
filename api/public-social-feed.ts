import { photoCalendar, treePath, treeStories, treeTitle, yearFeature } from '../data/treeYear.js';
import { masthead, fonts, choiceAssets, renderFarmLetter, farmLetter, storyChoice } from '../data/publicEditorial.js';
import { estatePhotos, publishedEstatePhoto } from '../data/estatePhotos.js';
import type { IncomingMessage, ServerResponse } from "http";
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] || c));
function safeUrl(v: unknown, facebook = false) {
  try { const u = new URL(String(v)); return u.protocol === "https:" && !u.username && !u.password && (facebook ? u.hostname === "www.facebook.com" : u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/")) ? u.href : ""; } catch { return ""; }
}
const topics = [
  {
    key: "gardsliv", name: "Livet på landet",
    title: "Året i olivenlunden",
    paragraphs: [
      "På gården i Biar kan ett olivenår strekke seg over to kalenderår. Innhøstingen som begynte i desember 2025, fortsatte inn i januar. Noen måneder senere var trærne i blomst igjen.",
      "Her samler vi glimt fra hverdagen mellom innhøstingene, fra arbeidet ute blant trærne til det som står på kjøkkenbordet."
    ]
  },
  {
    key: "familieliv", name: "Familieliv på gården",
    title: "Mellom to oliventrær",
    paragraphs: ["Hva får et barn øye på i en olivenlund? Anna og Freddy deler små historier om å følge årstidene sammen med familien i Biar."]
  },
  {
    key: "matglede", name: "Matglede og oppskrifter",
    title: "Fra olivenlunden til kjøkkenbordet",
    paragraphs: ["Bli med på kjøkkenet hos Doña Anna i Biar. Her deler vi oppskrifter, små smakstester og ideer til nye varianter av bordoliven."]
  },
  {
    key: "olivenproduksjon", name: "Fra tre til flaske",
    title: "Når skal olivenene plukkes?",
    paragraphs: [
      "En flaske olivenolje forteller noe om valgene som ble tatt før frukten forlot treet. Ett av dem er når innhøstingen skal begynne. Hva betyr noen uker fra eller til for smaken og mengden olje vi får ut?",
      "Følg olivenene fra innhøstingen i Biar til kjøkkenet hjemme. Her finner du også råd om å velge olje og ta vare på smaken etter at flasken er åpnet."
    ]
  },
  {
    key: "regenerativt-landbruk", name: "Regenerativt landbruk",
    title: "Hva skjer mellom trærne når det regner?",
    paragraphs: [
      "Etter en regnbyge er det verdt å se ned. Hvor ligger det igjen små dammer? Hvor har vannet laget renner? Og hvor har det tatt med seg jord på vei nedover bakken?",
      "En enkel måte å følge utviklingen på er å velge to faste steder i lunden, ett med plantedekke og ett med bar jord. Ta bilder fra samme vinkel etter regn, og noter hvor lenge bakken holder seg fuktig. Ta også med helning og skygge i notatene. De kan forklare forskjeller som ellers er lette å tilskrive plantedekket.",
      "I Biar er det også et sommerspørsmål. Hvor lenge skal vegetasjonen mellom trærne få vokse når både den og oliventrærne trenger vann? Det er et av spørsmålene vi vil utforske her."
    ]
  },
  {
    key: "selvforsyning", name: "Selvforsyning",
    title: "Hvor mye av middagen kan komme fra egen jord?",
    paragraphs: [
      "Begynn med en middag du lager ofte. Til pasta med hvitløk, chili og olivenolje kan oljen komme fra gården. Hva ville det kreve å dyrke hvitløken og chilien også?",
      "Skriv ned hvor mye du bruker i løpet av en måned. Sett av et lite bed, og før en enkel oversikt over vann, arbeidstimer og det du faktisk høster. Ta med hvor mye du klarer å tørke eller lagre til senere.",
      "Da har du et konkret mål for neste sesong. Kanskje et lite bed dekker hele årets behov for chili, mens det er hvitløken som fortjener mer plass."
    ]
  },
  {
    key: "var-historie", name: "Vår historie",
    title: "Hvorfor ble det oliventrær i Biar?",
    paragraphs: [
      "Før valget falt på Biar, så vi på områder i Andalucía, blant annet Almería, og langs Costa Blanca. Vi leste oss opp på appelsiner, sitroner, mandler og oliven. Vi prøvde å forestille oss hvordan det ville være å leve med hver av dem gjennom et helt år.",
      "To ting trakk oss mot oliventrærne. Vi liker å se på dem året rundt, og vi er glade i god olivenolje. Tanken på å sette en flaske fra egne trær på bordet gjorde valget lettere.",
      "I dag har vi knapt 60 000 kvadratmeter i Biar. Blant trærne står rundt 40 av sorten Changlot Real som er over hundre år gamle. Noe av det fineste med gården er at vi kan lære av folk i området som hjelper oss med beskjæringen."
    ]
  }
];

// Only selected editorial stories. A commercial feed can never populate this tab.
const reading = [
  ["10000-m2-hva-gjor-du-med-plassen", "10 000 m² – hva gjør du egentlig med all den plassen?",
    "En kjøkkenhage ved døren, et par frukttrær og et stykke jord som får ligge i fred. Hvor ville du begynt?", "farming-1", "Oliventrær og høner i et åpent landskap"],
  ["et-annet-tempo-vanlig-tirsdag-innlandet", "Et annet tempo – slik kan en vanlig tirsdag i innlandet se ut",
    "Kaffekoppen i morgensola er lett å se for seg. Hvordan går resten av dagen når du har en landsby og en hage å bli kjent med?", "2olive-trees", "Et dekket bord i skyggen av et oliventre"],
  ["ferske-egg-frukttraer-mer-selvberget-liv", "Ferske egg, frukttrær og et mer selvberget liv",
    "Hva om den første turen om morgenen går ut for å hente egg? Om gleden ved dyrehold og arbeidet som følger med, også når du skal på ferie.", "farming-4", "Høner under oliventrær ved et flyttbart hønsehus"],
  ["fra-supermarked-til-egen-hage", "Fra supermarked til egen hage – hvor mye kan du egentlig dyrke?",
    "Start med det du savner mest når du står ved kjøkkenbenken. En håndfull urter eller en solmoden tomat kan være grunn nok til å lage det første bedet.", "regenerative-farming", "Grønne vekster mellom radene i en olivenlund"],
  ["fra-blank-tomt-til-eget-landskap", "Fra blank tomt til ditt eget lille landskap",
    "Før du planter det første treet, kan det lønne seg å tilbringe en sommer på tomten. Kanskje er det et helt annet sted enn du trodde som trenger skygge.", "farming-3", "Vanning mellom radene av oliventrær"],
  ["nar-familien-kommer-pa-besok", "Når familien kommer på besøk – hva stor tomt faktisk gir deg",
    "Et langbord i skyggen og en krok der det er stille. Når tre generasjoner deler ferien, betyr avstanden mellom de to stedene mer enn man skulle tro.", "olive-trees", "En landeiendom omgitt av trær og lavendel"]
];

const header = masthead("/livet-pa-landet");
const profile = `<aside class="profile" id="freddy" aria-labelledby="byline">
  <div class="wrap profile-inner">
    <img src="https://www.zenecohomes.com/assets/freddy-bremseth.jpg" alt="Freddy Bremseth" loading="lazy" decoding="async" onerror="this.remove()">
    <div><p class="kicker">Menneskene bak Doña Anna</p>
    <h2 id="byline">Freddy Bremseth</h2>
    <p>Anna og jeg eier olivengården i Biar. Da vi skulle velge hva vi ville dyrke, leste vi oss opp på alt fra sitroner til mandler. Vi endte med oliven fordi vi er glade i god olivenolje og liker å se på trærne året rundt.</p>
    <p>Hvor faller skyggen i juli, og hvor blir det av vannet når det regner? Det er spørsmål jeg tar med meg fra gården inn i arbeidet mitt som rådgiver for <a href="https://soleada.no/">Soleada</a>. Gjennom <a href="https://www.pinosoecolife.com/om-freddy">PinosoEcoLife</a> formidler jeg boliger og tomter i innlandet. For dem som helst vil bo ved kysten, jobber jeg også med <a href="https://www.zenecohomes.com/">ZenEcoHomes</a> på Costa Blanca.</p>
    <p>Jeg skriver også om det vi dyrker og spiser. I <a href="https://books.freddybremseth.com/">bokkatalogen min</a> finner du blant annet <cite>Birøkt og oliven i hjertet av Alicante</cite> og <cite>Fra jord til bord</cite>.</p>
    </div>
  </div>
</aside>`;
const footer = `<footer class="da-footer" aria-label="Doña Anna – kontakt og lenker"><div class="da-footer-inner"><div class="da-footer-grid"><div><div class="da-footer-brand"><img class="da-footer-mark" src="/labels/dona-anna-figure.svg" alt="" loading="lazy"><div><span class="da-footer-wordmark">DOÑA ANNA</span><span class="da-footer-kicker">Fra olivenlunden i Biar · Alicante</span></div></div><p class="da-footer-story">Oliven, jord og ekte mennesker. Doña Anna vokser frem på gården vår i Biar. Bli bedre kjent med oljene, oppdag historien og besøk oss for en personlig smaksopplevelse.</p><a class="da-footer-feature" href="/#oljesmaking">Opplev oljesmaking på gården →</a><div class="da-footer-social"><span class="da-footer-social-label">Følg oss</span><a class="da-footer-social-link" href="https://www.facebook.com/groups/1837377830741494" target="_blank" rel="noopener noreferrer" aria-label="Doña Anna olivenfellesskap på Facebook"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.98H7.9V12h2.54V9.8c0-2.5 1.49-3.88 3.77-3.88 1.1 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.9h-2.34v6.98A10 10 0 0 0 22 12Z"/></svg>Facebook · olivenfellesskapet</a><a class="da-footer-social-link" href="https://www.instagram.com/dona_anna_olives/" target="_blank" rel="noopener noreferrer" aria-label="Doña Anna på Instagram"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>Instagram · @dona_anna_olives</a></div></div><div><h2 class="da-footer-heading">Opplev og utforsk</h2><ul class="da-footer-links"><li><a href="/#oljesmaking">Oljesmaking og gårdsbesøk</a></li><li><a href="/#estate">Vår olivengård i Biar</a></li><li><a href="/produkter">Oljer og produkter</a></li><li><a href="/kunnskap-og-boker">Kunnskap og bøker</a></li><li><a href="/laer-a-smake-olivenolje">Lær å smake olivenolje</a></li><li><a href="/livet-pa-landet?type=artikler#tema">Artikler fra gården</a></li></ul></div><div><h2 class="da-footer-heading">For restauranter og faghandel</h2><ul class="da-footer-links"><li><a href="/#b2b">Samarbeid og B2B</a></li><li><a href="/olivenolje-for-restauranter">Olivenolje til restauranter</a></li><li><a href="/#tasting">Be om smaksprøve</a></li><li><a href="mailto:info@donaanna.com?subject=B2B%20Do%C3%B1a%20Anna">Kontakt bedriftsavdelingen</a></li></ul></div><div><h2 class="da-footer-heading">Kontakt og besøk</h2><div class="da-footer-contact"><div class="da-footer-contact-item"><span class="da-footer-contact-symbol" aria-hidden="true">✉</span><a href="mailto:info@donaanna.com">info@donaanna.com</a></div><div class="da-footer-contact-item"><span class="da-footer-contact-symbol" aria-hidden="true">⌖</span><div>Olivenlunden vår<br>Biar, Alicante, Spania<span class="da-footer-mapnote">Privat gård · besøk etter avtale</span></div></div><div class="da-footer-contact-item"><span class="da-footer-contact-symbol" aria-hidden="true">↗</span><div><a href="https://www.google.com/maps/search/?api=1&amp;query=Biar%2C%20Alicante%2C%20Spain" target="_blank" rel="noopener noreferrer">Se Biar på Google Maps</a><span class="da-footer-mapnote">Kartet viser området, ikke nøyaktig gårdsadresse</span></div></div><div class="da-footer-contact-item"><span class="da-footer-contact-symbol" aria-hidden="true">☎</span><span>Telefon oppgis ved avtale</span></div></div></div></div><div class="da-footer-rule"></div><div class="da-footer-bottom"><span>© 2026 Doña Anna · Anna &amp; Freddy · Biar, Alicante</span><nav class="da-footer-bottom-links" aria-label="Bunntekst og juridisk"><a href="/om-dona-anna">Historien vår</a><a href="/personvern">Personvern</a><a href="https://www.freddybremseth.com/" target="_blank" rel="noopener noreferrer">FreddyBremseth.com</a><a href="https://www.pinosoecolife.com/" target="_blank" rel="noopener noreferrer">Pinoso Eco Life</a></nav></div></div></footer>`;

type Topic = typeof topics[number];
type Row = { slug:string; title:string; summary:string; destination_id:string; published_at:string; image_url:string; tags?:string[] };
type Post = { id?:string; brand:string; title:string; text:string; images?:unknown[]; platforms?:string[]; publishedAt:string; permalink?:string; readingPath?:string };
function articleUrl(key="") {
  return "/livet-pa-landet?type=artikler"+(key?"&tema="+key:"");
}
function topicMenu(topic?: Topic, inland=false) {
  const active = inland ? "pinosoecolife" : (topic?.key || "");
  const link = (key: string, label: string) =>
    `<a href="${esc(articleUrl(key))}#tema"${active===key?' aria-current="page"':''}>${esc(label)}</a>`;
  return `<nav class="topics" aria-label="Velg tema">${link("", "Alle fra gården")}${topics.map(t=>link(t.key,t.name)).join("")}${link("pinosoecolife","PinosoEcoLife")}</nav>` +
    (inland ? `<section class="guide"><p class="kicker">Utvalgt fra PinosoEcoLife</p><h2>Hva ville du gjort med en hektar?</h2>
      <p>På gården vår i Biar står det oliventrær. På din jord kunne det kanskje vært en kjøkkenhage, et hønsehus eller plass til hele familien rundt ett bord. Her er seks fortellinger fra <a href="https://www.pinosoecolife.com/magasin">PinosoEcoLife</a> om å bo på landet i Spania.</p></section>`
    : topic ? `<section class="guide"><h2>${esc(topic.title)}</h2>${topic.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join("")}
      ${topic.key==="var-historie"?'<a href="/om-dona-anna">Mer om Doña Anna →</a>':""}</section>` : "");
}
const dateLabel = (value:string) => Number.isFinite(Date.parse(value))
  ? new Date(value).toLocaleDateString("nb-NO",{day:"numeric",month:"short",year:"numeric",timeZone:"Europe/Madrid"}) : "";
const arrow = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h14m-6-6 6 6-6 6"/></svg>';
const picture = (src:string,alt:string) => src ? `<img class="cover" loading="lazy" decoding="async" src="${esc(src)}" alt="${esc(alt)}" onerror="this.remove()">` : "";
function story(href:string,title:string,intro:string,image:string,alt:string,category:string,date="") {
  return `<article class="story"><a href="${esc(href)}">${picture(image,alt)}
    <div class="meta"><span>${esc(category)}</span>${date?'<span>'+esc(date)+'</span>':""}</div>
    <h2>${esc(title)}</h2><p class="intro">${esc(intro)}</p>
    <span class="read">${date?"Les artikkelen":"Les hos PinosoEcoLife"} ${arrow}</span></a></article>`;
}
function farmArticle(row:Row) {
  if (!/^[a-z0-9][a-z0-9-]{0,89}$/.test(row.slug || "") ||
    !["artikler","blogg"].includes(row.destination_id)) return "";
  const photo = publishedEstatePhoto(row.image_url);
  const category = topics.find(t=>Array.isArray(row.tags) && row.tags.includes("tema:"+t.key));
  return story("/"+row.destination_id+"/"+row.slug,row.title,row.summary,photo?.src || safeUrl(row.image_url),
    photo?.alt || "",category?.name || "Doña Anna",dateLabel(row.published_at));
}
// Use local estate photography as a teaser for repeated covers. Keep the
// actual social image, including its original frame, inside the open post.
// Curated summaries for archived posts without a verified article reference.
// The external post stays intact. The journal points to the current reading instead.
const archiveReading:Record<string,[string,string,string]> = {
  "e0649cbe-c7b2-4501-bbdf-a94f463459c2": [
    "/artikler/hvordan-velge-god-olivenolje",
    "Hva forteller etiketten?",
    "Ta frem flasken du har hjemme. Hvor kommer olivenene fra, og hvilke opplysninger finner du om innhøstingen?"
  ],
  "bf4c585a-662a-4233-ae07-8615aec89c4f": [
    "/blogg/varen-i-olivenlunden-biar",
    "Da lunden sto i blomst",
    "Se tilbake på våren i Biar, fra de første små blomstene til en enkel rett med hvitløk og olivenolje."
  ],
  "9694ea3d-2703-45af-ac73-a9d04c83d7e0": [
    "/artikler/hvordan-velge-god-olivenolje",
    "Når du står foran oljehyllen",
    "To flasker kan ligne på hverandre uten å gi deg samme informasjon. Se hvilke opplysninger du kan bruke for å velge."
  ],
  "21063f65-d203-40fa-9dbc-e090199d9f67": [
    "/tidlig-hostet-olivenolje",
    "Hva betyr høstetidspunktet?",
    "Når frukten skifter farge, må vi vurdere både utbytte og smak. Hva er det egentlig vi ser etter?"
  ],
  "925083b2-4393-474b-8f20-9ed260e14e12": [
    "/artikler/hvordan-velge-god-olivenolje",
    "Sju ting å sjekke før du kjøper olje",
    "Opphav, dato og oppbevaring gir flere holdepunkter enn utseendet på flasken alene."
  ],
  "52c351e2-5a04-463a-a44d-611ee13bb45f": [
    "/blogg/varen-i-olivenlunden-biar",
    "Små hvite blomster i Biar",
    "Etter vinterens innhøsting er det lett å gå forbi de første vårtegnene. Se nærmere på en gren."
  ],
  "d980ddcc-acf4-40da-ae46-7f444ada034a": [
    "/blogg/olivenaret-i-biar",
    "Fra blomst til oliven",
    "Hvordan ser det samme treet ut når våren er over? Følg en gren videre gjennom året."
  ],
  "b4153b44-4f1b-4c3b-a223-78cf166b078b": [
    "/blogg/changlot-real-i-biar",
    "Blant de gamle trærne",
    "En knudrete stamme vekker mange spørsmål. Her forteller vi om Changlot Real og tilknytningen til området rundt Biar."
  ],
  "b6b272fe-04a0-4f35-bc8e-c845eefd2ed1": [
    "/verde-alto",
    "Verde Alto på kjøkkenet",
    "Hva slags olje vil vi ha på bordet til hverdags? Her kan du lese om tanken bak Verde Alto og hvor langt vi har kommet."
  ],
  "2a260e28-228b-4928-adf2-83dc39b9660a": [
    "/blogg/olivenaret-i-biar",
    "Morgenlys over olivengrenene",
    "Fargen på olivenene forandrer seg gjennom sesongen. Vet du hvilke andre tegn på modning du kan se etter?"
  ],
  "8eb156f5-f255-492b-a89d-5bd816c3edd4": [
    "/blogg/olivenaret-i-biar",
    "De første skuddene",
    "En liten forandring ytterst på en gren er begynnelsen på et nytt olivenår."
  ],
  "becab48b-84f0-4b7e-8882-5f35ec4c7622": [
    "/verde-alto",
    "En olje til hverdagsmaten",
    "Hvilken rett lager du oftest med olivenolje? Les om hva vi ser etter i en olje som skal brukes til mange slags mat."
  ],
  "6fd63e9c-0340-40ce-b527-5719f0c09413": [
    "/blogg/hvorfor-vi-valgte-biar",
    "Hvorfor en olivenlund?",
    "Det var noe ved oliventrærne som fikk oss til å velge Biar. Her er historien om veien hit."
  ],
  "a6c7f68d-c240-4956-94e3-e4810282696a": [
    "/om-dona-anna",
    "Et vindu inn til gården",
    "Vi ville vise mer av livet bak olivenoljen. Bli kjent med Anna og Freddy og stedet vi valgte i Alicante."
  ],
  "ba4a672c-b1aa-4ca6-bdf9-61fab71c5351": [
    "/olivenolje-for-restauranter",
    "Hva trenger kokken å vite?",
    "Smak, opprinnelse og sporbarhet er viktige spørsmål når oljen skal brukes på et profesjonelt kjøkken."
  ],
  "09b432fe-3d63-4782-a167-51aa56b2d8d2": [
    "/blogg/plantedekke-i-olivenlunden",
    "Før blomstringen",
    "Når vi ser opp mot grenene, er det lett å glemme det som vokser på bakken. Når bør vi slå mellom trærne?"
  ],
  "ad7f3a18-2c43-4564-b2c9-7187acd64388": [
    "/blogg/arbeid-i-en-olivenlund",
    "Hvor mye arbeid ligger i et olivenår?",
    "Før den første kassen fylles, er det allerede lagt ned mange arbeidstimer. En prøverunde på ti trær gir et sted å begynne."
  ],
  "13afe55f-2977-4b74-b5ad-2c449023fc16": [
    "/blogg/fra-oliven-til-olje-pa-mollen",
    "Når den første kassen er full",
    "Hva skjer fra olivenene er plukket til de kommer inn på møllen? Her følger vi frukten gjennom de neste timene."
  ]
};
const continuation:Record<string,string> = {
  "/brev":"Få Brev fra olivenlunden",
  "/blogg/bordoliven-olivia-os":"Hvor mye sitron tåler en oliven?",
  "/blogg/sma-skritt-i-biar":"Små skritt i Biar",
  "/blogg/julegave-fra-kjokkenet":"En julegave fra kjøkkenet",
  "/blogg/lydene-i-olivenlunden":"Lytt til olivenlunden",
  "/blogg/olje-til-restesuppe":"Olivenolje i restesuppen",
  "/blogg/fire-bilder-fra-samme-sted":"Fire bilder fra samme sted",
  "/blogg/hul-stamme-i-biar":"Et oliventre med hul stamme",
  "/blogg/smaksord-olivenolje":"Sett ord på smaken av olivenolje",
  "/blogg/hvorfor-oliventraer":"Hvorfor oliventrær?",
  "/blogg/vinaigrette-i-glass":"Lag vinaigrette i et glass",
  "/blogg/regn-i-olivenlunden":"Regn i olivenlunden",
  "/blogg/forste-flaske-fra-eget-tre":"Den første flasken fra eget tre",
  "/blogg/ett-tre-i-biar":"Følg ett tre i Biar",
  "/blogg/olje-pa-poteten":"Olivenolje på poteten",
  "/artikler/hvordan-velge-god-olivenolje":"Sju råd når du skal velge olje",
  "/blogg/varen-i-olivenlunden-biar":"Våren i olivenlunden",
  "/olivenolje-for-restauranter":"Olivenolje for restauranter",
  "/om-dona-anna":"Historien om Anna og Freddy",
  "/laer-a-smake-olivenolje":"Prøv en oljesmaking hjemme",
  "/olivenolje-fra-biar":"Bli kjent med olivenolje fra Biar",
  "/tidlig-hostet-olivenolje":"Hva betyr tidlig høsting?",
  "/raiz-antigua":"Les om Raíz Antigua",
  "/verde-vivo":"Les om Verde Vivo",
  "/verde-alto":"Les om Verde Alto",
  "/kunnskap-og-boker":"Utforsk kunnskap og bøker",
  "/blogg/olivenaret-i-biar":"Følg et oliventre gjennom året",
  "/blogg/arbeid-i-en-olivenlund":"Beregn arbeidet i en olivenlund",
  "/blogg/kilo-oliven-per-liter-olje":"Regn fra kilo til liter",
  "/blogg/fra-oliven-til-olje-pa-mollen":"Følg olivenene til møllen",
  "/blogg/dyrke-hvitlok-i-spania":"Prøv med 20 hvitløksfedd",
  "/blogg/selvforsynt-med-olivenolje":"Hvor mye olivenolje bruker du?",
  "/blogg/plantedekke-i-olivenlunden":"Når bør plantedekket slås?",
  "/blogg/honer-i-olivenlunden-rotasjon":"Når bør hønene flyttes?",
  "/blogg/hvorfor-vi-valgte-biar":"Hvorfor valgte vi Biar?",
  "/blogg/changlot-real-i-biar":"Bli kjent med Changlot Real"
};
function exploreGrove() {
  const trails = [
    [estatePhotos.heritageTree, treePath, "Følg ett tre", "Et år med vårt oliventre"],
    [estatePhotos.grove, "/blogg/arbeid-i-en-olivenlund", "Hverdagen i Biar", "Hva gjør vi mellom to innhøstinger?"],
    [estatePhotos.mixed, "/blogg/fra-oliven-til-olje-pa-mollen", "Fra tre til mølle", "Følg en kasse oliven"]
  ] as const;
  return `<section class="wrap da-explore" aria-label="Oppdag gården">
    <nav aria-label="Snarveier fra gården"><a href="#tema">Siste innlegg ↓</a><a href="/livet-pa-landet?type=artikler#tema">Alle artikler →</a><a href="#min-lund">Min egen olivenlund ↓</a><a href="/brev">Brev fra olivenlunden →</a></nav>
    <div class="da-photo-paths">${trails.map(([photo,url,label,title])=>
      `<a href="${url}"><img src="${photo.src}" alt="${photo.alt}" loading="lazy" width="480" height="320"><small>${label}</small><strong>${title} →</strong></a>`).join("")}</div>
    <nav aria-label="Opplevelser fra gården"><a href="/livet-pa-landet?type=artikler&amp;tema=matglede#tema">Mat og oppskrifter →</a><a href="/blogg/dyrke-hvitlok-i-spania">Dyrk selv →</a><a href="/oliventreet#fotolek">Prøv fotoleken →</a><a href="#gardsdagbok">Gårdsdagbok ↓</a><a href="#velg">Hva vil du lese om? ↓</a></nav>
  </section>`;
}

function grovePlanner() {
  return `<section id="min-lund" class="da-grove" aria-labelledby="grove-title">
    <div><p class="kicker">Fra Biar til din egen hage</p><h2 id="grove-title">Min egen olivenlund</h2>
    <p>Hvor mange trær ser du for deg? Prøv å planlegge én arbeidsøkt. Du velger selv avstand og tid per tre.</p>
    <a href="/livet-pa-landet?type=artikler&amp;tema=selvforsyning#tema">Les om selvforsyning →</a>
    <a href="https://www.pinosoecolife.com/selvforsynt-liv/planlegger">Prøv tomteplanleggeren hos Pinoso Eco Life ↗</a></div>
    <div><label>Antall trær<select id="grove-count">${[1,5,25,100,500,1500].map(n=>`<option value="${n}">${n}</option>`).join("")}</select></label>
    <label>Avstand mellom trær og rader (meter)<input type="number" inputmode="decimal" id="grove-gap" value="6" min="0.5" max="50" step="any"></label>
    <label>Minutter per tre i denne økten<input type="number" inputmode="numeric" id="grove-time" value="10" min="1" max="1440"></label>
    <div aria-live="polite"><strong id="grove-result"></strong><p id="grove-tip"></p></div>
    <p class="da-assumptions">Regneeksempel med kvadratisk mønster. Areal = antall × avstand × avstand. Tid = antall × minutter. Veier, pauser og transport kommer i tillegg. Tallene er eksempler, ikke planteråd eller anslag for et helt år.</p>
    <noscript>Slå på JavaScript for å regne ut areal og tid.</noscript></div>
  </section><script defer src="/donaanna-grove.js"></script>`;
}

function fieldNotes() {
  const month = Number(new Intl.DateTimeFormat("en",{month:"numeric",timeZone:"Europe/Madrid"}).format(new Date()));
  const season = month===12 || month<=2
    ? ["Vinter i Biar","Innhøstingen som begynte i desember 2025, fortsatte inn i januar. Hvordan bestemmer vi når frukten er klar?","/tidlig-hostet-olivenolje"]
    : month<=5 ? ["Vår i lunden","Velg en gren og se etter de små blomstene. Følg den samme grenen gjennom fire forandringer.","/blogg/olivenaret-i-biar"]
    : month<=8 ? ["Sommer mellom trærne","Det grønne holder på jorden når regnet kommer. Men hvor mye vann bruker det gjennom sommeren?","/blogg/plantedekke-i-olivenlunden"]
    : ["Høst i Biar","Når olivenene skifter farge, begynner også planleggingen av veien fra tre til mølle. Hvorfor teller timene?","/blogg/fra-oliven-til-olje-pa-mollen"];
  return '<section class="field-notes" id="gardsdagbok" aria-label="Fra gården">' + [
    ["Akkurat nå på gården",...season],
    ["Freddys gårdsdagbok","Hvorfor akkurat oliven?","Anna og jeg leste oss opp på appelsiner, sitroner og mandler. Så begynte vi å tenke på hva vi helst ville sette på vårt eget bord.","/blogg/hvorfor-vi-valgte-biar"],
    ["Fra jord til bord","Et fedd på varmt brød","Gni en ristet brødskive med et halvt hvitløksfedd. Drypp over olivenolje. Tenk om du kunne dyrke hvitløken selv?","/blogg/dyrke-hvitlok-i-spania"]
  ].map(([label,title,lead,url])=>`<a href="${url}"><span>${label}</span><h2>${title}</h2><p>${lead}</p><strong>Les videre ${arrow}</strong></a>`).join("")+'</section>';
}
function readingDestination(post:Post) {
  const legacy = post.id && Object.prototype.hasOwnProperty.call(archiveReading,post.id) ? archiveReading[post.id] : undefined;
  const path = post.readingPath || legacy?.[0] || "";
  return Object.prototype.hasOwnProperty.call(continuation,path) ? path : legacy?.[0] || "";
}
function farmPost(post:Post, recent:string[], instagram=false) {
  if (post.brand !== "donaanna") return "";
  const images = (Array.isArray(post.images)?post.images:[]).map(v=>safeUrl(v)).filter(Boolean);
  const link = safeUrl(post.permalink,true);
  const copy = String(post.text || "").trim();
  if (!copy && !images.length && !link) return "";
  const legacy = post.id && Object.prototype.hasOwnProperty.call(archiveReading,post.id) ? archiveReading[post.id] : undefined;
  const title = legacy ? legacy[1] : post.title && !/^AI-bilde:/i.test(post.title) && !/\b(?:post|reel|article|innlegg)\s*\(/i.test(post.title)
    ? String(post.title) : (copy.split(/[.!?\n]/)[0].slice(0,100) || "Glimt fra gården");
  const body = legacy ? legacy[2] : (copy.startsWith(title+"\n") ? copy.slice(title.length).trim() : copy)
    .replace(/(?:Les videre hos Doña Anna → )?https:\/\/(?:www\.)?donaanna\.com(?:\/\S*)?(?=\s|$)/gi,"").trim();
  const nextPath = readingDestination(post);
  const follow = nextPath ? `<a class="read follow" href="${esc(nextPath)}">${esc(continuation[nextPath])} ${arrow}</a>` : "";
  const channel = ["Facebook","Instagram"].filter(c=>post.platforms?.includes(c)).join(" / ");
  const original = link ? `<a class="original" rel="noopener noreferrer" target="_blank" href="${esc(link)}">Se på Facebook ${arrow}</a>` : "";
  const garden = images[0]?.match(/\/growth\/donaanna\/garden-2026\/(biar-[a-z-]+)-1080x1350[.]jpg$/)?.[1];
  const photo = garden ? Object.values(estatePhotos).find(pic=>pic.src.endsWith("/"+garden+".webp")) : undefined;
  const alternatives = [estatePhotos.color,estatePhotos.green,estatePhotos.heritageTree,estatePhotos.branches,estatePhotos.dark];
  const preview = !images.length || (!instagram && photo && recent.includes(photo.src))
    ? alternatives.find(pic=>!recent.includes(pic.src)) || photo : photo;
  recent.push(preview?.src || images[0] || "");
  if (recent.length>4) recent.shift();
  const extra = (preview && preview === photo ? '<a class="original" target="_blank" rel="noopener noreferrer" href="'+esc(images[0])+'">Se originalbildet '+arrow+'</a>' : "") +
    images.slice(preview && preview!==photo ? 0 : 1).map(img=>picture(img,title)).join("");
  const cover = picture(preview?.src || images[0],preview?.alt || title);
  const linkedCover = nextPath && cover
    ? `<a class="reading-cover" aria-label="${esc(continuation[nextPath])}" href="${esc(nextPath)}">${cover}</a>`
    : cover;
  return `<article class="post">${linkedCover}
    ${legacy || !images.length ? '<small class="illustration">'+[legacy?"Fra arkivet · redaksjonelt sammendrag":"",!images.length?"Illustrasjonsfoto fra gården i Biar":""].filter(Boolean).join(" · ")+'</small>':""}
    <div class="meta"><span>${esc(channel || "Doña Anna")}</span><span>${esc(dateLabel(post.publishedAt))}</span></div>
    <h2>${esc(title)}</h2>${body?'<p class="intro">'+esc(body.slice(0,320))+'</p>':""}
    ${legacy ? `<details class="post-details archive"><summary class="read"><span>Vis originalteksten</span><span>Vis mindre</span><b aria-hidden="true">+</b></summary>
    <p class="archive-note">Dette er et eldre innlegg. Det kan inneholde opplysninger og påstander som ikke er bekreftet. Se den tilknyttede artikkelen for oppdatert informasjon.</p>
    <p class="copy">${esc(copy)}</p>${extra}${original}</details>` : body || extra ? `<details class="post-details"><summary class="read"><span>Les hele innlegget</span><span>Vis mindre</span><b aria-hidden="true">+</b></summary>
    <p class="copy">${esc(body)}</p>${extra}${original}</details>` : original}${follow}
  </article>`;
}

async function fetchArticles(page:number,topic?:Topic) {
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const origin = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  if (!key || !origin) throw new Error("Missing configuration");
  const endpoint = new URL("/rest/v1/website_posts",origin);
  endpoint.search = new URLSearchParams({
    ...(topic ? { tags:"cs.{tema:"+topic.key+"}" } : {}),
    select:"tags,slug,title,summary,image_url,destination_id,published_at",
    brand_id:"eq.donaanna", destination_id:"in.(artikler,blogg)",
    status:"eq.published", published_at:"lte."+new Date().toISOString(),
    order:"published_at.desc,slug.asc", limit:"13", offset:String((page-1)*12)
  }).toString();
  const response = await fetch(endpoint,{headers:{apikey:key,Authorization:"Bearer "+key},signal:AbortSignal.timeout(6000)});
  if (!response.ok) throw new Error("Articles unavailable");
  const rows: Row[] = await response.json();
  return {hasMore:rows.length>12,cards:rows.slice(0,12).map(farmArticle).join("")};
}
async function farmFeed(page:number,instagram=false,deadline=6000):Promise<{items:Post[],hasMore:boolean}> {
  const url = new URL("https://realtyflow.chatgenius.pro/api/public/social-feed");
  url.search = new URLSearchParams({site:"donaanna",source:"donaanna",page:String(page),limit:instagram?"60":"12"}).toString();
  const response = await fetch(url,{signal:AbortSignal.timeout(deadline)});
  if (!response.ok) throw new Error("Feed unavailable");
  const result = await response.json();
  if (!Array.isArray(result.items)) throw new Error("Invalid feed");
  return result;
}

async function latestReading() {
  // Same newest-first feed as /fra-instagram. A slow feed must never block signup.
  try {
    const {items} = await farmFeed(1,true,1250);
    for (const post of items) {
      if (post.brand !== "donaanna" || !post.platforms?.includes("Instagram")) continue;
      const path = readingDestination(post);
      if (path && path !== "/brev" && Object.prototype.hasOwnProperty.call(continuation,path)) {
        const title = String(post.title || "").trim();
        const label = title && title.length<=82 && !/https?:|@|^AI-bilde|^(post|reel|innlegg)\s*\(/i.test(title)
          ? title : continuation[path];
        return {path,label};
      }
    }
  } catch { /* The full archive is always available as a separate link. */ }
  return null;
}

async function fetchFarm(page:number,instagram=false) {
  const result = await farmFeed(page,instagram);
  const recent:string[] = [];
  const feed = instagram ? result.items.filter((p:Post)=>p.brand==="donaanna" && p.platforms?.includes("Instagram")).slice(0,12) : result.items;
  const cards = feed.map((post:Post)=>farmPost(post,recent,instagram)).filter(Boolean);
  if (page===1 && cards.length) cards.splice(3,0,storyChoice());
  return {hasMore:!instagram && result.hasMore===true,cards:cards.join("")};
}

async function yearReading() {
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const origin = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const fallback = '<a href="/livet-pa-landet?type=artikler#tema">Se alle artiklene fra gården <span>Les →</span></a>';
  if (!key || !origin) return fallback;
  try {
    const endpoint = new URL("/rest/v1/website_posts",origin);
    const now = new Date();
    endpoint.search = new URLSearchParams({
      select:"slug,title,brand_id,destination_id,status,published_at",
      slug:"in.("+treeStories.join(",")+")", brand_id:"eq.donaanna", destination_id:"eq.blogg",
      status:"eq.published", published_at:"lte."+now.toISOString(),
      order:"published_at.desc,slug.asc", limit:String(treeStories.length)
    }).toString();
    const response = await fetch(endpoint,{headers:{apikey:key,Authorization:"Bearer "+key},signal:AbortSignal.timeout(2500)});
    if (!response.ok) return fallback;
    const rows = await response.json();
    if (!Array.isArray(rows)) return fallback;
    const seen = new Set<string>();
    const links = rows.filter(r => {
      if (!r || r.brand_id !== "donaanna" || r.destination_id !== "blogg" || r.status !== "published" ||
        typeof r.published_at !== "string" || !(Date.parse(r.published_at) <= now.getTime()) ||
        !treeStories.includes(r.slug) || seen.has(r.slug) || typeof r.title !== "string" || !r.title.trim()) return false;
      seen.add(r.slug);
      return true;
    }).map(r => '<a href="/blogg/'+r.slug+'">'+esc(r.title)+'<span>Les →</span></a>');
    return links.join("") || fallback;
  } catch {
    return fallback;
  }
}

export default async function handler(req: IncomingMessage & {query?: Record<string,string|string[]>},res: ServerResponse) {
  if (req.query?.via === "fotodager") {
    res.writeHead(200, {
      "Content-Type":"text/calendar; charset=utf-8",
      "Content-Disposition":'attachment; filename="Dona-Anna-2027.ics"',
      "Cache-Control":"public, max-age=3600"
    });
    res.end(photoCalendar());
    return;
  }
  if (req.query?.via === "oliventreet") {
    const stories = await yearReading();
    const canonical = "https://www.donaanna.com"+treePath;
    const description = "Følg ett oliventre hos Anna og Freddy i Biar gjennom 2027. Bli med gratis, legg fire fotodager i kalenderen og hent trekortet med tolv oppgaver.";
    const schema = JSON.stringify({"@context":"https://schema.org","@type":"CollectionPage",
      url:canonical,name:treeTitle,description,inLanguage:"nb",image:"https://www.donaanna.com"+estatePhotos.heritageTree.src});
    res.writeHead(200, {"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=0, s-maxage=180"});
    res.end(`<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${treeTitle} i Biar | Doña Anna</title>
    <meta name="description" content="${description}"><link rel="canonical" href="${canonical}">
    <meta property="og:title" content="${treeTitle} · Doña Anna"><meta property="og:description" content="${description}">
    <meta property="og:url" content="${canonical}"><meta property="og:image" content="https://www.donaanna.com${estatePhotos.heritageTree.src}">
    <script type="application/ld+json">${schema}</script>${fonts}${choiceAssets}
    <link rel="stylesheet" href="/donaanna-header.css"><link rel="stylesheet" href="/donaanna-footer.css">
    <link rel="stylesheet" href="/donaanna-tree.css?v=4"><script defer src="/donaanna-analytics.js?v=3"></script>
    <script defer src="/donaanna-tree.js?v=2"></script><script defer src="/donaanna-pilot.js?v=2"></script></head><body>${header}${yearFeature(stories)}
    <div class="year-news">${farmLetter}</div>${footer}</body></html>`);
    return;
  }
  if (req.query?.via === "brev") {
    const latest = await latestReading();
    res.writeHead(200, {"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=0, s-maxage=300"});
    res.end(`<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Brev fra olivenlunden | Doña Anna</title>
    <meta name="description" content="Få brev fra Anna og Freddy med historier fra olivengården i Biar, oppskrifter og nytt om olivenolje og bordoliven.">
    <link rel="canonical" href="https://www.donaanna.com/brev">
    <meta property="og:title" content="Brev fra olivenlunden · Doña Anna">
    <meta property="og:url" content="https://www.donaanna.com/brev">
    <meta property="og:image" content="https://www.donaanna.com/donaanna/garden-2026/biar-olivenlund-blaa-himmel.webp">
    ${fonts}<link rel="stylesheet" href="/donaanna-header.css"><link rel="stylesheet" href="/donaanna-footer.css">${choiceAssets}
    <script defer src="/donaanna-analytics.js?v=3"></script>
    </head><body style="margin:0">${header}<main class="da-invite">
    <nav class="da-shortcuts" aria-label="Fra Instagram og gården">
      ${latest ? `<a class="da-recent" href="${esc(latest.path)}"><span>Fra Instagram</span> ${esc(latest.label)} →</a>` : ""}
      <a href="/fra-instagram">${latest ? "Alle innlegg" : "Finn historien fra Instagram"} →</a>
      <a href="#stem">Stem på en smak ↓</a>
      <a href="${treePath}">${treeTitle} →</a>
    </nav>
    ${renderFarmLetter(true)}
    <figure><img src="/donaanna/garden-2026/biar-olivenlund-blaa-himmel.webp" alt="Olivenlunden i Biar under blå himmel">
    <figcaption><a href="/blogg/sma-skritt-i-biar">Les en historie fra gården · Små skritt i Biar →</a></figcaption></figure>
    <nav class="da-trails" aria-label="Opplev olivenlunden">
      <a href="/livet-pa-landet#film"><span>Film · 18 sek</span>Én lilla oliven blant de grønne →</a>
      <a href="/om-dona-anna"><span>Historien vår</span>Bli kjent med Anna og Freddy →</a>
      ${latest?.path === "/laer-a-smake-olivenolje"
        ? '<a href="/livet-pa-landet#gardsdagbok"><span>Freddys gårdsdagbok</span>Hva skjer i lunden nå? →</a>'
        : '<a href="/laer-a-smake-olivenolje"><span>Ved kjøkkenbordet</span>Prøv en oljesmaking hjemme →</a>'}
    </nav>
    ${storyChoice("/brev")}
    </main>${footer}</body></html>`);
    return;
  }
  const instagram = req.query?.via === "instagram";
  const articles = !instagram && (req.query?.type === "artikler" || req.query?.source === "pinosoecolife");
  const inland = articles && (req.query?.tema === "pinosoecolife" || req.query?.source === "pinosoecolife");
  const topic = articles && !inland ? topics.find(t=>t.key===req.query?.tema) : undefined;
  const parsed = Number(req.query?.page || 1);
  const page = !instagram && !inland && Number.isSafeInteger(parsed) && parsed>=1 && parsed<=100 ? parsed : 1;
  const home = !instagram && !articles && page===1;
  const path = articles ? articleUrl(inland?"pinosoecolife":topic?.key) : "/livet-pa-landet";
  const pageLink = (n:number) => path+(n>1?(articles?"&":"?")+"page="+n:"");
  const canonical = "https://www.donaanna.com"+pageLink(page);
  const title = instagram ? "Fra Instagram til olivenlunden i Biar | Doña Anna" :
    articles ? (inland?"PinosoEcoLife":topic?.name || "Artikler fra gården")+" – gårdsliv i Biar | Doña Anna" :
    "Livet på landet – olivengården i Biar | Doña Anna";
  const descriptions:Record<string,string> = {
    matglede:"Oppskrifter med olivenolje, smaksøvelser og historier om bordoliven fra Doña Anna i Biar.",
    familieliv:"Les om små skritt, store avstander og livet med barn på olivengården Doña Anna i Biar, i innlandet i Alicante.",
    gardsliv:"Følg Anna og Freddy gjennom året i olivenlunden i Biar. Les om arbeidet mellom innhøstingene, fra blomstring om våren til moden frukt.",
    olivenproduksjon:"Hvor mange kilo oliven trengs til en liter olje? Følg frukten fra oliventrærne i Biar til møllen, og lær hvordan du tar vare på smaken.",
    "regenerativt-landbruk":"Les om regenerativt landbruk i en olivenlund i Spania. Hvordan kan plantedekke beskytte jorden, og når er det på tide å flytte hønene?",
    selvforsyning:"Kan en familie bli selvforsynt med olivenolje? Beregn eget forbruk, og prøv å dyrke hvitløk i et lite bed i det spanske innlandet.",
    "var-historie":"Hvorfor valgte Anna og Freddy en olivengård i Biar? Bli med inn i olivenlunden, og les historien om de gamle Changlot Real-trærne.",
    pinosoecolife:"Hvordan er det å bo på en stor tomt i Spania? Les seks utvalgte artikler fra PinosoEcoLife om livet på landet, kjøkkenhage og frukttrær."
  };
  const description = descriptions[inland?"pinosoecolife":topic?.key || ""] || (articles
    ? "Les artikler fra Doña Anna om å bo på landet i Spania. Velg mellom gårdsliv, olivenproduksjon, regenerativt landbruk, selvforsyning og vår historie."
    : "Følg Anna og Freddy gjennom året i olivenlunden i Biar. Finn innlegg og historier om gårdsliv, olivenolje, jord og selvforsyning i Alicante.");
  let cards="",hasMore=false,unavailable=false;
  try {
    if (inland) cards=reading.map(([slug,name,lead,photo,alt])=>
      story("https://www.pinosoecolife.com/magasin/"+slug,name,lead,"/donaanna/journal/"+photo+".webp",alt,"PinosoEcoLife")).join("");
    else ({cards,hasMore}=articles ? await fetchArticles(page,topic) : await fetchFarm(page,instagram));
  } catch { unavailable=true; }
  const pager = !unavailable && (page>1 || hasMore) ? `<nav class="pages" aria-label="Bla i innlegg">
    ${page>1?'<a href="'+esc(pageLink(page-1))+'#tema">← Nyere innlegg</a>':""}
    ${hasMore?'<a href="'+esc(pageLink(page+1))+'#tema">Vis flere innlegg →</a>':""}</nav>`:"";
  const schema = JSON.stringify({"@context":"https://schema.org","@graph":[
    {"@type":"CollectionPage",name:title,url:canonical,description,inLanguage:"nb-NO",publisher:{"@type":"Organization",name:"Doña Anna",url:"https://www.donaanna.com/"}},
    {"@type":"BreadcrumbList",itemListElement:[
      {"@type":"ListItem",position:1,name:"Doña Anna",item:"https://www.donaanna.com/"},
      {"@type":"ListItem",position:2,name:title,item:canonical}
    ]}
  ]}).replace(/</g,"\\u003c");
  res.writeHead(unavailable?503:200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":unavailable?"no-store":"public, s-maxage=300, stale-while-revalidate=300"});
  res.end(`<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(canonical)}">
    <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}">
    <meta property="og:image" content="https://www.donaanna.com/donaanna/hero-image.jpg">
    ${instagram || (!cards && page>1)?'<meta name="robots" content="noindex,follow">':""}
    <script type="application/ld+json">${schema}</script>${fonts}${choiceAssets}
    <script defer src="/donaanna-analytics.js"></script>
    <link rel="stylesheet" href="/donaanna-header.css"><link rel="stylesheet" href="/donaanna-journal.css"><link rel="stylesheet" href="/donaanna-footer.css">
    </head><body>${header}<main>
    <section class="hero"><img fetchpriority="high" src="/donaanna/hero-image.jpg" alt="">
      <div class="wrap"><p class="kicker">Doña Anna <i></i> Biar, Alicante</p>
      <h1>${instagram?"Fra <em>Instagram</em>":"Livet på <em>landet</em>"}</h1>
      <p class="lead">${instagram?"Fant du oss på Instagram? Velg bildet du kjenner igjen, og les historien fra gården i Biar.":"Fra de første blomstene til den siste kassen med oliven. Følg oss gjennom året på gården i Biar."}</p></div>
    </section>
    ${home ? exploreGrove() : ""}
    <div class="wrap journal" id="tema">
      <nav class="tabs" aria-label="Velg innhold">
        <a href="/livet-pa-landet#tema"${!instagram && !articles?' aria-current="page"':''}>Sosiale medier</a>
        <a href="/livet-pa-landet?type=artikler#tema"${articles?' aria-current="page"':''}>Artikler</a>
        <a href="/livet-pa-landet#film">Film fra lunden</a>
        <a href="/livet-pa-landet#gardsdagbok">Gårdsdagbok</a>
        <a href="/brev">Nyhetsbrev</a>
        <a href="#freddy">Om Freddy <span aria-hidden="true">${arrow}</span></a>
      </nav>
      ${articles?topicMenu(topic,inland):""}
      ${!home && page===1 && !inland && !topic ? `<a class="year-invite" href="${treePath}"><span>Bli med gratis · 2027</span>${treeTitle} →</a>` : ""}
      <section class="grid" aria-label="${articles?"Artikler":"Innlegg fra gården"}">${cards || '<p>'+(unavailable?'Innleggene er midlertidig utilgjengelige.':'Ingen flere innlegg på denne siden.')+'</p>'}</section>
      ${pager}
      ${home && !cards ? storyChoice() : ""}
      ${home ? grovePlanner() : ""}
      ${articles && !inland && page===1 ? storyChoice() : ""}
      ${instagram?'<a class="read" href="/livet-pa-landet#tema">Alle innlegg fra gården →</a>':""}
      ${page===1 && !inland && !topic ? `<section class="biar-film" id="film" aria-labelledby="biar-title">
        <video playsinline controls preload="none" width="432" height="768" poster="/donaanna/biar/8373.webp" aria-label="Fra oliventreet til nærbilder av grønne og lilla oliven i Biar. Tekstet film uten lyd."><source src="/donaanna/biar/lunden.mp4" type="video/mp4"></video>
        <div><small>DOÑA ANNA · BIAR &nbsp; / &nbsp; FILM · 18 SEK</small>
        <h2 id="biar-title">Én lilla oliven blant alle de grønne</h2>
        <p>På avstand ser vi rad på rad med sølvgrønne trær. Kommer du tett på, får du øye på den ene olivenen som har skiftet farge før naboene.</p>
        <div class="biar-photos"><img loading="lazy" src="/donaanna/biar/8319.webp" alt="Grønne oliven i sollys"><img loading="lazy" src="/donaanna/biar/8373.webp" alt="Én lilla oliven blant de grønne på samme grein"><img loading="lazy" src="/donaanna/biar/8310.webp" alt="Mørklilla oliven mellom smale blader"></div>
        <p><strong>Må alle bli mørke før vi høster?</strong> Nei. Selv på samme grein kan oliven modne i ulikt tempo. Fargen gir oss en ledetråd. Hvilken smak vi ønsker i oljen, er også med på å avgjøre når vi plukker.</p>
        <a href="/blogg/olivenaret-i-biar">Følg olivenåret i Biar →</a></div></section>` : ""}
      ${page===1 && !inland && !topic ? farmLetter : ""}
      ${page===1 && !inland && !topic ? fieldNotes() : ""}
    </div>
    ${profile}</main>${footer}</body></html>`);
}
