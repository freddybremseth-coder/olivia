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

export function yearFeature(stories: string) {
  return `<main class="tree-year">
    <section class="year-open">
      <div><a class="year-label" href="/livet-pa-landet">Livet på landet</a>
      <h1>${treeTitle}</h1>
      <p>Hvis vi gikk ut i lunden i morgen, ville du klart å finne igjen akkurat det treet du sto ved i dag?</p>
      <a class="year-cta" href="#trekort">Bli med på fotoprosjektet ↓</a>
      <a class="year-cta year-name-link" href="#navn">Gi treet et navn ↓</a></div>
      <img fetchpriority="high" src="${estatePhotos.heritageTree.src}" alt="${estatePhotos.heritageTree.alt}">
    </section>
    <div class="year-content">
      <article class="year-letter">
        <span class="year-label">Anna og Freddy · Biar i Alicante</span>
        <h2>Ett tre blant 1 500</h2>
        <p>På avstand er det radene vi ser. Så går vi inn mellom trærne, og plutselig trenger vi begge hendene for å vise hverandre akkurat hvor en stamme deler seg.</p>
        <p>I 2027 vil vi følge ett oliventre på gården vår i Biar. Vi håper å velge et av de gamle Changlot Real-trærne. Med bilder og korte filmer vil vi vise hva som skjer på den samme greina, måned etter måned.</p>
        <p>Vi vil gjerne ha deg med. Kanskje du har et epletre utenfor kjøkkenvinduet, eller ei bjørk du går forbi hver dag. Velg et tre du kan besøke ofte. Det første bildet tar vi i januar.</p>
        <p class="year-sign">Anna og Freddy</p>
      </article>
      <section id="trekort" aria-labelledby="year-guide">
        <span class="year-label">Fotoprosjektet · 2027</span>
        <h2 id="year-guide">Fire bilder fra samme sted</h2>
        <p>Ta ett bilde i januar, april, juli og oktober. Velg en årstid for å se månedens lille oppgave. Du kan også begynne den måneden det passer deg.</p>
        <div class="year-paper">Mitt tre ______________________ &nbsp; Mitt fotosted ________________________</div>
        <div class="year-tools">
          <a class="year-download" href="/donaanna/trekort-2027.pdf" download="Dona-Anna-trekort-2027.pdf">Last ned trekortet <span>PDF · A4</span></a>
          <button type="button" class="year-print" hidden>Skriv ut oppgavene</button>
          <p>Fyll ut kortet på skjermen og lagre din egen kopi, eller skriv det ut og ta det med på tur. Notatene dine blir hos deg.</p>
        </div>
        ${guides}
        <small>Bildene viser detaljer fra ulike trær i lunden vår i Biar. De er hentet fra gårdsarkivet.</small>
      </section>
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
