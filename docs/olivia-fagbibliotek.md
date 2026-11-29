# Olivia fagbibliotek · versjon 2026-11-29.1

Fagbiblioteket er en versjonert, kildebelagt referanse i `services/oliveKnowledgeLibrary.ts`. Det er ikke en modell-finetuning, et komplett fagverk eller en automatisk oppdatert myndighetsdatabase.

43 fagpunkter, 12 emner og 17 kildehenvisninger. Hvert punkt har ID, fagprinsipp, kontrollspørsmål og kilde-ID, eller merkes som intern Olivia-arbeidsregel. Innholdet er redaksjonelle handlingsregler basert på de lenkede referansene, ikke komplette gjengivelser av publikasjonene.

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

Statisk kontroll av 43 unike ID-er, 12 emner, 17 kilde-ID-er, lenkestruktur og integrasjonspunkter er utført. Full AI-respons- og nettlesertest krever innlogget bruk. Ingen nye gårdsfakta eller syntetiske svar er opprettet i Supabase.
