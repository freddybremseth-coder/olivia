# Olivia OS – akseptansetest før ferdigstilling

Status 28.11.2026: 37 unike menyvalg har en kodebasert rute (inkl. særskilt admin-rute). Dette erstatter ikke en innlogget nettlesertest. PR #244 er READY. Ikke opprett fiktive produksjonsdata for å teste.

| Område | Test | Bestått når |
| --- | --- | --- |
| Innlogging | /olivia og /b2b, mobil og desktop | Riktig portal, logg ut, tilbake, passordgjenoppretting |
| Meny | Åpne alle synlige menypunkter | Ingen tom side eller uventet feil; tilbake fungerer |
| Feltmodus | Registrer en virkelig tregruppe på gården | Riktig parsell, GPS, sort, alder og antall; les tilbake etter oppdatering |
| Driftsjournal | Lag et reelt planforslag for 2027 | Forslaget kan godkjennes; ingen automatisk planting eller utgift |
| Vannråd | Kontroll uten målinger | Ingen falsk normalstatus eller direkte vanningsordre |
| Høst og produksjon | Før en reell høsting, vei, mottak og batch | Sporbarhet og mengde bevares, ingen dobbel batch |
| Pakking | Reell pakkelot med kjent produktstørrelse | Volum, vareantall, kildebatch og lager stemmer |
| Lager | Tell fysisk | Faktisk antall og reservasjoner stemmer |
| B2B | Test kundeprofil og kommersielle vilkår | Kontaktinfo kan endres; vilkår er låst |
| B2B ordre | Når lager, IVA og pris er kontrollert, test med separat autorisert testkunde i isolert miljø | En ordre, én varelinje, reservasjon, riktig pris, lot, faktura og sending |
| Økonomi | Kontroll mot faktiske bilag | Betalt og ubetalt skilles, dokumentert kost og inntekt |
| Offentlig tilbud | Send kun autorisert testforespørsel | Riktig mottak, ingen lagerreservasjon |
| Mobil | Særlig innlogging, feltmodus og modalvinduer | Knapper synlige, ingen horisontal rulling |

Åpne forhold: autentisert ende-til-ende-test og mobiltest; verifiser at offentlige tilbud fortsatt fungerer. Checkout har servergenerert transaksjon og sperret direkte kundeskriving, men idempotens ved nytt nettverksforsøk og samtidighet må verifiseres. Ingen lager- eller IVA-verdier skal antas. Ikke aktiver reelle ordre før kommersiell klargjøring er kontrollert.
