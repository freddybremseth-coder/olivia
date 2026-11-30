# Bordoliven: planlegging, dokumentasjon og sikkerhetsgrenser (2026-11-30)

## Endringer
- Fagbibliotek v2026-11-30.7: seks nye emner med IOC, Codex, BOE, EU 852/2004, AESAN og fagfellevurdert litteratur.
- Nye batchplaner viser råvarevekt og SOP-avhengige mengder, ikke en generisk oppskrift for konservering. Datoer er påminnelser, ikke kontrollfrekvens, lakebytte, modenhet eller frigivelse.
- Ny batchplan setter ikke råvarevekt lik ferdig utbytte.
- Produksjonsdialogen lagrer dokumentreferanser i batchmetadata. Overgang til MARINERING, PAKKING og SALG krever henholdsvis referanser og avklarte avvik. SALG krever signert frigivelsesreferanse. Ingen validering av dokumentinnhold.
- Ikke endre eksisterende oppskrifter, SOP-er, batcher eller historisk utbytte automatisk. Gamle planer kan inneholde tidligere formuleringer og må vurderes før bruk.

## Manuell test før produksjon
1. Opprett testplan med positiv vekt; ingen universell salt-/syredose eller salgsgaranti skal vises. Null/negativ vekt skal avvises.
2. Sjekk at ny batch har råvarevekt, men ikke ferdig utbytte. Sjekk at historiske batcher ikke overskrives.
3. Forsøk MARINERING uten journal eller med avvik: avvis. Dokumenter legitime referanser i testmiljø, avklar avvik, og prøv igjen.
4. PAKKING krever dokumentert positivt utbytte samt emballasje/lagring/merking/holdbarhet. SALG krever også signert frigivelsesdokument.
5. Åpne igjen og sjekk at referanser er bevart per batch, ikke overført til en annen batch. Verifiser metadataeksponering i offentlig sporbarhet og RLS; ikke skriv personopplysninger.
6. Regresjonstest oljeproduksjon og øvrige batch-/salgsveier.

## Begrensninger
Dette er en klientbasert dokumentasjonskontroll, ikke en database- eller API-sperre for alle mulige salgsveier. Ikke bruk den som HACCP-validering, myndighetsgodkjenning eller mikrobiologisk vurdering. Inntil serverkontroll, personvern og alle salgskanaler er testet, må fysisk sperring og ansvarlig frigivelse fortsatt håndheves utenfor systemet. Referanser er brukerregistrerte, ikke verifisert innhold. Ingen universelle grenser, behandlingstider, syredosering eller holdbarhet anbefales. Opprett og valider produktspesifikke prosesser med kvalifisert mattrygghetsansvarlig før kommersiell produksjon.

## Oppskriftslaboratorium (v2026-11-30.8)
- Produksjon → Oppskrifter: nytt laboratorium med seks smaksprofiler, oppgitt sort, mål for smak/tekstur, tidligere versjon, frigitt prøvereferanse, observasjoner, karakter og neste hypotese. Ingen doser, holdbarhetsdato eller faktisk prosessordre.
- Nye RLAB-UUID-poster i eksisterende olivia.recipes har tomme ingredienser og is_quality_assured=false. Karakter 0 betyr ikke vurdert. Utkast utelates fra ordinær oppskriftsliste og batchplanleggerens valg og oppslag. Ikke endre tidligere versjoner.
- Databasens policy- og grant-metadata ble lest 30.11.2026: RLS aktivert for olivia.recipes og olivia.batches; kun authenticated har tabelltilganger og policy krever olivia_private.is_internal_user(). Ingen endring av databasen. Faktisk kunde-/internbrukertest gjenstår.
- Test: lagre idé uten prøvesmak, kontroller merking og persistens, opprett ny versjon, avvis observasjon/karakter uten prøvereferanse, kontroller at utkast ikke er valgbare i batchplanlegger. Ikke bruk faktiske sensitive dokumentdata i test. Ingen automatisk godkjenning eller direkte produksjon.
- Kildekontroll: BOE konsolidert RD 679/2016 (endret i 2026), Codex liste (2024), AESAN generell konservesikkerhet og Frontiers 2018 er lokalisert; AESAN-lenken er rettet. AESAN-husholdningsråd er ikke validering av kommersiell prosess.

## Fermenteringsjournal (v2026-11-30.9)
- Batchens interne metadata får table_olive_journal, med faktiske målinger, metode, prøvepunkt, tidspunkt, eksplisitt saltenhet, avvik og dokumentert behandling. Ingen historiske målinger opprettes automatisk.
- Grafene skiller prøvepunkt/metode og salt i masseprosent fra g/L. pH-stigning er kun en observasjon, ikke en grense eller diagnose. Ikke sammenlign ulike prosessfaser uten faglig vurdering.
- Nytt avvik åpner avviksstatus og fjerner tidligere frigivelsesreferanse i dialogen. MARINERING/PAKKING/SALG blokkeres i dialogen ved uavklart journalavvik selv om man setter manuell avviksstatus til vurdert. Lukking krever koblet hendelse, dokumentreferanse, prøvepunkt og notat. Journalen kan lagres uten stegendring. Fysisk sperring og faglig frigivelse gjelder fortsatt.
- Kildetillegg: Frontiers 2022 (doi:10.3389/fmicb.2021.797295) og 2015 (doi:10.3389/fmicb.2015.00873). Ingen universelle prosessgrenser eller diagnose.
- Test: TZ=Europe/Madrid node --experimental-strip-types --test tests/tableOliveJournal.test.mjs. Fire syntetiske testgrupper besto lokalt mot verifisert identisk servicefil (Git-blob 21a33bbc5a54a4291880704f659f6046e7d09be8). Tallene er kun syntetiske testdata, ikke prosessmål. Full UI, persistens, publiseringsgrense og parallellredigering må testes. Metadata har ikke append-only-servergaranti; eksisterende upsert kan overskrive ved samtidig redigering. Ingen server/API-salgsperre eller formell mikrobiologisk validering. Ikke bruk sensitive dokumentopplysninger.

## Etiketter, emballasje og holdbarhet (v2026-11-30.10)
- Eksisterende Profesjonell etikett-modul er omskrevet. Ekte lot, produktmaster som referanse, ES/EN/NO feltetiketter, ingen forhåndsutfylte ingredienser, opprinnelse, oppbevaring, EVOO-klasse eller holdbarhet. Bruk dokumentert nettovekt, avrent nettovekt der relevant, allergener, QUID, næringsdeklarasjon, operatør/adresse, marked, datotype og dato, lagring, etter åpning og dokumentreferanser for emballasje, holdbarhet og etikettkontroll. Alle eksporterte tekster er tydelig merket UTKAST – IKKE TRYKK, og interne notater er skilt fra etikettarbeidsteksten. Ingen ny grafisk etikett eller automatisk oversettelse. Skjemaet tilbakestilles ved bytte av lot/språk; utkast må lastes ned først. Ikke lagret i database.
- Eksisterende lotflyt gjenbrukes, inklusive kostnadsregistrering via CostSuggestionReview. Ingen ny emballasjekostnadsbok eller estimerte priser. Kildebatcher for bordoliven må ha relevante dokumentreferanser, avklart avviksstatus og ingen åpne journalavvik. Kontroll i brukergrensesnitt og klientservice med ny batchlesing før RPC. Opprettelse av pakkelot kan øke lageret, derfor kreves også signert frigivelsesreferanse og dokumentert best før-dato i denne flyten. Databaseskjemaet har best_before, ikke separat use_by. Siste forbruksdag må ikke registreres som best før; slik pakking støttes ikke i denne flyten ennå. Ingen databaseendring, full serversperre, atomisk avvikskontroll, etterfølgende lotkarantene eller tilbakekalling.
- Kilder kontrollert 30.11.2026: EU 1169/2011 (inkl. vedlegg IX), EU 1935/2004, direktiv 2011/91/EU, AESAN generell matinformasjon, EFSA datomerking, spansk RD 679/2016 med endring RD 142/2026. Se fagbibliotek. Lovkrav avhenger av marked, produkttype, pakning og unntak; ikke påstå juridisk godkjent etikett.
- Test: eksisterende Build validation er utvidet med journal- og pakkingsregresjonstester. Verifiser v10 CI-status før merge. Manuell test: velg to reelle testlotter og bytt språk; ingen overføring av felt eller oppdiktede data; test manglende data, avrent vekt, datotype og konflikt med lotdato. Eksport skal alltid vise utkast, ikke trykkfil. Test manglende/åpne avvik på kildebatch og olje-regresjon. Faktisk databaselagring og full UI-test gjenstår.

## Beslutningsøkonomi (v2026-11-30.11)
- Eksisterende Økonomi → sporbar varekost utvides med kost per sort og produksjonstype (vektede enhetskostnader, dekningsgrad), direkte lotkost per registrert kategori, kanalprisscenario for privat/B2B/eksport og kooperativ versus egen produksjon.
- Kun bekreftet lotkost med fullstendig kostgrunnlag brukes i prisscenario. Oppgi netto salgspris, ekstra salgskost og målmargin manuelt. Ingen katalogkost som erstatning. Ukjent er ikke null. Vektet sortskost viser bare registrerte fordelinger, ikke full selvkost eller realisert sortsfortjeneste.
- Inkrementell sammenligning for samme råvareparti og periode: kooperativets netto oppgjør minus ekstra leveringskost; egen produksjons netto salg fra anslått solgt andel minus alle ekstra foredlings-/pakking-/salgskostnader. Felles kost før valget holdes utenfor begge. Ingen antatt restverdi av usolgt lager. Ikke en regnskaps- eller likviditetsprognose. Alle scenarioer EUR ekskl. IVA og ikke lagret. Ingen endring av faktiske priser, bokføring eller lager.
- Fagbibliotek: fire operative økonomiregler. Ingen nye eksterne prisdata, markedsprognoser eller juridiske påstander.
- Fem syntetiske testgrupper lagt i ordinær CI; v10 build #546 er bestått. Ny v11 CI må bekreftes separat. UI-test, kontroll av kildedata og produksjon gjenstår.
