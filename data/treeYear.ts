import { estatePhotos } from './estatePhotos.js';

export const treePath = '/oliventreet';
export const treeTitle = 'Et år med vårt oliventre';
export const treeStories = [
  'ett-tre-i-biar', 'fire-bilder-fra-samme-sted', 'hul-stamme-i-biar',
  'olivenaret-i-biar', 'changlot-real-i-biar'
];

export const seasons = [
  {
    label: 'Vinter', title: 'Hvordan finner vi tilbake?',
    photo: estatePhotos.roots,
    months: [
      ['Januar', 'Finn et sted der hele treet får plass i bildet. Velg en stein eller en sving i stien som viser hvor du skal stå neste gang.'],
      ['Februar', 'Finn en sprekk i barken du tror du vil kjenne igjen. Tegn den med tre streker. Kan noen andre finne den?'],
      ['Mars', 'Velg en grein du når uten å klatre. Se på spissen. Hva er det minste du kan få øye på?']
    ]
  },
  {
    label: 'Vår', title: 'Hvilken grein så vi på sist?',
    photo: estatePhotos.branches,
    months: [
      ['April', 'Finn igjen plassen fra januar og ta bilde nummer to. Dekk den nederste halvdelen av bildene. Hvor ser du forskjell?'],
      ['Mai', 'Se tett på greina fra mars. Finner du knopper eller blomster? Skriv ned datoen og tegn det du ser.'],
      ['Juni', 'Se etter små frukter. Hvis du finner noen, tell dem på én kort kvist som er lett å kjenne igjen.']
    ]
  },
  {
    label: 'Sommer', title: 'Hvor slutter skyggen?',
    photo: estatePhotos.green,
    months: [
      ['Juli', 'Ta bilde nummer tre fra samme sted og omtrent samme klokkeslett. Hvor langt rekker skyggen nå?'],
      ['August', 'Still deg under trekronen. Ta opp ti sekunder med lyd. Hvilken lyd røper hvor du står?'],
      ['September', 'Finn igjen kvisten fra juni. Hva er blitt større, og hva er borte? Se på begge sider av greina.']
    ]
  },
  {
    label: 'Høst', title: 'Hvilken farge ser du først?',
    photo: estatePhotos.mixed,
    months: [
      ['Oktober', 'Ta det fjerde bildet. Legg alle fire ved siden av hverandre. Kan noen sette dem i riktig rekkefølge uten å se datoene?'],
      ['November', 'Se etter to ulike farger på samme grein. Ta et nærbilde der begge er med, hvis du finner dem.'],
      ['Desember', 'Hent frem bildet fra januar. Hva la du ikke merke til den første dagen? Skriv én setning du vil huske neste år.']
    ]
  }
];

const guides = seasons.map((season, i) => `<details class="year-season" ${i === 0 ? 'open' : ''}>
  <summary><span>${season.label}</span>${season.title}</summary>
  <div class="year-spread">
    <img src="${season.photo.src}" alt="${season.photo.alt}" loading="lazy" decoding="async">
    <dl>${season.months.map(([month, task]) => `<div><dt>${month}</dt><dd>${task}</dd></div>`).join('')}</dl>
  </div>
</details>`).join('');

const photoDays = [
  ['2027-01-03','3. januar','Finn et fast ståsted'],
  ['2027-04-04','4. april','Se etter nye skudd'],
  ['2027-07-04','4. juli','Sammenlign skyggene'],
  ['2027-10-03','3. oktober','Sammenlign alle fire bildene']
] as const;

export function photoCalendar() {
  const events=photoDays.flatMap(([iso,,task],i)=>{
    const start=iso.replace(/-/g,'');
    const end=String(Number(start)+1); // The four Sundays are all in the first week.
    return [
      'BEGIN:VEVENT',
      'UID:biar-'+start+'@donaanna.com',
      'DTSTAMP:20261213T200000Z',
      'DTSTART;VALUE=DATE:'+start,
      'DTEND;VALUE=DATE:'+end,
      'SUMMARY:Doña Anna · Fotodag '+(i+1)+' av 4',
      'DESCRIPTION:'+task+'.\\nTa et bilde fra samme sted.',
      'URL:https://www.donaanna.com/oliventreet#trekort',
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    ];
  });
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Dona Anna//Biar 2027//NO',
    'CALSCALE:GREGORIAN','X-WR-CALNAME:Doña Anna · Fire fotodager',...events,'END:VCALENDAR',''].join('\r\n');
}

export function treePilot(now: Date) {
  const local = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const review = local >= '2027-10-01';
  const after = local > '2027-12-31';
  const options = review
    ? [['tree_shared','Fortsette med fellestreet'],['tree_individual','Følge et eget tre i Biar']]
    : [['tree_biar','Følge treet i Biar'],['tree_home','Også ta bilder av et tre hjemme']];
  return `<section class="tree-pilot" id="bli-med" aria-labelledby="pilot-title">
    <span class="year-label">Adopter et oliventre · 2027</span>
    <h2 id="pilot-title">Ett tre for oss alle</h2>
    <p>I 2027 deler vi ett oliventre med alle som vil følge året i Biar. Vi kaller det en symbolsk adopsjon. Det er gratis, og du kan bli med uten å registrere deg. Treet blir stående hos oss på gården.</p>
    <p>Vi skal fotografere treet fra samme sted fire ganger. Vil du prøve selv? Velg et tre nær deg og bli med på fire søndagsturer. Du kan flytte datoene så de passer deg.</p>
    <ol class="photo-days">${photoDays.map(([iso,day,task],i)=>`<li><time datetime="${iso}"><span>0${i+1}</span> ${day}</time>${task}</li>`).join('')}</ol>
    ${after?'':`<p class="pilot-date"><a href="/fotodager-2027.ics" download="Dona-Anna-2027.ics">Last ned de fire fotodagene til kalenderen ↓</a><small>Åpne kalenderfilen (.ics) og velg å legge til datoene én gang.</small></p>
    <div class="pilot-poll" hidden>
      <h3 id="pilot-question">${review?'Hvilket tre ville du fulgt i 2028?':'Hvordan vil du bli med i 2027?'}</h3>
      <p>${review?'Vi vurderer neste sesong. Svaret er uforpliktende og gir ingen reservasjon.':'Svaret hjelper oss å velge hva vi skal vise fra gården.'} Vi teller bare svar og dato. Ingen påmelding.</p>
      <div role="group" aria-labelledby="pilot-question">${options.map(([value,label])=>`<button type="button" data-choice="${value}">${label}</button>`).join('')}</div>
      <div role="status" tabindex="-1" aria-live="polite"></div>
    </div>`}
    <div class="pilot-links"><a href="#trekort">Hent trekort og oppgaver ↓</a><a href="#fotolek">Prøv fotoleken ↓</a><a href="#historier">Les fra lunden ↓</a></div>
  </section>`;
}

// Source frames are 3:4. A quarter-width crop is shown at 4×, with the
// same percentage coordinates used to mark the answer on the original.
const frames = [
  [estatePhotos.grove, 'Kraftige røtter i sollys og blå himmel over trekronen.', 37, 63, 'Flere røtter sprer seg som tær i sollyset.', 'Se etter de lyse stripene mellom skyggene ved roten.'],
  [estatePhotos.heritageTree, 'Bred stamme med en tydelig gaffel og skygge foran treet.', 28, 43, 'Stammen deler seg som en stor Y.', 'Følg de to tykke greinene ned til de møtes.'],
  [estatePhotos.wholeTree, 'Smal stamme som heller mot høyre, med et mindre tre bak til høyre.', 32, 51, 'En smal stamme bøyer seg mot høyre.', 'Se på vinkelen der stammen møter bakken.']
] as const;

const photoHunt = `<section id="fotolek" aria-labelledby="hunt-title">
  <span class="year-label">Fotolek · Fra gårdsarkivet i Biar</span>
  <h2 id="hunt-title">Finner du igjen treet?</h2>
  <p>Hvilket av de tre bildene viser den lille detaljen? Velg A, B eller C. Bytt gjerne på å lete.</p>
  <div class="hunt-board" hidden>
    <div class="hunt-lead">
      <div class="hunt-detail"><img loading="lazy" src="${frames[1][0].src}" alt=""></div>
      <div><strong tabindex="-1" class="hunt-round"></strong><p role="status" aria-live="polite"></p>
        <button type="button" class="hunt-next" hidden>Neste detalj</button>
      </div>
    </div>
    <div class="hunt-options">${frames.map(([photo,alt,x,y,detail,hint],i)=>`
      <button type="button" data-detail="${detail}" data-hint="${hint}" style="--x:${x}%;--y:${y}%">
        <span><img loading="lazy" width="1152" height="1536" src="${photo.src}" alt="${alt}"></span>
        ${'ABC'[i]}
      </button>`).join('')}
    </div>
  </div>
  <p><b>Prøv på tur.</b> La én ta et nærbilde av barken mens de andre snur seg. Hvem finner treet først? Hva røpet det?</p>
  <a href="#trekort">Ta med trekortet på tur ↓</a>
</section>`;

export function yearFeature(stories: string, now = new Date()) {
  return `<main class="tree-year">
    <section class="year-open">
      <div><a class="year-label" href="/livet-pa-landet">Livet på landet</a>
      <h1>${treeTitle}</h1>
      <p>Hvis vi gikk ut i lunden i morgen, ville du klart å finne igjen akkurat det treet du sto ved i dag?</p>
      <a class="year-cta" href="#bli-med">Følg treet gratis i 2027 ↓</a>
      <a class="year-cta year-name-link" href="#navn">Gi treet et navn ↓</a></div>
      <img fetchpriority="high" src="${estatePhotos.heritageTree.src}" alt="${estatePhotos.heritageTree.alt}">
    </section>
    <div class="year-content">
      <article class="year-letter">
        <span class="year-label">Anna og Freddy · Biar i Alicante</span>
        <h2>Ett tre blant 1 500</h2>
        <p>På avstand er det radene vi ser. Så går vi inn mellom trærne, og plutselig trenger vi begge hendene for å vise hverandre akkurat hvor en stamme deler seg.</p>
        <p>I 2027 vil vi følge ett oliventre på gården vår i Biar. Bildene her er fra gårdsarkivet. Vi har ennå ikke valgt treet for 2027. Med bilder og korte filmer vil vi vise hva som skjer på den samme greina, måned etter måned.</p>
        <p>Har du et epletre utenfor kjøkkenvinduet, eller ei bjørk du går forbi hver dag? Det hadde vært fint å se hvor forskjellig våren ser ut hos deg og hos oss.</p>
        <p class="year-sign">Anna og Freddy</p>
      </article>
      ${treePilot(now)}
      ${photoHunt}
      <section id="trekort" aria-labelledby="year-guide">
        <span class="year-label">Fotoprosjektet · 2027</span>
        <h2 id="year-guide">Fire bilder fra samme sted</h2>
        <p>Ta ett bilde i januar, april, juli og oktober. Ta også et bilde av stedet der du står. Neste gang kan du holde mobilen i samme høyde, bruke samme zoom og sjekke hvor i bildet stammen møter bakken. Du kan også begynne den måneden det passer deg.</p>
        <div class="year-paper">Mitt tre ______________________ &nbsp; Mitt fotosted ________________________</div>
        <div class="year-tools">
          <a class="year-download" href="/donaanna/trekort-2027.pdf" download="Dona-Anna-trekort-2027.pdf">Last ned trekortet <span>PDF · A4</span></a>
          <button type="button" class="year-print" hidden>Skriv ut oppgavene</button>
          <p>Fyll ut kortet på skjermen og lagre din egen kopi, eller skriv det ut og ta det med på tur. Notatene dine blir hos deg.</p>
        </div>
        ${guides}
        <small>Bildene viser detaljer fra ulike trær i lunden vår i Biar. De er hentet fra gårdsarkivet.</small>
      </section>
      <details class="tree-compare" id="bilder" hidden>
        <summary>Se bildene dine side om side</summary>
        <p>Velg ett bilde for hver måned du har fotografert treet. Bildene vises bare her i nettleseren. De sendes ingen steder og forsvinner fra visningen når du laster siden på nytt. Ta vare på originalene.</p>
        <div class="photo-grid">${photoDays.map(([,day],i)=>`<div>
          <label for="tree-pic-${i}">${day.split(' ')[1]}</label>
          <input type="file" id="tree-pic-${i}" accept="image/jpeg,image/png,image/webp,image/heic,image/heif">
          <div class="tree-preview"></div><small role="status"></small>
        </div>`).join('')}</div>
        <button type="button">Fjern alle bilder fra visningen</button>
      </details>
      <section id="navn" class="year-name" aria-labelledby="year-name-title">
        <span class="year-label">En invitasjon fra Anna og Freddy</span>
        <h2 id="year-name-title">Hva skal vi kalle treet?</h2>
        <p>Vi leter etter et tre vi kjenner igjen på lang avstand. Kanskje det har en grein som bøyer seg helt ned mot bakken, eller en stamme som deler seg i to.</p>
        <p>Hvilket navn ville du gitt et slikt tre? Anna og Freddy leser forslagene. Når vi har tre finalister, inviterer vi dere til å stemme på Facebook og Instagram.</p>
        <form class="tree-suggest" hidden method="post">
          <label for="tree-candidate">Mitt forslag til navn på treet</label>
          <div class="tree-input">
            <input id="tree-candidate" name="candidate" type="text" minlength="2" maxlength="32" autocomplete="off" required aria-describedby="tree-help">
            <button type="submit">Send navneforslag</button>
          </div>
          <small id="tree-help">Bruk 2–32 bokstaver, mellomrom eller bindestrek. Skriv bare treets navn. Vi lagrer forslaget og tidspunktet. Like navn samles én gang.</small>
        </form>
        <div class="tree-result" role="status" aria-live="polite" tabindex="-1"></div>
        <p>Har navnet en historie? Fortell oss gjerne om den i en e-post.</p>
        <a href="mailto:info@donaanna.com?subject=Navn%20til%20oliventreet%20i%20Biar&amp;body=Jeg%20foresl%C3%A5r%20navnet%20%E2%80%A6%0A%0AJeg%20valgte%20det%20fordi%20%E2%80%A6">Foreslå et navn på e-post →</a>
        <small>info@donaanna.com</small>
      </section>
      <section class="year-library" id="historier" aria-labelledby="year-stories">
        <span class="year-label">Fra gården</span><h2 id="year-stories">Historier fra olivenlunden</h2>
        ${stories}
        <a href="/livet-pa-landet#film">Se filmen · Én lilla oliven blant alle de grønne <span>18 sek ↗</span></a>
      </section>
    </div>
  </main>`;
}
