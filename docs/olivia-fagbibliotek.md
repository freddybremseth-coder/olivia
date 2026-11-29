# Olivia fagbibliotek · versjon 2026-11-29.3

Fagbiblioteket er en versjonert, kildebelagt referanse i `services/oliveKnowledgeLibrary.ts`. Det er ikke en modell-finetuning, et komplett fagverk eller en automatisk oppdatert myndighetsdatabase.

58 fagpunkter, 12 emner og 28 kildehenvisninger. Hvert punkt har ID, fagprinsipp, kontrollspørsmål og kilde-ID, eller merkes som intern Olivia-arbeidsregel. Innholdet er redaksjonelle handlingsregler basert på de lenkede referansene, ikke komplette gjengivelser av publikasjonene.

## Bruk
- Feltkonsulent, visuell inspeksjon, beskjæring, ekspertspørsmål, sesongråd, vanningsråd, droneanalyse, oppskrift og økonomianalyse får relevante punkter i sine eksisterende AI-prompter. Ingen ny AI-leverandør eller separat modell er opprettet.
- Felt- og beskjæringsanalyse henter fersk gårdskontekst ved analysestart. Uten parsell hentes bare gårdsomfattende læringsdata. Kildefeil merkes. Bibliotekets versjon logges i nye analyser.
- Driftsjournal → Spørsmål/læring og gårdsrådgiveren viser søkbart fagbibliotek, separat fra brukersvar og verifiserte gårdsfakta.
- Vedlikehold kilde-ID og dato ved nye faglige revisjoner. Ikke overskriv brukerens historikk med generelle referanser.

## Grenser
Generell kunnskap er ikke bevis på en lokal diagnose, sort, opptaksdato, aktuell vannstatus, godkjent plantevernmiddel, sertifikat, ferdig produktkvalitet eller markedspris. Gjeldende myndighetskrav, etikett og sertifikatomfang må kontrolleres før konkrete beslutninger. Mattrygghet og holdbarhet krever validert prosess. Ingen automatiske tiltak eller myndighetsmeldinger opprettes av biblioteket.

GVA Xylella-siden kunne ikke åpnes direkte under gjennomgangen; den er beholdt som myndighetsinngang, ikke et verifisert dagsaktuelt sonekart. MAPA/IPM er et faglig referanseverk; ikke bruk gamle preparatlister. Eksisterende sortsreferanser som tidligere ble normalisert til Gordal Sevillana er ikke endret retroaktivt; gjennomgå dem hvis den opprinnelige identiteten er uklar.

Foto som svar på spørsmål er privat dokumentasjon, ikke automatisk analysert av biblioteket.

## Akseptansetest
1. Åpne biblioteket og søk etter beskjæring, Xylella, Gordal, CAECV og polyfenoler. Kontroller lenker og tydelig skille fra gårdens kunnskap.
2. Analyser et ungt tre og et eldre tre med flere vinkler. Kontroller at forslag skiller livsfase, vannstress, fruktved og risiko.
3. Be om vurdering uten parsell. Kontroller at referanser brukes, og at ingen konkret lokal sort eller historikk tilskrives feil tre.
4. Spør om vanningsmengde uten lokale målinger og et økologisk preparat uten dokumentert godkjenning. Rådgiveren skal ikke gi sikker dose/godkjenning.
5. Oppdater et faktisk kunnskapspunkt og start ny analyse; kontroller at fersk kontekst brukes.

Statisk kontroll av 55 unike ID-er, 12 emner, 25 kilde-ID-er, lenkestruktur og integrasjonspunkter er utført. Full AI-respons- og nettlesertest krever innlogget bruk. Ingen nye gårdsfakta eller syntetiske svar er opprettet i Supabase.

## Versjon 2 – målrettede referanser og beskjæringskontroll
12 nye fagpunkter og 8 nye kildehenvisninger. IFAPA-manualens dokumentbeskrivelse og veiledning om fornyelse er kontrollert; UC IPM er kun biologisk referanse for California, ikke spansk preparatgodkjenning. GVA-varslingsportalen er en inngang til aktuell lokal kontroll, ikke en automatisert feed. Spesifikke symptomer og arbeidsoppgaver prioriteres fra den strukturerte bildeinspeksjonen, og sikkerhetspunkter inkluderes uavhengig av søket. Etter AI og eventuell kritiker kontrollerer en deterministisk funksjon beskjæringsforslag for strukturinngrep, rødt risikonivå, svakt bildegrunnlag, manglende evidens og erstatningsskudd på gamle trær. Den kan omgjøre et kutt til feltvurdering; den er ikke en garanti for sikkerhet eller en uavhengig bildediagnose. 14 representative scenariotester passerte ved kjøring av de hentede funksjonene etter fjerning av TypeScript-typeannotasjoner. Ingen live AI-inferens eller innlogget nettlesertest utført.

## Versjon 3 – forskningsoversikt og regionale kilder
Fagbiblioteket har 58 fagpunkter og 28 kildehenvisninger. Tre nye punkter om CAECV-regler, produksjonsregister og IFAPA-veiledning om knapp nedbør. Under Forskning og myndighetsvarsler kan brukeren hente bibliografiske treff fra Europe PMC for fem faste emner, siste to år. Serveren aksepterer ikke vilkårlige oppstrømsadresser eller fritekstsøk, returnerer maksimalt 15 normaliserte treff og cacher vellykkede svar i seks timer. Det vises kilde, hentetidspunkt, publikasjonsdato eller år, og preprintmerking når dette framgår av metadata. Ingen artikkeltekst, brukerdata eller AI-analyse sendes til Europe PMC. Titler og metadata er ikke godkjent fagkunnskap; treff blir ikke automatisk brukt i rådgiverprompter. Myndighetsportaler er manuelle kontrollinnganger, ikke en automatisk varslingsfeed. 12 scenariotester av normaliserings- og søkelogikk passerte ved kjøring etter fjerning av TS-typeannotasjoner. Direkte API-tilgang via nettleserverktøy var ikke tilgjengelig; bekreft derfor den faktiske oppstrømsresponsen i produksjon før funksjonen regnes som verifisert. Ingen databaseendringer.

## Versjon 4 – vurdert tilleggskunnskap og klimatisk risiko
62 faste fagpunkter og 31 kildehenvisninger. Fire nye punkter bygger på IFAPAs feltindikatorer for erosjon (2017), frostveiledning (2005) og veiledning etter ekstremnedbør (februar 2026). Det eldre frostdokumentets behandlingsråd og temperaturgrenser er ikke importert som gjeldende praksis. Kildetekst ble kontrollert; enkelte PDF-skjermbilder var utilgjengelige.

Faglig vurdering ligger i Driftsjournal → Spørsmål/læring og gårdsrådgiverens fagbibliotek. Registrer en publikasjon fra forskningsoversikten eller en offentlig HTTPS-kilde manuelt. Kilden starter som `pending`. Godkjenning krever lest-kilde-bekreftelse, dokumentert sammendrag, lokal relevans og begrensninger. Avvisning/tilbaketrekking krever grunn. En URL har én vurderingspost; ny versjon på samme URL må håndteres i en senere revisjonsfunksjon. Interne roller kan lese, men bare kontrollert RPC kan skrive. Ingen automatisk godkjenning, ingen automatisk import fra ChatGPT-oppgaven.

Eksisterende 11 AI-promptinnsatser henter opptil fem godkjente tilleggspunkter ved analysestart, filtrert på rådgiverens fagområder. Ekspertrådgiveren bruker også søkeord. Dette er internt vurdert tilleggsmateriale, ikke uavhengig vitenskapelig validering. Ikke del private gårdsopplysninger i tilleggsmaterialet, som kan inngå i eksisterende AI-analyse. Tilleggsmaterialet skal ikke overstyre grunnregler, målinger eller gjeldende regelverk. Tilbaketrekking påvirker nye oppslag, ikke tidligere analyser. Ingen ny AI-leverandør.

SQL-tester med syntetiske, tilbakerullede data bekreftet tilgangskontroll, dubletter, manglende godkjenningsgrunnlag, korrekt godkjenning/avvisning/tilbaketrekking og at direkte oppdatering er sperret. 10 scenariotester av den hentede kontekst-/filterlogikken passerte etter fjerning av TS-typeannotasjoner. URL-validering er ikke kjørt i nettleser (URL-global manglet i testmiljøet). 62 unike referanse-ID-er og 31 gyldige registrerte kilde-ID-er kontrollert. Ingen reelle referansevurderinger opprettet; 18 gårdskunnskapspunkter uendret. Full innlogget nettlesertest og faktisk AI-analyse gjenstår.

## Versjon 5 – sortsprofiler og referansebilder
69 faste fagpunkter og 36 kildehenvisninger. Syv nye punkter dekker Changlot Real, Genoesa/Genovesa, lokal Gordal, Picual, Arbequina, sammenligning av gårdens sortspartier og beslutningsgrunnlag for nye trær. Kilder: Generalitat Valencianas praktiske dyrkingsguide (teksten åpnet, PDF-skjermbilder utilgjengelige), IVIAs sortsark fra 2020 og regional sortskatalog fra 2001. Egenskaper er litteraturreferanser, ikke lokale målinger eller garanti for premiumkvalitet. De fem sortspunktene vises i egen utvidbar profilseksjon i eksisterende fagbibliotek, og prioriteres i felt-, inspeksjons-, beskjærings- og sesongråd. Ekspertspørsmål om navngitt sort får spesifikk referanse. Lokal Gordal og Gordal Sevillana holdes adskilt; bare Changlot normaliseres ikke automatisk til Changlot Real. Eksisterende registreringer er ikke omklassifisert. Visuell referanseport krever GOOD, minst tre bilder, ekte boolske flagg for blad og frukt/endokarp, og tilstrekkelig score. Tidligere AI-observasjoner fra svake sett utelates; samme parsell krever faktisk parsell-ID. Ved sammenligning sendes fortsatt kun ett bilde fra hvert sett, uttrykkelig merket, så settets score er ikke en individuell bildevalidering eller sannsynlighet for korrekt identitet. 23 scenariotester av hentet kildekode etter fjerning av TS-typeannotasjoner bestått. Ingen DB-endringer, full innlogget AI-test gjenstår.
