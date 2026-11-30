import type { BatchLog, Ingredient, Recipe } from '../types';

export interface BalancedTableOlivePlan {
  ingredients: Ingredient[];
  logs: BatchLog[];
  readyAfterDays: number;
  brineChangeDays: number[];
  marinadeDayFrom: number;
  notes: string;
  safetyTargets: string[];
}

export interface TableOlivePlanOptions {
  oliveKg: number;
  recipe?: Partial<Recipe>;
  startDate: string;
  oliveType?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T12:00:00`);
  date.setTime(date.getTime() + days * DAY_MS);
  return date.toISOString().slice(0, 10);
}

function rounded(value: number, decimals = 1): string {
  const factor = 10 ** decimals;
  return (Math.round(value * factor) / factor).toLocaleString('no-NO');
}

function ingredient(name: string, amount: number | string, unit: string): Ingredient {
  return { name, amount: typeof amount === 'number' ? rounded(amount) : amount, unit };
}

function notesFromRecipe(recipe?: Partial<Recipe>) {
  return recipe?.notes?.trim() ? `${recipe.notes.trim()}\n\n` : '';
}

export function buildBalancedTableOlivePlan(options: TableOlivePlanOptions): BalancedTableOlivePlan {
  const rawKg = Number(options.oliveKg);
  const oliveKg = Number.isFinite(rawKg) && rawKg > 0 ? rawKg : 0;
  const recipe = options.recipe;
  const startDate = options.startDate;
  const oliveType = options.oliveType || recipe?.recommendedOliveTypes?.[0] || 'bordoliven';

  const readyAfterDays = recipe?.readyAfterDays || 45;
  const marinadeDayFrom = recipe?.marinadeDayFrom || 30;
  const brineChangeDays = recipe?.brineChangeDays?.length ? recipe.brineChangeDays : [3, 7, 14, 21];

  // No generic preservative formulation: the validated SOP determines amounts.
  const ingredients: Ingredient[] = [
    ingredient('Rå oliven', oliveKg, 'kg'),
    ingredient('Vann og salt til fermentering', 'Etter validert SOP', ''),
    ingredient('Sluttlake og syre', 'Etter validert sluttprodukt/SOP', ''),
    ingredient('Smakstilsetninger', 'Egen formulering og risikovurdering', ''),
  ];
  // Saved recipes remain unchanged; their historic quantities are not an execution instruction.

  const logs: BatchLog[] = [
    {
      stage: 'PLUKKING',
      startDate,
      notes: `Sorter ${rounded(oliveKg)} kg ${oliveType}. Fjern skadde, myke og angrepne oliven. Vask og klargjør etter hygienerutine.`,
    },
    {
      stage: 'LAKE',
      startDate,
      notes: 'Forbehandling: følg godkjent intern SOP. Registrer start, stopp, ansvarlig person og kontrollpunkt i batchloggen.',
    },
    {
      stage: 'SKYLLING',
      startDate: addDays(startDate, 1),
      notes: 'Skylling og kontroll: dokumenter vannbytter, lukt, visuell kvalitet og at batchen er klar for lake/fermentering.',
    },
    {
      stage: 'LAKE',
      startDate: addDays(startDate, 3),
      notes: `Fermentering/saltlake: bruk validert prosess for partiet; registrer pH, målt salt med enhet, temperatur, prøvepunkt og tid. Foreløpige planpåminnelser: dag ${brineChangeDays.join(', ')}; ikke instruks om lakebytte eller tilstrekkelig kontrollfrekvens.`,
    },
    {
      stage: 'MARINERING',
      startDate: addDays(startDate, marinadeDayFrom),
      notes: 'Foreløpig vurderingsdato, ikke startordre. Marinering krever dokumentert prosesskontroll og vurdering av sluttlake, syre, ingredienser, emballasje og oppbevaring.',
    },
    {
      stage: 'LAGRING',
      startDate: addDays(startDate, marinadeDayFrom + 7),
      notes: 'Modning/lagring etter validert SOP. Registrer målinger og avvik. Sperr ved mistenkt forurensning eller uavklart prosessavvik; ikke smak på mistenkt parti.',
    },
    {
      stage: 'PAKKING',
      startDate: addDays(startDate, Math.max(readyAfterDays - 2, marinadeDayFrom + 8)),
      notes: 'Pakking: bruk rene beholdere, batchkode, ingrediensliste, nettoinnhold, produksjonsdato og lagringsinformasjon. Ikke pakk for salg før kvalitet er godkjent.',
    },
    {
      stage: 'SALG',
      startDate: addDays(startDate, readyAfterDays),
      notes: 'Foreløpig dato for frigivelsesvurdering, ikke salgstillatelse. Krever ansvarlig dokumentert frigivelse under virksomhetens HACCP, målejournal, lukkede avvik, holdbarhetsvurdering og korrekt merking.',
    },
  ];

  const safetyTargets = [
    'Rå oliven må behandles og/eller fermenteres før de er klare som bordoliven.',
    'Forbehandling er et kritisk kontrollpunkt og skal følge godkjent intern SOP.',
    'Fermentering krever dokumentert måleserie for pH, salt med enhet og temperatur etter validert SOP.',
    'Smak og kalenderdager er aldri bevis for mattrygghet; ingen automatisk frigivelse. Endret marinade må risikovurderes og avvik må avklares før salg.',
  ];

  const notes = `${notesFromRecipe(recipe)}Foreløpig arbeidsplan for ${rounded(oliveKg)} kg ${oliveType}. Datoer er kun planpåminnelser. Lake, syre, ingredienser og kontrollfrekvens fastsettes av validert prosess; ikke av automatisk skalering. Målejournal og ansvarlig frigivelse kreves før salg.\n\nSikkerhetsmål:\n- ${safetyTargets.join('\n- ')}`;

  return { ingredients, logs, readyAfterDays, brineChangeDays, marinadeDayFrom, notes, safetyTargets };
}

export function buildDefaultTableOliveRecipe(): Recipe {
  const plan = buildBalancedTableOlivePlan({ oliveKg: 100, startDate: new Date().toISOString().slice(0, 10), oliveType: 'Gordal / Changlot Real' });
  return {
    id: `R${Date.now()}`,
    name: 'Doña Anna klassisk bordoliven – lake og mild middelhavsmarinade',
    flavorProfile: 'middelhav',
    description: 'Planmal for grønne bordoliven. Mengder for lake, syre og marinade må fastsettes av validert SOP; datoer er vurderingspåminnelser.',
    recommendedOliveTypes: ['Gordal', 'Changlot Real', 'Genoesa'],
    ingredients: plan.ingredients,
    brineChangeDays: plan.brineChangeDays,
    marinadeDayFrom: plan.marinadeDayFrom,
    readyAfterDays: plan.readyAfterDays,
    rating: 4,
    notes: plan.notes,
    isAiGenerated: false,
    isQualityAssured: false,
  };
}
