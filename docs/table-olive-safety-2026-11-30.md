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
