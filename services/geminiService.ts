
import { GoogleGenAI, Type } from "@google/genai";
import { Sensor, Recipe, Ingredient } from "../types";
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { canonicalVarietyName, scoreReferenceEvidence } from './varietyReference';
import { buildOliveReferenceContext } from './oliveKnowledgeLibrary';
import { buildReviewedOliveContext } from './oliveReferenceReviews';
import { guardPruningPlan } from './pruningEvidenceGuard';

export interface FarmInsight {
  id: string;
  tittel: string;
  beskrivelse: string;
}

export interface OliveVarietyCandidate {
  name: string;
  confidence: number;
  supportingTraits: string[];
  contradictingTraits: string[];
}

export interface OliveExpertReview {
  verdict:'APPROVE'|'ADJUST'|'NEED_MORE_EVIDENCE';
  confidence:number;
  summary:string;
  agreements:string[];
  concerns:string[];
  blockingQuestions:string[];
  varietyReview?:{
    status:'AGREE'|'UNCERTAIN'|'DISAGREE';
    reason:string;
  };
  diagnosisReview?:{
    status:'AGREE'|'UNCERTAIN'|'DISAGREE';
    reason:string;
  };
  stepReviews:Array<{
    index:number;
    verdict:'KEEP'|'DOWNGRADE'|'REMOVE';
    riskLevel:'GREEN'|'YELLOW'|'RED';
    reason:string;
  }>;
}

export interface OliveInspectionResult {
  imageQuality: 'GOOD' | 'LIMITED' | 'INSUFFICIENT';
  visibleOrgans: {
    wholeTree: boolean;
    trunk: boolean;
    leaves: boolean;
    fruit: boolean;
    endocarp: boolean;
  };
  observations: string[];
  canopy: {
    density: string;
    lightPenetration: string;
    waterShoots: string;
    deadWood: string;
    crossingBranches: string;
  };
  leafSymptoms: string[];
  fruitTraits: string[];
  endocarpTraits: string[];
  varietyAssessment: {
    status: 'LIKELY' | 'POSSIBLE' | 'INSUFFICIENT';
    bestCandidate: string;
    confidence: number;
    candidates: OliveVarietyCandidate[];
    reasoning: string;
  };
  referenceComparison?: {
    used: boolean;
    referenceCount: number;
    bestCandidate: string;
    confidence: number;
    agreesWithInitial: boolean;
    reasoning: string;
  };
  nextPhotos: string[];
}

export interface PruningStep {
  area: string;
  action: string;
  priority: 'LAV' | 'MIDDELS' | 'HØY';
  x: number;
  y: number;
  confidence?: number;
  evidence?: string;
  riskLevel?: 'GREEN' | 'YELLOW' | 'RED';
  actionType?: 'REMOVE' | 'SHORTEN' | 'KEEP' | 'MONITOR';
  whyNow?: string;
  consequenceIfSkipped?: string;
}

export interface PruningPlan {
  treeType: string;
  ageEstimate: string;
  pruningSteps: PruningStep[];
  recommendedDate: string;
  timingAdvice: string;
  toolsNeeded: string[];
  confidence?: number;
  ageConfidence?: number;
  observationQuality?: 'GOOD' | 'LIMITED' | 'INSUFFICIENT';
  limitations?: string[];
  missingDetails?: string[];
  safetyNotes?: string[];
  treeStage?: 'YOUNG' | 'ESTABLISHING' | 'MATURE' | 'OLD_RENEWAL' | 'UNKNOWN';
  trainingSystem?: 'VASE' | 'HEDGE' | 'FREE' | 'UNKNOWN';
  pruningGoal?: string;
  decisionSummary?: string;
  expertReview?: OliveExpertReview;
}

export interface PlantDiagnosis {
  subject: string;
  variety: string;
  condition: 'SUNN' | 'OBSERVASJON' | 'SYK';
  diagnosis: string;
  actions: string[];
  confidence?: number;
  evidence?: string[];
}

export interface ExpertOliveReport {
  urgencyScore: number;           // 0–10, 10 = krev umiddelbar handling
  economicImpact: string;         // Estimert produksjonstap % og konsekvens
  yieldEstimate: string;          // Estimert kg/tre basert på tilstand
  fertilizerRecommendation: string; // NPK + mikronæring anbefaling
  irrigationNote: string;         // Vanningsbehov basert på visuell tilstand
  rejuvenationNeeded: boolean;    // Trenger foryngelsesbeskjæring
  nextKeyAction: string;          // Den ene viktigste handlingen nå
}

export interface ComprehensiveAnalysisResult {
  diagnosis: PlantDiagnosis;
  pruning: PruningPlan;
  expertReport: ExpertOliveReport;
  varietyConfidence: number;
  needsMoreImages: boolean;
  missingDetails: string[];
  inspection?: OliveInspectionResult;
  expertReview?: OliveExpertReview;
}

export interface DroneAnalysisResult {
  canopyDensity: string;
  ndviSimulated: number;
  waterStressLevel: 'Low' | 'Moderate' | 'High';
  thermalAnomalies: string[];
  treeCountEstimation: number;
  aerialSummary: string;
}

export interface IrrigationAdvice {
  recommendation: string;
  criticalFactors: string[];
  amount: string;
  timing: string;
  confidence: number;
  reasoning: string;
}

export interface CadastralDetails {
  cadastralId: string;
  municipalityCode: string;
  provinceCode: string;
  areaSqm: number;
  treeCount: number;
  neighbors: string[];
  landUse: string;
  soilQuality: string;
  municipality: string;
  latitude: number;
  longitude: number;
  description: string;
}

/**
 * AI key strategy
 * ---------------
 *  - If a user pastes a Gemini / Claude key in Settings (stored in localStorage)
 *    we hit the upstream API directly with that key — useful for local dev
 *    and BYOK scenarios.
 *  - Otherwise we route every request through our own serverless proxies at
 *    /api/ai/gemini and /api/ai/anthropic, which inject the real key from
 *    Vercel env vars (GEMINI_API_KEY / ANTHROPIC_API_KEY). The browser never
 *    sees the production key.
 */

/**
 * The Google GenAI SDK runs `new URL(baseUrl)` internally and throws
 * `TypeError: Failed to construct 'URL': Invalid URL` on a bare path like
 * `/api/ai/gemini`. We resolve to an absolute URL at runtime so the SDK is
 * happy in the browser; on the server (SSR / build) we fall back to the
 * relative path which is fine since the SDK isn't invoked there.
 */
const GEMINI_PROXY_BASE      = typeof window !== 'undefined'
  ? `${window.location.origin}/api/ai/gemini`
  : '/api/ai/gemini';
const ANTHROPIC_PROXY_URL    = '/api/ai/anthropic/v1/messages';
const OPENAI_PROXY_URL       = '/api/ai/openai/v1/chat/completions';
// Placeholder accepted by the SDK when we'll proxy and inject the real key
const PROXY_PLACEHOLDER_KEY  = 'proxied';

// Default fallback models — overridable per-call. Claude is tried in order:
// if the first model is unavailable to the configured key (model-not-found,
// permission_denied, etc.) the next is tried. This protects against model
// renames/deprecations breaking production silently.
const CLAUDE_MODEL_CHAIN     = [
  'claude-sonnet-4-5-20250929',
  'claude-3-5-sonnet-20241022',
  'claude-3-5-haiku-20241022',
];
const DEFAULT_CLAUDE_MODEL   = CLAUDE_MODEL_CHAIN[0];
const DEFAULT_OPENAI_MODEL   = 'gpt-4o-mini';
const DEFAULT_OPENAI_VISION_MODEL = 'gpt-4o-mini';

async function aiProxyJsonHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...extra };
  if (!isSupabaseConfigured) return headers;
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Keep AI health errors focused on the provider; missing auth can be
    // tightened server-side without changing every caller again.
  }
  return headers;
}

/**
 * True when the error suggests the model itself is the problem (renamed,
 * deprecated, not enabled for this key) rather than a transient network/auth
 * issue. Used to drive automatic fallback through CLAUDE_MODEL_CHAIN.
 */
function isModelError(err: unknown): boolean {
  const m = String((err as any)?.message || err || '').toLowerCase();
  return m.includes('not_found_error')
    || m.includes('model not found')
    || m.includes('does not exist')
    || m.includes('not available')
    || m.includes('permission_denied');
}

/**
 * Detects "quota exhausted / rate limited / billing" responses across all
 * three providers. We only fall back on these — real bugs (bad request,
 * auth) should still surface so we can fix them.
 */
function isQuotaError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('rate_limit') ||
    msg.includes('exhausted') ||
    msg.includes('insufficient') ||
    msg.includes('billing') ||
    msg.includes('429')
  );
}

/**
 * "Provider failed in a way the user shouldn't have to debug — try the next
 * provider." Includes: quota/billing, model deprecated/renamed (404, not
 * found), and transient 5xx server errors. Auth issues (401/403) and
 * malformed requests (400) are NOT here — those need to surface so we can
 * fix the bug or the key.
 */
function shouldFallback(err: unknown): boolean {
  if (isQuotaError(err) || isModelError(err)) return true;
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('http 404') ||
    msg.includes('http 500') ||
    msg.includes('http 502') ||
    msg.includes('http 503') ||
    msg.includes('http 504') ||
    msg.includes('overloaded')
  );
}

const LOCAL_OLIVE_CONTEXT = `
Gårdskontekst: Doña Anna, La Canya, Biar, Alicante. Innlandsklima med frost- og tørkerisiko.
Driftsforutsetninger oppgitt av eier: etablert olivenlund drives uten tidligere dryppvanning; plan om ca. 350 nye trær i 2027, med separat vannbehov. Dette er plan/strategi, ikke dokumentasjon på faktisk treantall eller at alle trær er uten vann. Bruk oppdaterte gårdsdata hvis de finnes; ved konflikt be om avklaring. Premiumolje og tidlig høsting er kvalitetsmål, ikke bevis på høy fenolverdi.
Lokale sortsnavn: Gordal (lokalt navn; ikke automatisk Gordal Sevillana), Changlot Real, Genoesa/Genovesa, Picual og Arbequina. Ikke tilordne sort eller alder til et bestemt tre uten evidens. Andre mulige lokale sorter er ikke bekreftet. Historiske Changlot Real-trær krever særskilt vern ved større inngrep.
Presisjonsregel: Ett kronebilde er ikke tilstrekkelig for sikker sort. Bruk blad, frukt, stein, målestokk og gårdshistorikk; ved utilstrekkelig grunnlag, ukjent sort.
`;

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeConfidence(value: unknown, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return clampNumber(n <= 1 ? n * 100 : n, 0, 100, fallback);
}

function defaultPruningDate() {
  const now = new Date();
  const year = now.getMonth() <= 1 ? now.getFullYear() : now.getFullYear() + 1;
  return `${year}-02-15`;
}

function normalizePriorityValue(value: unknown): PruningStep['priority'] {
  const raw = String(value || '').toUpperCase();
  if (raw.includes('HØY') || raw.includes('HOY') || raw.includes('HIGH')) return 'HØY';
  if (raw.includes('MIDDELS') || raw.includes('MEDIUM')) return 'MIDDELS';
  return 'LAV';
}

function normalizeRiskLevel(value: unknown, _confidence = 50): PruningStep['riskLevel'] {
  const raw=String(value||'').toUpperCase();
  if(raw.includes('GREEN')||raw.includes('GRØNN')||raw.includes('GRONN'))return'GREEN';
  if(raw.includes('RED')||raw.includes('RØD')||raw.includes('ROD'))return'RED';
  if(raw.includes('YELLOW')||raw.includes('GUL'))return'YELLOW';
  return 'YELLOW';
}

function normalizeExpertReview(raw:Partial<OliveExpertReview>|undefined):OliveExpertReview{
  const value=raw||{};
  const verdict:OliveExpertReview['verdict']=
    value.verdict==='APPROVE'||value.verdict==='ADJUST'||value.verdict==='NEED_MORE_EVIDENCE'
      ?value.verdict:'NEED_MORE_EVIDENCE';
  return{
    verdict,
    confidence:normalizeConfidence(value.confidence,50),
    summary:String(value.summary||'Kritikeren fant ikke nok grunnlag til en sikker ekstra vurdering.').slice(0,900),
    agreements:Array.isArray(value.agreements)?value.agreements.map(String).slice(0,8):[],
    concerns:Array.isArray(value.concerns)?value.concerns.map(String).slice(0,8):[],
    blockingQuestions:Array.isArray(value.blockingQuestions)?value.blockingQuestions.map(String).slice(0,6):[],
    varietyReview:value.varietyReview?{
      status:value.varietyReview.status==='AGREE'||value.varietyReview.status==='UNCERTAIN'||value.varietyReview.status==='DISAGREE'?value.varietyReview.status:'UNCERTAIN',
      reason:String(value.varietyReview.reason||'').slice(0,500),
    }:undefined,
    diagnosisReview:value.diagnosisReview?{
      status:value.diagnosisReview.status==='AGREE'||value.diagnosisReview.status==='UNCERTAIN'||value.diagnosisReview.status==='DISAGREE'?value.diagnosisReview.status:'UNCERTAIN',
      reason:String(value.diagnosisReview.reason||'').slice(0,500),
    }:undefined,
    stepReviews:Array.isArray(value.stepReviews)?value.stepReviews.slice(0,8).map((item:any)=>({
      index:Math.max(0,Math.floor(Number(item?.index)||0)),
      verdict:item?.verdict==='KEEP'||item?.verdict==='DOWNGRADE'||item?.verdict==='REMOVE'?item.verdict:'DOWNGRADE',
      riskLevel:item?.riskLevel==='GREEN'||item?.riskLevel==='YELLOW'||item?.riskLevel==='RED'?item.riskLevel:'YELLOW',
      reason:String(item?.reason||'').slice(0,500),
    })):[],
  };
}

function normalizeInspection(raw: Partial<OliveInspectionResult> | undefined): OliveInspectionResult {
  const value=raw||{};
  const visible=value.visibleOrgans||{} as OliveInspectionResult['visibleOrgans'];
  const va=value.varietyAssessment||{} as OliveInspectionResult['varietyAssessment'];
  const candidates=Array.isArray(va.candidates)?va.candidates.slice(0,4).map((item:any)=>({
    name:String(item?.name||'Ukjent sort').slice(0,80),
    confidence:normalizeConfidence(item?.confidence,0),
    supportingTraits:Array.isArray(item?.supportingTraits)?item.supportingTraits.map(String).slice(0,6):[],
    contradictingTraits:Array.isArray(item?.contradictingTraits)?item.contradictingTraits.map(String).slice(0,6):[],
  })):[];
  const confidence=normalizeConfidence(va.confidence,candidates[0]?.confidence||0);
  const status:OliveInspectionResult['varietyAssessment']['status']=
    va.status==='LIKELY'||va.status==='POSSIBLE'||va.status==='INSUFFICIENT'
      ?va.status
      :confidence>=75?'LIKELY':confidence>=40?'POSSIBLE':'INSUFFICIENT';
  return {
    imageQuality:value.imageQuality==='GOOD'||value.imageQuality==='LIMITED'||value.imageQuality==='INSUFFICIENT'?value.imageQuality:'LIMITED',
    visibleOrgans:{
      wholeTree:Boolean(visible.wholeTree),
      trunk:Boolean(visible.trunk),
      leaves:Boolean(visible.leaves),
      fruit:Boolean(visible.fruit),
      endocarp:Boolean(visible.endocarp),
    },
    observations:Array.isArray(value.observations)?value.observations.map(String).slice(0,12):[],
    canopy:{
      density:String(value.canopy?.density||'Ukjent').slice(0,180),
      lightPenetration:String(value.canopy?.lightPenetration||'Ukjent').slice(0,180),
      waterShoots:String(value.canopy?.waterShoots||'Ikke sikkert vurdert').slice(0,180),
      deadWood:String(value.canopy?.deadWood||'Ikke sikkert vurdert').slice(0,180),
      crossingBranches:String(value.canopy?.crossingBranches||'Ikke sikkert vurdert').slice(0,180),
    },
    leafSymptoms:Array.isArray(value.leafSymptoms)?value.leafSymptoms.map(String).slice(0,8):[],
    fruitTraits:Array.isArray(value.fruitTraits)?value.fruitTraits.map(String).slice(0,8):[],
    endocarpTraits:Array.isArray(value.endocarpTraits)?value.endocarpTraits.map(String).slice(0,8):[],
    varietyAssessment:{
      status,
      bestCandidate:String(va.bestCandidate||candidates[0]?.name||'Ukjent sort').slice(0,80),
      confidence,
      candidates,
      reasoning:String(va.reasoning||'Ikke nok morfologiske trekk til sikker sortsidentifikasjon.').slice(0,900),
    },
    referenceComparison:value.referenceComparison?{
      used:Boolean(value.referenceComparison.used),
      referenceCount:Math.max(0,Math.floor(Number(value.referenceComparison.referenceCount)||0)),
      bestCandidate:String(value.referenceComparison.bestCandidate||'Ukjent sort').slice(0,80),
      confidence:normalizeConfidence(value.referenceComparison.confidence,0),
      agreesWithInitial:Boolean(value.referenceComparison.agreesWithInitial),
      reasoning:String(value.referenceComparison.reasoning||'').slice(0,900),
    }:undefined,
    nextPhotos:Array.isArray(value.nextPhotos)?value.nextPhotos.map(String).slice(0,6):[],
  };
}

function normalizeCondition(value: unknown): PlantDiagnosis['condition'] {
  const raw = String(value || '').toUpperCase();
  if (raw.includes('SYK') || raw.includes('DISEASE') || raw.includes('SICK')) return 'SYK';
  if (raw.includes('OBS') || raw.includes('WARN') || raw.includes('STRESS')) return 'OBSERVASJON';
  return 'SUNN';
}

function validIsoDate(value: unknown) {
  const raw = String(value || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : defaultPruningDate();
}

function sanitizePruningPlan(raw: Partial<PruningPlan> | undefined, varietyConfidence = 0): PruningPlan {
  const plan = raw || {};
  const steps = Array.isArray(plan.pruningSteps) ? plan.pruningSteps : [];
  const normalizedSteps = steps
    .filter((step: any) => step && step.area && step.action)
    .slice(0, 8)
    .map((step: any): PruningStep => ({
      area: String(step.area).slice(0, 120),
      action: String(step.action).slice(0, 420),
      priority: normalizePriorityValue(step.priority),
      x: clampNumber(step.x, 0, 100, 50),
      y: clampNumber(step.y, 0, 100, 50),
      confidence: normalizeConfidence(step.confidence, 50),
      evidence: step.evidence ? String(step.evidence).slice(0, 220) : undefined,
      riskLevel: normalizeRiskLevel(step.riskLevel, normalizeConfidence(step.confidence,50)),
      actionType: ['REMOVE','SHORTEN','KEEP','MONITOR'].includes(String(step.actionType||'').toUpperCase()) ? String(step.actionType).toUpperCase() as PruningStep['actionType'] : 'MONITOR',
      whyNow: step.whyNow ? String(step.whyNow).slice(0,320) : undefined,
      consequenceIfSkipped: step.consequenceIfSkipped ? String(step.consequenceIfSkipped).slice(0,320) : undefined,
    }));

  const confidence = normalizeConfidence(plan.confidence, normalizedSteps.length ? 60 : 20);
  const observationQuality =
    plan.observationQuality === 'GOOD' || plan.observationQuality === 'LIMITED' || plan.observationQuality === 'INSUFFICIENT'
      ? plan.observationQuality
      : confidence >= 75 ? 'GOOD' : confidence >= 45 ? 'LIMITED' : 'INSUFFICIENT';

  const treeType = String(plan.treeType || '').trim() || 'Oliven tre - sort ukjent';
  const safeTreeType = varietyConfidence && varietyConfidence < 70 && !/ukjent/i.test(treeType)
    ? `Oliven tre - sort ukjent (mulig ${treeType}, lav sikkerhet)`
    : treeType;

  return {
    treeType: safeTreeType,
    ageEstimate: String(plan.ageEstimate || 'Ukjent alder - krever synlig stamme/stammediameter').slice(0, 140),
    pruningSteps: normalizedSteps,
    recommendedDate: validIsoDate(plan.recommendedDate),
    timingAdvice: String(plan.timingAdvice || 'I Alicante/Biar bør større strukturbeskjæring normalt planlegges etter innhøsting og utenom sterk sommerstress. Gjør bare lett fjerning av skudd/tørt virke når bildegrunnlaget tilsier det.').slice(0, 700),
    toolsNeeded: Array.isArray(plan.toolsNeeded) ? plan.toolsNeeded.map(String).slice(0, 8) : ['Desinfisert beskjæringssaks', 'Sag for større greiner', 'Hansker/vernebriller'],
    confidence,
    ageConfidence: normalizeConfidence(plan.ageConfidence, /ukjent/i.test(String(plan.ageEstimate || '')) ? 20 : 45),
    observationQuality,
    limitations: Array.isArray(plan.limitations) ? plan.limitations.map(String).slice(0, 6) : [],
    missingDetails: Array.isArray(plan.missingDetails) ? plan.missingDetails.map(String).slice(0, 8) : [],
    safetyNotes: Array.isArray(plan.safetyNotes) ? plan.safetyNotes.map(String).slice(0, 6) : [],
    treeStage: ['YOUNG','ESTABLISHING','MATURE','OLD_RENEWAL','UNKNOWN'].includes(String(plan.treeStage||'')) ? plan.treeStage : 'UNKNOWN',
    trainingSystem: ['VASE','HEDGE','FREE','UNKNOWN'].includes(String(plan.trainingSystem||'')) ? plan.trainingSystem : 'UNKNOWN',
    pruningGoal: plan.pruningGoal ? String(plan.pruningGoal).slice(0,400) : undefined,
    decisionSummary: plan.decisionSummary ? String(plan.decisionSummary).slice(0,700) : undefined,
    expertReview: plan.expertReview ? normalizeExpertReview(plan.expertReview) : undefined,
  };
}

function sanitizeComprehensiveAnalysis(raw: Partial<ComprehensiveAnalysisResult>): ComprehensiveAnalysisResult {
  const diagnosis = raw.diagnosis || {} as PlantDiagnosis;
  const varietyConfidence = normalizeConfidence(raw.varietyConfidence ?? diagnosis.confidence, 0);
  const rawVariety = String(diagnosis.variety || '').trim();
  const variety = !rawVariety || (varietyConfidence < 70 && !/ukjent/i.test(rawVariety))
    ? (rawVariety ? `Ukjent sort (mulig ${rawVariety}, lav sikkerhet)` : 'Ukjent sort')
    : rawVariety;
  const pruning = sanitizePruningPlan(raw.pruning, varietyConfidence);
  const missingDetails = Array.isArray(raw.missingDetails) ? raw.missingDetails.map(String).slice(0, 10) : [];
  const needsMoreImages = Boolean(raw.needsMoreImages || varietyConfidence < 70 || pruning.observationQuality !== 'GOOD');

  return {
    diagnosis: {
      subject: String(diagnosis.subject || 'Oliven tre i Biar, Alicante').slice(0, 160),
      variety,
      condition: normalizeCondition(diagnosis.condition),
      diagnosis: String(diagnosis.diagnosis || 'Ingen sikker diagnose. Krever flere bilder eller feltkontroll før tiltak besluttes.').slice(0, 1000),
      actions: Array.isArray(diagnosis.actions) ? diagnosis.actions.map(String).slice(0, 8) : ['Ta flere bilder før endelig beslutning.'],
      confidence: normalizeConfidence(diagnosis.confidence, varietyConfidence),
      evidence: Array.isArray(diagnosis.evidence) ? diagnosis.evidence.map(String).slice(0, 8) : [],
    },
    pruning,
    expertReport: {
      urgencyScore: clampNumber(raw.expertReport?.urgencyScore, 0, 10, 3),
      economicImpact: String(raw.expertReport?.economicImpact || 'Ikke beregnbart fra bilde alene. Krever historiske avlingsdata og feltkontroll.').slice(0, 500),
      yieldEstimate: String(raw.expertReport?.yieldEstimate || 'Ikke beregnbart fra bilde alene.').slice(0, 260),
      fertilizerRecommendation: String(raw.expertReport?.fertilizerRecommendation || 'Ikke gi presis gjødselplan uten jord-/bladanalyse. Vurder bladprøve og jordprøve før NPK-dose.').slice(0, 520),
      irrigationNote: String(raw.expertReport?.irrigationNote || 'Visuell vurdering kan indikere stress, men vanningsdose krever jordfuktighet, ET0 og værdata.').slice(0, 520),
      rejuvenationNeeded: Boolean(raw.expertReport?.rejuvenationNeeded),
      nextKeyAction: String(raw.expertReport?.nextKeyAction || (needsMoreImages ? 'Ta flere diagnostiske bilder før endelig tiltak.' : 'Utfør kun tiltak med tydelig visuell begrunnelse.')).slice(0, 320),
    },
    varietyConfidence,
    needsMoreImages,
    missingDetails: missingDetails.length ? missingDetails : (
      needsMoreImages ? ['nærbilde av bladoverside og underside', 'frukt/stein hvis tilgjengelig', 'hele treet med stamme', 'parsell og kjent sortshistorikk'] : []
    ),
    inspection: raw.inspection ? normalizeInspection(raw.inspection) : undefined,
    expertReview: raw.expertReview ? normalizeExpertReview(raw.expertReview) : undefined,
  };
}

export class GeminiService {
  private cache = new Map<string, CadastralDetails>();

  private getClaudeKey(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem('olivia_claude_api_key') || null;
  }

  private getGeminiKey(): string {
    if (typeof localStorage === 'undefined') return '';
    return localStorage.getItem('olivia_gemini_api_key') || '';
  }

  /** True when we should route AI calls through our serverless proxies. */
  private useGeminiProxy(): boolean { return !this.getGeminiKey(); }
  private useClaudeProxy(): boolean { return !this.getClaudeKey(); }

  private getAI() {
    if (this.useGeminiProxy()) {
      // Point the SDK at our proxy; the placeholder key is never used upstream.
      return new GoogleGenAI({
        apiKey: PROXY_PLACEHOLDER_KEY,
        httpOptions: { baseUrl: GEMINI_PROXY_BASE },
      });
    }
    return new GoogleGenAI({ apiKey: this.getGeminiKey() });
  }

  /**
   * Vision call that returns the raw model text.
   *
   * Two important quirks that broke production previously:
   *  - The Google REST API expects camelCase (`inlineData`, `mimeType`,
   *    `responseMimeType`). Snake-case sometimes works, sometimes silently
   *    returns empty content. Always send camelCase.
   *  - Callers used to do `JSON.parse(text)` directly on the return. That
   *    works for Gemini (clean JSON via `responseMimeType`) but blows up on
   *    the Claude/OpenAI fallback because they often wrap output in
   *    ```json fences. Use {@link callVisionJson} instead so `extractJson`
   *    runs uniformly across all three providers.
   */
  private async callGeminiVision(imagesBase64: string[], prompt: string): Promise<string> {
    return this.runWithFallback(
      async () => {
        const imageParts = imagesBase64.map(data => ({
          inlineData: {
            mimeType: data.startsWith('iVBOR') ? 'image/png' : 'image/jpeg',
            data,
          },
        }));

        const body = {
          contents: [{ parts: [...imageParts, { text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        };

        const url = this.useGeminiProxy()
          ? `${GEMINI_PROXY_BASE}/v1beta/models/gemini-2.5-flash:generateContent`
          : `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${this.getGeminiKey()}`;

        const response = await fetch(url, {
          method: 'POST',
          headers: this.useGeminiProxy() ? await aiProxyJsonHeaders() : { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          const errMsg = (err as any)?.error?.message || `HTTP ${response.status}`;
          throw new Error(errMsg);
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error('Tom respons fra Gemini API');
        return text;
      },
      prompt,
      // Fallback returns raw text — caller is responsible for tolerant JSON
      // parsing (or use `callVisionJson` which does it for them).
      (text) => text,
      { json: true, images: imagesBase64 },
    );
  }

  /**
   * Vision call that returns parsed JSON. Use this for any vision endpoint
   * that expects a structured response — it tolerates markdown-wrapped
   * fallback output from Claude/OpenAI.
   */
  private async callVisionJson<T>(imagesBase64: string[], prompt: string, fallback: T): Promise<T> {
    const text = await this.callGeminiVision(imagesBase64, prompt);
    return this.extractJson<T>(text, fallback);
  }

  async callClaude(prompt: string, model?: string): Promise<string> {
    const tryModel = async (m: string): Promise<string> => {
      const useProxy = this.useClaudeProxy();
      const url = useProxy ? ANTHROPIC_PROXY_URL : 'https://api.anthropic.com/v1/messages';

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
      };
      if (!useProxy) {
        headers['x-api-key'] = this.getClaudeKey()!;
        headers['anthropic-dangerous-direct-browser-access'] = 'true';
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: useProxy ? await aiProxyJsonHeaders(headers) : headers,
        body: JSON.stringify({
          model: m,
          max_tokens: 4096,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error((err as { error?: { message?: string } }).error?.message || `Claude API feil: ${response.status}`);
      }
      const data = await response.json() as { content: Array<{ type: string; text: string }> };
      return data.content[0]?.text || '';
    };

    // If caller pinned a specific model, honour it. Otherwise walk the chain.
    if (model) return tryModel(model);
    let lastErr: any;
    for (const m of CLAUDE_MODEL_CHAIN) {
      try { return await tryModel(m); }
      catch (e: any) {
        lastErr = e;
        if (!isModelError(e)) throw e; // auth/quota etc. — don't try more models
        console.warn(`[geminiService] Claude model ${m} unavailable, trying next…`, e?.message);
      }
    }
    throw lastErr ?? new Error('Ingen Claude-modeller var tilgjengelige');
  }

  /** Vision call to Claude — used as fallback when Gemini quota is hit. */
  private async callClaudeVision(imagesBase64: string[], prompt: string, model?: string): Promise<string> {
    const tryModel = async (m: string): Promise<string> => {
      const useProxy = this.useClaudeProxy();
      const url = useProxy ? ANTHROPIC_PROXY_URL : 'https://api.anthropic.com/v1/messages';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
      };
      if (!useProxy) {
        headers['x-api-key'] = this.getClaudeKey()!;
        headers['anthropic-dangerous-direct-browser-access'] = 'true';
      }
      const content: any[] = imagesBase64.map(data => ({
        type: 'image',
        source: {
          type: 'base64',
          media_type: data.startsWith('iVBOR') ? 'image/png' : 'image/jpeg',
          data,
        },
      }));
      content.push({ type: 'text', text: prompt });
      const response = await fetch(url, {
        method: 'POST',
        headers: useProxy ? await aiProxyJsonHeaders(headers) : headers,
        body: JSON.stringify({ model: m, max_tokens: 4096, messages: [{ role: 'user', content }] }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error((err as { error?: { message?: string } }).error?.message || `Claude vision: HTTP ${response.status}`);
      }
      const data = await response.json() as { content: Array<{ type: string; text: string }> };
      return data.content[0]?.text || '';
    };

    if (model) return tryModel(model);
    let lastErr: any;
    for (const m of CLAUDE_MODEL_CHAIN) {
      try { return await tryModel(m); }
      catch (e: any) {
        lastErr = e;
        if (!isModelError(e)) throw e;
        console.warn(`[geminiService] Claude vision model ${m} unavailable, trying next…`, e?.message);
      }
    }
    throw lastErr ?? new Error('Ingen Claude-vision-modeller var tilgjengelige');
  }

  /** Text call to OpenAI Chat Completions — second-tier fallback. */
  async callOpenAI(prompt: string, model: string = DEFAULT_OPENAI_MODEL, json: boolean = false): Promise<string> {
    const body: any = {
      model,
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    };
    if (json) body.response_format = { type: 'json_object' };
    const response = await fetch(OPENAI_PROXY_URL, {
      method: 'POST',
      headers: await aiProxyJsonHeaders(),
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error((err as { error?: { message?: string } }).error?.message || `OpenAI API feil: ${response.status}`);
    }
    const data = await response.json() as { choices: Array<{ message: { content: string } }> };
    return data.choices?.[0]?.message?.content || '';
  }

  private async callSupabaseVision(imagesBase64:string[],prompt:string):Promise<string>{
    if(!isSupabaseConfigured)throw new Error('Supabase er ikke konfigurert.');
    const {data,error}=await supabase.functions.invoke('olivia-vision',{
      body:{
        prompt,
        images:imagesBase64.map(data=>({data,mimeType:'image/jpeg'})),
      },
    });
    if(error)throw new Error(error.message||'Supabase vision feilet.');
    if(data?.error)throw new Error(Array.isArray(data.details)?data.details.join(' | '):String(data.error));
    const text=String(data?.text||'').trim();
    if(!text)throw new Error('Supabase vision returnerte tomt svar.');
    return text;
  }

  /** Vision call to OpenAI — used as second-tier fallback. Accepts raw base64 OR data-URL. */
  private async callOpenAIVision(imagesBase64: string[], prompt: string, model: string = DEFAULT_OPENAI_VISION_MODEL): Promise<string> {
    const content: any[] = imagesBase64.map(data => ({
      type: 'image_url',
      image_url: {
        url: data.startsWith('data:') ? data : `data:image/jpeg;base64,${data}`,
      },
    }));
    content.push({ type: 'text', text: prompt });
    const response = await fetch(OPENAI_PROXY_URL, {
      method: 'POST',
      headers: await aiProxyJsonHeaders(),
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        messages: [{ role: 'user', content }],
      }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error((err as { error?: { message?: string } }).error?.message || `OpenAI vision: HTTP ${response.status}`);
    }
    const data = await response.json() as { choices: Array<{ message: { content: string } }> };
    return data.choices?.[0]?.message?.content || '';
  }

  /**
   * Robust JSON extractor. Claude/OpenAI sometimes wrap JSON in markdown code
   * blocks or add explanatory prose. This pulls out the first valid JSON
   * object/array we can parse.
   */
  private extractJson<T = any>(text: string, fallback?: T): T {
    if (!text) {
      if (fallback !== undefined) return fallback;
      throw new Error('Tom respons fra AI.');
    }
    // 1. Try direct parse
    try { return JSON.parse(text) as T; } catch {}
    // 2. Try ```json ... ``` block
    const block = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (block) {
      try { return JSON.parse(block[1]) as T; } catch {}
    }
    // 3. Try first {...} or [...]
    const obj = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (obj) {
      try { return JSON.parse(obj[1]) as T; } catch {}
    }
    if (fallback !== undefined) return fallback;
    throw new Error('Kunne ikke tolke JSON-svar fra AI.');
  }

  /**
   * Run a Gemini call; on quota errors, fall back to Claude, then OpenAI.
   * Real errors (auth, bad request) are re-thrown unchanged.
   *
   * Captures the *specific* failure reason from each provider so the final
   * error message can tell the user (or admin) exactly what to fix — e.g.
   * "ANTHROPIC_API_KEY is not configured" vs "credit balance too low" vs
   * "model not found". Generic "all three failed" messages were unhelpful
   * because they hid the real problem.
   *
   * @param geminiFn      The original Gemini call. Returns parsed result T.
   * @param fallbackPrompt Plain-text prompt for the fallback LLMs (no Gemini schemas).
   * @param parser        Parses the fallback LLM's text response into T.
   * @param opts.json     Append "Return ONLY valid JSON" hint to prompt.
   * @param opts.images   Optional base64 images — switches to vision fallback.
   */
  private async runWithFallback<T>(
    geminiFn: () => Promise<T>,
    fallbackPrompt: string,
    parser: (text: string) => T,
    opts: { json?: boolean; images?: string[] } = {},
  ): Promise<T> {
    let geminiErrMsg = '';
    try {
      return await geminiFn();
    } catch (e: any) {
      geminiErrMsg = e?.message || String(e);
      if (!shouldFallback(e)) throw e;
      console.warn('[geminiService] Gemini failed (quota/model/server), attempting Claude fallback…', geminiErrMsg);
    }

    const promptForFallback = opts.json
      ? `${fallbackPrompt}\n\nVIKTIG: Returner KUN gyldig JSON, uten markdown-koding eller annen tekst rundt.`
      : fallbackPrompt;

    // Tier 1: Claude
    let claudeErrMsg = '';
    try {
      const text = opts.images?.length
        ? await this.callClaudeVision(opts.images, promptForFallback)
        : await this.callClaude(promptForFallback);
      return parser(text);
    } catch (claudeErr: any) {
      claudeErrMsg = claudeErr?.message || String(claudeErr);
      console.warn('[geminiService] Claude fallback failed, trying OpenAI…', claudeErrMsg);
    }

    // Tier 2: OpenAI
    let openaiErrMsg = '';
    try {
      const text = opts.images?.length
        ? await this.callOpenAIVision(opts.images, promptForFallback)
        : await this.callOpenAI(promptForFallback, DEFAULT_OPENAI_MODEL, !!opts.json);
      return parser(text);
    } catch (openaiErr: any) {
      openaiErrMsg = openaiErr?.message || String(openaiErr);
      console.error('[geminiService] OpenAI fallback also failed', openaiErrMsg);
    }

    // Build a user-actionable error. Translate the most common known causes
    // into Norwegian so the user knows what to do without opening DevTools.
    const explain = (msg: string): string => {
      const m = msg.toLowerCase();
      if (m.includes('not configured')) return `Mangler API-nøkkel i Vercel (${msg})`;
      if (m.includes('insufficient') || m.includes('credit') || m.includes('billing')) return `Kontoen er tom eller uten kreditt (${msg})`;
      if (m.includes('quota') || m.includes('exhausted') || m.includes('429') || m.includes('rate')) return `Kvote/rate-limit nådd (${msg})`;
      if (m.includes('not_found_error') || m.includes('model')) return `Ugyldig modell-navn (${msg})`;
      if (m.includes('401') || m.includes('unauthor')) return `Ugyldig API-nøkkel (${msg})`;
      return msg || 'ukjent feil';
    };

    if(opts.images?.length){
      try{
        const text=await this.callSupabaseVision(opts.images,promptForFallback);
        return parser(text);
      }catch(edgeErr:any){
        const edgeMsg=edgeErr?.message||String(edgeErr);
        throw new Error(
          'AI-analyse feilet i både Vercel og Supabase:\n' +
          `• Gemini: ${explain(geminiErrMsg)}\n` +
          `• Claude: ${explain(claudeErrMsg)}\n` +
          `• OpenAI: ${explain(openaiErrMsg)}\n` +
          `• Supabase vision: ${edgeMsg}`
        );
      }
    }

    throw new Error(
      'AI-analyse feilet for alle tre leverandører:\n' +
      `• Gemini: ${explain(geminiErrMsg)}\n` +
      `• Claude: ${explain(claudeErrMsg)}\n` +
      `• OpenAI: ${explain(openaiErrMsg)}\n\n` +
      'Sjekk /api/ai/health for status, eller åpne Innstillinger → AI-helsesjekk.',
    );
  }

  private async generateText(prompt: string): Promise<string> {
    // Prefer Claude only when the user has explicitly set a Claude key
    if (this.getClaudeKey()) {
      return this.callClaude(prompt);
    }
    return this.runWithFallback(
      async () => {
        const ai = this.getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });
        return response.text ?? '';
      },
      prompt,
      (text) => text,
    );
  }

  async analyzeParcelCadastre(searchQueryOrCoords: string, lang: string = 'no'): Promise<CadastralDetails> {
    const cacheKey = searchQueryOrCoords.trim().toUpperCase();
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    const ai = this.getAI();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Du er en spesialisert agent for spansk eiendomsinformasjon (Catastro).
        OPPGAVE: Identifiser matrikkeldata for følgende forespørsel: "${searchQueryOrCoords}".

        INSTRUKSER:
        1. Bruk Google Search til å finne offisielle matrikkeldata fra Sede Electrónica del Catastro.
        2. Identifiser "Referencia Catastral" (20 tegn) og arealet i m2.
        3. Hvis forespørselen er for Biar, Alicante, starter referansen ofte med 03040A.
        4. Returner nøyaktige GPS-koordinater (lat/lon) for senteret av parsellen.

        Returner KUN JSON:
        {
          "cadastralId": "20 tegn",
          "municipalityCode": "3 siffer",
          "provinceCode": "2 siffer",
          "areaSqm": antall_m2,
          "treeCount": estimert_trær,
          "neighbors": [],
          "landUse": "Klassifisering",
          "soilQuality": "Beskrivelse",
          "municipality": "Navn",
          "latitude": float,
          "longitude": float,
          "description": "Kort sammendrag"
        }`,
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.1,
        }
      });
      
      const text = response.text || "";
      const jsonMatch = text.match(/\{[\s\S]*?\}/);
      
      if (jsonMatch) {
        const data = JSON.parse(jsonMatch[0]) as CadastralDetails;
        
        if (!data.cadastralId || data.cadastralId.length < 14) {
          throw new Error("Fant ikke en gyldig matrikkelreferanse. Vennligst sjekk Polígono/Parcela.");
        }
        
        this.cache.set(cacheKey, data);
        return data;
      }
      
      throw new Error("Kunne ikke tyde svaret fra matrikkelregisteret.");
    } catch (error: any) {
      console.error("Cadastral Analysis Error:", error);
      if (error.message?.includes('500') || error.message?.includes('xhr')) {
        throw new Error("Tilkoblingsproblem mot spanske registre. Prøv igjen om noen sekunder.");
      }
      throw error;
    }
  }

  async adjustRecipe(currentRecipe: Partial<Recipe>, prompt: string, lang: string = 'no', flavorTarget?: string): Promise<Partial<Recipe>> {
    const flavorContext: Record<string, string> = {
      mild:      'Mild og balansert. Passer for supermarked og massemarked globalt. Klassisk smak uten dominerende urter.',
      syrlig:    'Syrlig/acidic profil. Passer for italienske og spanske antipasti-markeder. Eddik, sitron og laktosyre fremheves.',
      frisk:     'Frisk og lett. Passer for premium-markeder i Skandinavia og Benelux. Lette urter som dill, persille, sitron.',
      krydret:   'Krydret/spicy. Passer for arabiske, latinamerikanske og asiatiske markeder. Chilli, paprika, hvitløk fremheves.',
      sterk:     'Sterk og intens. Passer for spesialbutikker og foodie-markeder. Rosmarin, timian, hvitløk, pepper dominerer.',
      middelhav: 'Klassisk middelhavsstil. Passer for gourmetrestauranter og delicatessen. Olivenolje, rosmarin, timian, laurbær.',
    };
    const marketNote = flavorTarget && flavorContext[flavorTarget]
      ? `\n\nMARKEDSMÅL: ${flavorContext[flavorTarget]}`
      : '';

    const fullPrompt = `Du er en ekspert på produksjon av bordoliven og matvaresikkerhet med 20 års erfaring fra Spania og Italia.
${buildOliveReferenceContext('recipe')}
${await buildReviewedOliveContext('recipe')}
Kun smaksutvikling. Bevar validert sikkerhetsprosess, ikke juster konserveringskritiske grenser eller angi holdbarhet/frigivelse uten dokumentert validering. Ved slik forespørsel, behold opprinnelige ingredienser og forklar i notes hvorfor.

Juster denne oppskriften for bordoliven basert på brukerens ønske.
Alle mengder skal være per 1 liter saltlake/marinade (standardisert basis).

Nåværende oppskrift: ${JSON.stringify(currentRecipe)}

Brukerens ønske: "${prompt}"${marketNote}

Returner justert oppskrift med eksakte mengder. Tenk på balanse mellom salt, syre, fett og aromater.
Svar i JSON med feltene: name, description, flavorProfile, ingredients (array av {name, amount, unit}), notes, readyAfterDays.`;

    return this.runWithFallback<Partial<Recipe>>(
      async () => {
        const ai = this.getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: fullPrompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                flavorProfile: { type: Type.STRING },
                ingredients: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      amount: { type: Type.STRING },
                      unit: { type: Type.STRING }
                    },
                    required: ['name', 'amount', 'unit']
                  }
                },
                notes: { type: Type.STRING },
                readyAfterDays: { type: Type.NUMBER },
              }
            }
          }
        });
        return JSON.parse(response.text || "{}");
      },
      fullPrompt,
      (text) => this.extractJson<Partial<Recipe>>(text, {}),
      { json: true },
    );
  }

  async suggestIngredientAmount(
    ingredientName: string,
    currentIngredients: Ingredient[],
    flavorTarget: string,
    batchKg: number = 100
  ): Promise<{ amount: string; unit: string; rationale: string }> {
    const flavorContext: Record<string, string> = {
      mild:      'mild og balansert smak',
      syrlig:    'syrlig/acidic profil med eddik og sitron',
      frisk:     'frisk og lett med lette urter',
      krydret:   'krydret/spicy med chilli og paprika',
      sterk:     'sterk og intens med dominerende urter',
      middelhav: 'klassisk middelhavsstil med olivenolje og urter',
    };

    const fullPrompt = `Du er ekspert på produksjon av bordoliven med 20 års erfaring.
${buildOliveReferenceContext('recipe')}
${await buildReviewedOliveContext('recipe')}
Kun smaksforslag innen en allerede validert prosess. Hvis ingrediensen påvirker konservering eller sikkerhet og grunnlag mangler, returner amount='Ikke beregnbart' og forklar behov for faglig kontroll.

Nåværende oppskrift (per 1 liter saltlake): ${JSON.stringify(currentIngredients)}
Batch-størrelse: ${batchKg} kg oliven
Ønsket smaksprofil: ${flavorContext[flavorTarget] || flavorTarget}
Ingredient som skal legges til: ${ingredientName}

Foreslå eksakt mengde av "${ingredientName}" per 1 liter saltlake for å oppnå god smaksbalanse.
Husk matvaresikkerhet og typiske mengder i profesjonell olivenproduksjon.
Gi en kort norsk forklaring på hvorfor denne mengden er riktig.

Svar i JSON med feltene: amount (string), unit (string), rationale (string).`;

    const fallback = { amount: '1', unit: 'stk', rationale: '' };
    return this.runWithFallback<{ amount: string; unit: string; rationale: string }>(
      async () => {
        const ai = this.getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: fullPrompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                amount: { type: Type.STRING },
                unit:   { type: Type.STRING },
                rationale: { type: Type.STRING }
              },
              required: ['amount', 'unit', 'rationale']
            }
          }
        });
        return JSON.parse(response.text || JSON.stringify(fallback));
      },
      fullPrompt,
      (text) => this.extractJson(text, fallback),
      { json: true },
    );
  }

  private async callExpertCritic(prompt:string):Promise<OliveExpertReview>{
    const fallback={} as OliveExpertReview;
    try{
      const text=await this.generateText(prompt);
      return normalizeExpertReview(this.extractJson<OliveExpertReview>(text,fallback));
    }catch(primaryError){
      if(!isSupabaseConfigured)throw primaryError;
      const {data,error}=await supabase.functions.invoke('ai-proxy',{
        body:{provider:'gemini',task:'olivia_expert_critic',prompt},
      });
      if(error)throw primaryError;
      const text=String(data?.text||'').trim();
      if(!text)throw primaryError;
      return normalizeExpertReview(this.extractJson<OliveExpertReview>(text,fallback));
    }
  }

  private needsComprehensiveCritic(result:ComprehensiveAnalysisResult){
    return result.varietyConfidence<70
      || Number(result.diagnosis.confidence||0)<65
      || result.pruning.pruningSteps.some(step=>step.riskLevel==='YELLOW'||step.riskLevel==='RED')
      || Number(result.pruning.confidence||0)<65
      || result.needsMoreImages;
  }

  private needsPruningCritic(plan:PruningPlan){
    return Number(plan.confidence||0)<70
      || plan.pruningSteps.some(step=>step.riskLevel==='YELLOW'||step.riskLevel==='RED')
      || plan.pruningSteps.some(step=>step.actionType==='REMOVE'&&Number(step.confidence||0)<75);
  }

  private applyCriticToPlan(plan:PruningPlan,review:OliveExpertReview):PruningPlan{
    const stepReviewByIndex=new Map(review.stepReviews.map(item=>[item.index,item]));
    const steps=plan.pruningSteps.map((step,index)=>{
      const critique=stepReviewByIndex.get(index);
      if(!critique||critique.verdict==='KEEP')return step;
      if(critique.verdict==='REMOVE'){
        return{
          ...step,
          actionType:'MONITOR' as const,
          riskLevel:'RED' as const,
          confidence:Math.min(Number(step.confidence||50),Math.max(20,review.confidence)),
          action:'Ikke utfør dette inngrepet ennå. '+step.action,
          whyNow:[step.whyNow,critique.reason].filter(Boolean).join(' · '),
        };
      }
      return{
        ...step,
        riskLevel:step.riskLevel==='RED'||critique.riskLevel==='RED'?'RED':step.riskLevel==='YELLOW'||critique.riskLevel==='YELLOW'?'YELLOW':'GREEN',
        confidence:Math.min(Number(step.confidence||50),Math.max(30,review.confidence)),
        whyNow:[step.whyNow,critique.reason].filter(Boolean).join(' · '),
      };
    });
    return{
      ...plan,
      pruningSteps:steps,
      limitations:Array.from(new Set([...(plan.limitations||[]),...review.concerns])).slice(0,8),
      missingDetails:Array.from(new Set([...(plan.missingDetails||[]),...review.blockingQuestions])).slice(0,10),
      expertReview:review,
    };
  }

  private async reviewExpertDecision(input:{
    inspection:OliveInspectionResult;
    diagnosis?:PlantDiagnosis;
    plan:PruningPlan;
    farmContext:string;
    mode:'field'|'pruning';
  }):Promise<OliveExpertReview>{
    const prompt=`Du er KRITIKER i et ekspertpanel for profesjonell olivendrift i Alicante. Du ser IKKE originalbildene. Du skal derfor aldri finne på nye visuelle fakta.
${buildOliveReferenceContext('pruning')}
${await buildReviewedOliveContext('pruning')}
Vurder særlig feilaktige sikre diagnoser, irreversible kutt, manglende lokal godkjenning og eksakte doser uten grunnlag. Du skal kontrollere om ekspertens konklusjoner faktisk følger av den strukturerte visuelle inspeksjonen og kjent gårdskontekst.

MODUS: ${input.mode}
VISUELL INSPEKSJON:
${JSON.stringify(input.inspection,null,2)}

EKSPERTENS DIAGNOSE:
${JSON.stringify(input.diagnosis||null,null,2)}

BESKJÆRINGSPLAN:
${JSON.stringify(input.plan,null,2)}

GÅRDSKONTEKST:
${input.farmContext||'Ingen ekstra historikk.'}

Kontroller spesielt:
- Har eksperten gjort sorten sikrere enn bildetrekkene tillater?
- Forveksles synlig symptom med sikker årsak?
- Er et GREEN-tiltak virkelig lavrisiko ut fra observasjonene?
- Er store strukturelle inngrep korrekt RED/YELLOW?
- Bevares produktivt bladverk, lysbalanse og gradvis fornyelse?
- Finnes det et konkret nytt bilde/måling som kan løse usikkerheten?
- Vær ikke passiv: godkjenn tydelige lavrisikotiltak når de er godt begrunnet.

stepReviews bruker 0-basert indeks fra pruningSteps. KEEP betyr at tiltaket kan stå. DOWNGRADE betyr øk forsiktighet/risko. REMOVE betyr at anbefalingen ikke har nok grunnlag og skal omgjøres til MONITOR.

Returner KUN JSON:
{
  "verdict":"APPROVE|ADJUST|NEED_MORE_EVIDENCE",
  "confidence":0,
  "summary":"kort andre-vurdering",
  "agreements":["..."],
  "concerns":["..."],
  "blockingQuestions":["..."],
  "varietyReview":{"status":"AGREE|UNCERTAIN|DISAGREE","reason":"..."},
  "diagnosisReview":{"status":"AGREE|UNCERTAIN|DISAGREE","reason":"..."},
  "stepReviews":[
    {"index":0,"verdict":"KEEP|DOWNGRADE|REMOVE","riskLevel":"GREEN|YELLOW|RED","reason":"..."}
  ]
}`;
    return this.callExpertCritic(prompt);
  }

  private async fetchFarmVarietyReferenceImages(parcelId?:string){
    if(!isSupabaseConfigured)return[] as Array<{url:string;label:string;varietyName:string;qualityScore:number}>;
    const {data,error}=await supabase.from('olive_variety_references')
      .select('variety_name,parcel_id,tree_label,image_urls,inspection_json,confirmed_at')
      .eq('status','confirmed')
      .order('confirmed_at',{ascending:false})
      .limit(80);
    if(error){
      console.warn('[geminiService] variety reference images unavailable',error);
      return[];
    }
    const eligible=(data||[]).map((row:any)=>({
      row,
      quality:scoreReferenceEvidence(
        row.inspection_json||{},
        Array.isArray(row.image_urls)?row.image_urls.length:0,
      ),
    })).filter(item=>item.quality.eligibleForVisualMatching);

    eligible.sort((a:any,b:any)=>{
      const ap=parcelId&&a.row.parcel_id===parcelId?1:0;
      const bp=parcelId&&b.row.parcel_id===parcelId?1:0;
      return bp-ap||b.quality.score-a.quality.score||String(b.row.confirmed_at||'').localeCompare(String(a.row.confirmed_at||''));
    });

    const out:Array<{url:string;label:string;varietyName:string;qualityScore:number}>=[];
    const perVariety=new Map<string,number>();
    for(const item of eligible as any[]){
      const row=item.row;
      const variety=canonicalVarietyName(String(row.variety_name||'').trim());
      if(!variety)continue;
      const key=variety.toLowerCase();
      if((perVariety.get(key)||0)>=2)continue;
      const urls=Array.isArray(row.image_urls)?row.image_urls.filter(Boolean):[];
      if(!urls.length)continue;
      out.push({
        url:String(urls[0]),
        varietyName:variety,
        qualityScore:item.quality.score,
        label:'MENNESKELIG MERKET SORT · '+variety+' · referansesettets kvalitet '+item.quality.score+'/100 (ett bilde her)'+(row.tree_label?' · '+row.tree_label:'')+(parcelId&&row.parcel_id===parcelId?' · samme parsell':''),
      });
      perVariety.set(key,(perVariety.get(key)||0)+1);
      if(out.length>=6)break;
    }
    return out;
  }

  private async compareWithFarmVarietyReferences(
    imagesBase64:string[],
    inspection:OliveInspectionResult,
    parcelId?:string,
  ){
    if(!isSupabaseConfigured)return null;
    if(inspection.varietyAssessment.status==='LIKELY'&&inspection.varietyAssessment.confidence>=85)return null;
    const references=await this.fetchFarmVarietyReferenceImages(parcelId);
    if(!references.length)return null;

    const prompt=`Du sammenligner et NYTT OLIVENTRE med BEKREFTET MERKEDE referansebilder fra samme gård.
De første bildene er merket NYTT TRE. De øvrige er bekreftede gårdsreferanser med sort i etiketten.

Opprinnelig visuell vurdering av nytt tre:
${JSON.stringify(inspection.varietyAssessment,null,2)}

Regler:
- Sammenlign konkrete morfologiske trekk: fruktform/størrelse, bladproporsjon, spiss/base, krone/vekstform når relevant, og endokarp hvis synlig.
- Referansesettene har bestått en kvalitetsport på sett-nivå, men kun ett bilde fra hvert sett sendes her. Det enkelte bildet kan mangle diagnostiske organer. Menneskelig sortsmerking er ikke genetisk bekreftelse.
- Ikke velg en referansesort bare fordi den finnes i biblioteket.
- Hvis nytt bilde eller selve referansebildet mangler diagnostiske organer, behold lav sikkerhet. Ikke bruk settets kvalitetsscore som sannsynlighet for korrekt sort.
- Ved tydelig konflikt mellom opprinnelig vurdering og referansebilder, forklar konflikten.
- Kandidater kan også være "Ukjent/annen sort".

Returner KUN JSON:
{
  "bestCandidate":"...",
  "confidence":0,
  "candidates":[
    {"name":"...","confidence":0,"supportingTraits":["..."],"contradictingTraits":["..."]}
  ],
  "reasoning":"direkte visuell sammenligning mot referansebildene",
  "nextPhotos":["konkret bilde som best vil skille kandidatene"]
}`;

    const payloadImages=[
      ...imagesBase64.slice(0,3).map((data,index)=>({data,mimeType:'image/jpeg',label:'NYTT TRE · bilde '+(index+1)})),
      ...references.map(ref=>({url:ref.url,mimeType:'image/jpeg',label:ref.label})),
    ];
    const {data,error}=await supabase.functions.invoke('olivia-vision',{
      body:{prompt,images:payloadImages},
    });
    if(error)throw new Error(error.message||'Referansesammenligning feilet.');
    if(data?.error)throw new Error(Array.isArray(data.details)?data.details.join(' | '):String(data.error));
    const text=String(data?.text||'').trim();
    if(!text)throw new Error('Referansesammenligning ga tomt svar.');
    const raw=this.extractJson<any>(text,{});
    const candidates=Array.isArray(raw.candidates)?raw.candidates.slice(0,4).map((item:any)=>({
      name:String(item?.name||'Ukjent/annen sort').slice(0,80),
      confidence:normalizeConfidence(item?.confidence,0),
      supportingTraits:Array.isArray(item?.supportingTraits)?item.supportingTraits.map(String).slice(0,6):[],
      contradictingTraits:Array.isArray(item?.contradictingTraits)?item.contradictingTraits.map(String).slice(0,6):[],
    })):[];
    return{
      bestCandidate:String(raw.bestCandidate||candidates[0]?.name||'Ukjent/annen sort').slice(0,80),
      confidence:normalizeConfidence(raw.confidence,candidates[0]?.confidence||0),
      candidates,
      reasoning:String(raw.reasoning||'').slice(0,900),
      nextPhotos:Array.isArray(raw.nextPhotos)?raw.nextPhotos.map(String).slice(0,5):[],
      referenceCount:references.length,
    };
  }

  private mergeReferenceComparison(inspection:OliveInspectionResult,comparison:any):OliveInspectionResult{
    if(!comparison)return inspection;
    const initial=inspection.varietyAssessment;
    const initialKey=initial.bestCandidate.toLowerCase().replace(/[^a-z0-9æøå]+/g,' ').trim();
    const comparisonKey=String(comparison.bestCandidate||'').toLowerCase().replace(/[^a-z0-9æøå]+/g,' ').trim();
    const agrees=Boolean(initialKey&&comparisonKey&&initialKey===comparisonKey);
    let assessment={...initial};
    if(agrees){
      assessment={
        ...assessment,
        confidence:Math.min(95,Math.max(initial.confidence,Math.min(comparison.confidence,initial.confidence+12))),
        status:Math.max(initial.confidence,comparison.confidence)>=72?'LIKELY':'POSSIBLE',
        candidates:comparison.candidates.length?comparison.candidates:initial.candidates,
        reasoning:[initial.reasoning,'Direkte gårdsreferanse: '+comparison.reasoning].filter(Boolean).join(' '),
      };
    }else if(comparison.confidence>=75&&initial.confidence<=55){
      assessment={
        status:'POSSIBLE',
        bestCandidate:comparison.bestCandidate,
        confidence:Math.min(70,comparison.confidence),
        candidates:comparison.candidates.length?comparison.candidates:initial.candidates,
        reasoning:'Referansebildene peker mot '+comparison.bestCandidate+', mens første inspeksjon pekte mot '+initial.bestCandidate+'. '+comparison.reasoning+' Konflikten må bekreftes med bedre morfologiske bilder.',
      };
    }else{
      assessment={
        ...assessment,
        status:'POSSIBLE',
        confidence:Math.min(initial.confidence,65),
        candidates:comparison.candidates.length?comparison.candidates:initial.candidates,
        reasoning:[initial.reasoning,'Referansebildene er ikke enige med første vurdering: '+comparison.reasoning].filter(Boolean).join(' '),
      };
    }
    return{
      ...inspection,
      varietyAssessment:assessment,
      referenceComparison:{
        used:true,
        referenceCount:comparison.referenceCount,
        bestCandidate:comparison.bestCandidate,
        confidence:comparison.confidence,
        agreesWithInitial:agrees,
        reasoning:comparison.reasoning,
      },
      nextPhotos:Array.from(new Set([...(inspection.nextPhotos||[]),...(comparison.nextPhotos||[])])).slice(0,8),
    };
  }

  private async inspectOliveImages(imagesBase64:string[],lang:string,farmContext='',parcelId?:string):Promise<OliveInspectionResult>{
    const languageInstruction=lang==='no'?'Svar på norsk.':lang==='es'?'Responde en español.':'Answer in English.';
    const prompt=`Du er VISUELL OLIVENINSPEKTØR. Du skal observere og klassifisere, IKKE gi behandlings- eller beskjæringsråd.
${languageInstruction}
Sted: Biar, Alicante. Dato: ${new Date().toISOString().slice(0,10)}.
${LOCAL_OLIVE_CONTEXT}
${buildOliveReferenceContext('inspection')}
${await buildReviewedOliveContext('inspection')}

${farmContext?'KJENT GÅRDSKONTEKST (bruk bare som prior, aldri som erstatning for synlige trekk):\\n'+farmContext:''}

Arbeid i to adskilte deler:
A) Beskriv KUN hva som faktisk er synlig i bildene.
B) Gjør deretter en separat SORTSVURDERING basert på morfologiske trekk.

Sortsregler:
- Rangér dokumenterte gårdssorter uten å slå sammen lokal Gordal og Gordal Sevillana; Genovesa/Genoesa, Changlot Real, Picual og Arbequina.
- Tillat "annen/ukjent sort" når trekkene ikke passer.
- Kroneform alene er svakt bevis. Uten tydelig frukt/blad/endokarp skal confidence normalt være <=35.
- Fruktform/-størrelse og endokarp/stein veier mer enn kroneform. Blad alene kan støtte, men bør sjelden gi LIKELY.
- Kandidater skal ha både supportingTraits og contradictingTraits. Ikke skjul trekk som taler mot favoritten.
- Hvis bevis mangler, bruk status INSUFFICIENT og fortell nøyaktig hvilket neste bilde som vil skille kandidatene.

Returner KUN JSON:
{
  "imageQuality":"GOOD|LIMITED|INSUFFICIENT",
  "visibleOrgans":{"wholeTree":true,"trunk":true,"leaves":true,"fruit":false,"endocarp":false},
  "observations":["synlig observasjon med bildegrunnlag"],
  "canopy":{"density":"...","lightPenetration":"...","waterShoots":"...","deadWood":"...","crossingBranches":"..."},
  "leafSymptoms":["..."],
  "fruitTraits":["..."],
  "endocarpTraits":["..."],
  "varietyAssessment":{
    "status":"LIKELY|POSSIBLE|INSUFFICIENT",
    "bestCandidate":"Ukjent sort",
    "confidence":0,
    "candidates":[
      {"name":"Ukjent sort","confidence":0,"supportingTraits":["..."],"contradictingTraits":["..."]}
    ],
    "reasoning":"kort faglig sammenligning av toppkandidatene"
  },
  "nextPhotos":["konkret bilde som mangler"]
}`;
    const raw=await this.callVisionJson<OliveInspectionResult>(imagesBase64,prompt,{} as OliveInspectionResult);
    let inspection=normalizeInspection(raw);
    try{
      const comparison=await this.compareWithFarmVarietyReferences(imagesBase64,inspection,parcelId);
      if(comparison)inspection=this.mergeReferenceComparison(inspection,comparison);
    }catch(error){
      console.warn('[geminiService] direct farm variety reference comparison unavailable',error);
    }
    return inspection;
  }

  async analyzeComprehensive(imagesBase64: string[], lang: string, farmContext = '', parcelId?:string): Promise<ComprehensiveAnalysisResult> {
    const languageInstruction = lang === 'no' ? 'Svar på norsk.' : lang === 'es' ? 'Responde en español.' : 'Answer in English.';
    const inspection=await this.inspectOliveImages(imagesBase64,lang,farmContext,parcelId);
    const prompt=`Du er SENIOR OLIVENAGRONOM. En separat visuell inspektør har allerede beskrevet bildene. Nå skal du tolke funnene og gi beslutningsstøtte.
${languageInstruction}
Sted: Biar, Alicante. Dato: ${new Date().toISOString().slice(0,10)}.
${LOCAL_OLIVE_CONTEXT}
${buildOliveReferenceContext('field',JSON.stringify({observations:inspection.observations,leafSymptoms:inspection.leafSymptoms,fruitTraits:inspection.fruitTraits,canopy:inspection.canopy})+' '+farmContext.slice(0,2000))}
${await buildReviewedOliveContext('field')}


VERIFISERT GÅRDSKONTEKST:
${farmContext||'Ingen ekstra historikk.'}

STRUKTURERT VISUELL INSPEKSJON:
${JSON.stringify(inspection,null,2)}

Viktige regler:
- Ikke overstyr inspeksjonens sortsikkerhet uten nytt konkret visuelt bevis.
- Bruk inspeksjonens bestCandidate og confidence som utgangspunkt. Ved INSUFFICIENT skal diagnosis.variety være "Ukjent sort" eller "Ukjent sort (mulig X)".
- Skill observasjon fra årsak. Gulning kan ha flere årsaker; list synlig evidens og anbefal måling/prøve når årsak ikke kan bekreftes visuelt.
- Vær handlingsorientert på lavrisiko feltkontroller: se etter bladunderside, jordfukt, skadeomfang, frukt, dødt virke, insekter, dryppunkt osv.
- Ikke gi eksakt gjødsel- eller vanningsdose uten relevante målinger.
- Beskjæringsdelen skal bruke risikonivå GREEN/YELLOW/RED. GREEN = lav risiko og kan normalt gjøres når synlig. YELLOW = sannsynlig nyttig, men bekreft innfesting/helhet. RED = stor strukturell endring; ikke utfør uten ekstra vurdering.
- IFAPA-prinsipp: produksjonsbeskjæring skal bevare produktivt bladverk og lys; fornyelse av utmattede hovedgreiner skal normalt skje progressivt, én del av strukturen av gangen.
- Ikke returner null tiltak bare fordi sort/alder er usikker. Synlig dødt virke, rotskudd, tydelige vannskudd og åpenbare kryssgreiner kan fortsatt få GREEN/YELLOW tiltak når bildet støtter det.

Returner KUN JSON:
{
  "diagnosis":{"subject":"...","variety":"...","condition":"SUNN|OBSERVASJON|SYK","diagnosis":"...","actions":["..."],"confidence":0,"evidence":["..."]},
  "pruning":{
    "treeType":"...",
    "ageEstimate":"bred aldersklasse",
    "treeStage":"YOUNG|ESTABLISHING|MATURE|OLD_RENEWAL|UNKNOWN",
    "trainingSystem":"VASE|HEDGE|FREE|UNKNOWN",
    "pruningGoal":"...",
    "decisionSummary":"...",
    "pruningSteps":[
      {"area":"...","action":"...","priority":"HØY|MIDDELS|LAV","riskLevel":"GREEN|YELLOW|RED","actionType":"REMOVE|SHORTEN|KEEP|MONITOR","x":50,"y":30,"confidence":0,"evidence":"...","whyNow":"...","consequenceIfSkipped":"..."}
    ],
    "recommendedDate":"YYYY-MM-DD","timingAdvice":"...","toolsNeeded":["..."],"confidence":0,"ageConfidence":0,
    "observationQuality":"GOOD|LIMITED|INSUFFICIENT","limitations":["..."],"missingDetails":["..."],"safetyNotes":["..."]
  },
  "expertReport":{"urgencyScore":0,"economicImpact":"...","yieldEstimate":"...","fertilizerRecommendation":"...","irrigationNote":"...","rejuvenationNeeded":false,"nextKeyAction":"..."},
  "varietyConfidence":0,
  "needsMoreImages":true,
  "missingDetails":["..."]
}`;
    const raw=await this.callVisionJson<ComprehensiveAnalysisResult>(imagesBase64,prompt,{} as ComprehensiveAnalysisResult);
    raw.inspection=inspection;
    if(raw.diagnosis){
      raw.diagnosis.variety=inspection.varietyAssessment.status==='INSUFFICIENT'
        ? `Ukjent sort${inspection.varietyAssessment.bestCandidate&&inspection.varietyAssessment.bestCandidate!=='Ukjent sort'?' (mulig '+inspection.varietyAssessment.bestCandidate+')':''}`
        : inspection.varietyAssessment.bestCandidate;
      raw.varietyConfidence=inspection.varietyAssessment.confidence;
    }
    raw.missingDetails=Array.from(new Set([...(raw.missingDetails||[]),...inspection.nextPhotos]));
    let result=sanitizeComprehensiveAnalysis(raw);
    if(this.needsComprehensiveCritic(result)){
      try{
        const review=await this.reviewExpertDecision({
          inspection,
          diagnosis:result.diagnosis,
          plan:result.pruning,
          farmContext,
          mode:'field',
        });
        result={
          ...result,
          pruning:this.applyCriticToPlan(result.pruning,review),
          expertReview:review,
          needsMoreImages:result.needsMoreImages||review.verdict==='NEED_MORE_EVIDENCE'||review.varietyReview?.status==='DISAGREE'||review.varietyReview?.status==='UNCERTAIN',
          missingDetails:Array.from(new Set([
            ...result.missingDetails,
            ...review.blockingQuestions,
            ...(review.varietyReview&&review.varietyReview.status!=='AGREE'?[review.varietyReview.reason]:[]),
            ...(review.diagnosisReview&&review.diagnosisReview.status==='DISAGREE'?[review.diagnosisReview.reason]:[]),
          ])).filter(Boolean).slice(0,12),
        };
      }catch(error){
        console.warn('[geminiService] Expert critic unavailable; keeping primary field assessment',error);
      }
    }
    return {...result,pruning:guardPruningPlan(result.pruning,inspection)};
  }

  async analyzeDrone(imagesBase64: string[], lang: string): Promise<DroneAnalysisResult> {
    const dronePrompt = `Du er en presisjonsjordbruksekspert for olivenlund i Biar/Alicante.
${buildOliveReferenceContext('field')}
${await buildReviewedOliveContext('field')}
Flyfoto er ikke en laboratorietest. Ikke identifiser sykdom sikkert, eller beregn vanningsdose fra farge alene.

Gi:
- Kronedekning/canopy density (%) basert på synlige kroner
- RGB-basert vigor-indeks (0.0–1.0), ikke kall dette ekte NDVI hvis bildet ikke er multispektralt
- Vannstressvurdering (Low/Moderate/High) bare hvis blad-/kronefarge og jordforhold støtter det
- Termiske anomalier skal være [] med mindre bildet faktisk er termisk; bruk aerialSummary for visuelle stress-soner
- Teller-estimat av trær synlige i bildet
- Identifiser mulige problemsoner, men skriv "krever feltkontroll" når årsak ikke kan bestemmes fra RGB-bilde
- Kort, agronomisk sammendrag med anbefalinger

Svar i JSON med feltene: canopyDensity (string), ndviSimulated (number 0–1), waterStressLevel ("Low"/"Moderate"/"High"), thermalAnomalies (string[]), treeCountEstimation (number), aerialSummary (string).`;

    return this.runWithFallback<DroneAnalysisResult>(
      async () => {
        const ai = this.getAI();
        const imageParts = imagesBase64.map(data => ({ inlineData: { mimeType: 'image/jpeg', data } }));
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: [{ role: 'user', parts: [...imageParts, { text: dronePrompt }] }],
          config: { responseMimeType: "application/json" }
        });
        return JSON.parse(response.text || "{}");
      },
      dronePrompt,
      (text) => this.extractJson<DroneAnalysisResult>(text, {} as DroneAnalysisResult),
      { json: true, images: imagesBase64 },
    );
  }

  async analyzePruning(image: string | string[], lang: string, farmContext = '', parcelId?:string): Promise<PruningPlan> {
    const images=Array.isArray(image)?image:[image];
    const languageInstruction=lang==='no'?'Svar på norsk.':lang==='es'?'Responde en español.':'Answer in English.';
    const inspection=await this.inspectOliveImages(images,lang,farmContext,parcelId);
    const prompt=`Du er BESKJÆRINGSMESTER FOR OLIVEN i Alicante. Du får en separat visuell inspeksjon og skal nå ta konkrete beslutninger.
${languageInstruction}
Dato: ${new Date().toISOString().slice(0,10)}.
${LOCAL_OLIVE_CONTEXT}
${buildOliveReferenceContext('pruning',JSON.stringify({observations:inspection.observations,canopy:inspection.canopy})+' '+farmContext.slice(0,2000))}
${await buildReviewedOliveContext('pruning')}


GÅRDSHISTORIKK:
${farmContext||'Ingen ekstra historikk.'}

VISUELL INSPEKSJON:
${JSON.stringify(inspection,null,2)}

Beslutningsmodell:
1. Klassifiser livsfase: YOUNG / ESTABLISHING / MATURE / OLD_RENEWAL / UNKNOWN.
2. Klassifiser form: VASE / HEDGE / FREE / UNKNOWN.
3. Definer ett hovedmål før du velger snitt: formasjon, produksjon/lys, vedlikehold eller gradvis fornyelse.
4. Vurder hver synlige grein separat: KEEP, REMOVE, SHORTEN eller MONITOR.
5. Gi hvert tiltak risiko:
   GREEN = lavrisiko: dødt virke, rotskudd/stammeskudd, tydelig vannskudd, liten åpenbar kryss-/gnissgrein.
   YELLOW = nyttig, men krever kontroll av greininnfesting, nabogrein eller treets helhet.
   RED = store hovedgreiner/foryngelse/permanent strukturendring. Beskriv hva som må bekreftes før kutt.
6. Hvis et lavrisikotiltak er tydelig synlig, kan det foreslås med forbehold. Ved tørkestress eller gamle trær må også et vannskudd vurderes som mulig erstatningsvekst; det er ikke automatisk et trygt kutt.
7. Ikke anbefal å tømme sentrum. Bevar produktivt bladverk, fruktved og balansert lys.
8. IFAPA-prinsipp: utmattede hovedgreiner fornyes progressivt; ikke start neste store fornyelse før erstatningsvekst fra forrige er etablert.
9. Store snitt krever tydelig synlig innfesting, heltreperspektiv og begrunnelse. RED er ikke "gjør nå".
10. x/y må peke på synlig område i FØRSTE bilde. Hvis første bilde ikke viser innfestingen, bruk MONITOR/YELLOW/RED og be om riktig vinkel.

Returner KUN JSON:
{
  "treeType":"...",
  "ageEstimate":"...",
  "treeStage":"YOUNG|ESTABLISHING|MATURE|OLD_RENEWAL|UNKNOWN",
  "trainingSystem":"VASE|HEDGE|FREE|UNKNOWN",
  "pruningGoal":"...",
  "decisionSummary":"kort forklaring på hva som bør gjøres og hva som bør bevares",
  "pruningSteps":[
    {"area":"...","action":"...","priority":"HØY|MIDDELS|LAV","riskLevel":"GREEN|YELLOW|RED","actionType":"REMOVE|SHORTEN|KEEP|MONITOR","x":50,"y":30,"confidence":0,"evidence":"synlig grunnlag","whyNow":"hvorfor dette er riktig nå","consequenceIfSkipped":"hva som skjer hvis det utsettes"}
  ],
  "recommendedDate":"YYYY-MM-DD",
  "timingAdvice":"...",
  "toolsNeeded":["..."],
  "confidence":0,
  "ageConfidence":0,
  "observationQuality":"GOOD|LIMITED|INSUFFICIENT",
  "limitations":["..."],
  "missingDetails":["..."],
  "safetyNotes":["..."]
}`;
    const raw=await this.callVisionJson<PruningPlan>(images,prompt,{} as PruningPlan);
    raw.missingDetails=Array.from(new Set([...(raw.missingDetails||[]),...inspection.nextPhotos]));
    let plan=sanitizePruningPlan(raw,inspection.varietyAssessment.confidence);
    if(this.needsPruningCritic(plan)){
      try{
        const review=await this.reviewExpertDecision({
          inspection,
          plan,
          farmContext,
          mode:'pruning',
        });
        plan=this.applyCriticToPlan(plan,review);
      }catch(error){
        console.warn('[geminiService] Expert critic unavailable; keeping primary pruning assessment',error);
      }
    }
    return guardPruningPlan(plan,inspection);
  }

  async analyzeReceipt(base64Image: string): Promise<any> {
    const receiptPrompt = `Analyser denne kvitteringen/fakturaen fra et gårdsbruk.

Ekstraher:
- Totalbeløp (number, uten valutasymbol)
- Dato (YYYY-MM-DD format)
- Kategori: velg én av [Gjødsel, Arbeidskraft, Vedlikehold, Vann, Sprøytemiddel, Drivstoff, Utstyr, Salg, Annet]
- Kort notat (maks 60 tegn) som beskriver hva kjøpet gjelder

Svar i JSON: { "amount": number, "date": "YYYY-MM-DD", "category": "...", "note": "..." }`;

    return this.runWithFallback<any>(
      async () => {
        const ai = this.getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: { parts: [{ inlineData: { mimeType: 'image/jpeg', data: base64Image } }, { text: receiptPrompt }] },
          config: { responseMimeType: "application/json" }
        });
        return JSON.parse(response.text || "{}");
      },
      receiptPrompt,
      (text) => this.extractJson(text, {}),
      { json: true, images: [base64Image] },
    );
  }

  async getFarmInsights(weather: any, soil: any, lang: string, location: string): Promise<FarmInsight[]> {
    // Note: this function used to gate on having a key, but we now always have
    // proxies available (Gemini, Claude, OpenAI) so we proceed unconditionally.
    const weatherSummary = weather ? `Temp: ${weather.temperature_2m}°C, Fuktighet: ${weather.relative_humidity_2m}%, Vind: ${weather.wind_speed_10m} km/t` : 'ukjent vær';
    const fullPrompt = `Du er en erfaren oliven-agro-konsulent for ${location} (Sør-Spania, Alicante-provinsen).
${LOCAL_OLIVE_CONTEXT}
${buildOliveReferenceContext('season')}
${await buildReviewedOliveContext('season')}
Ikke anta aktuelle skadedyrvarsler eller godkjente preparater. Bruk målinger og sesong som grunnlag for feltkontroll, ikke automatisk sprøyting.

Nåværende værbetingelser: ${weatherSummary}
Tidspunkt: ${new Date().toLocaleDateString('no-NO', { month: 'long', year: 'numeric' })}

Gi 3 konkrete, handlingsorienterte gårdstips for olivendyrkere i denne perioden. Fokuser på:
- Sesongaktuell aktivitet (beskjæring, gjødsling, sprøyting, høsting)
- Spesifikke olivensykdommer og skadedyr å passe på nå
- Lønnsomhetstips (marked, prosessering, kvalitetsforbedring)

Format: JSON array med [ { "id": "1", "tittel": "...", "beskrivelse": "..." }, ... ]
Bruk ${lang === 'no' ? 'norsk' : 'engelsk'} språk.`;

    try {
      return await this.runWithFallback<FarmInsight[]>(
        async () => {
          const ai = this.getAI();
          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
            config: { responseMimeType: "application/json" }
          });
          return JSON.parse(response.text || "[]");
        },
        fullPrompt,
        (text) => this.extractJson<FarmInsight[]>(text, []),
        { json: true },
      );
    } catch {
      // Insights are best-effort — never break the dashboard if all providers fail.
      return [];
    }
  }

  async getIrrigationRecommendation(sensors: Sensor[], forecast: any[], lang: string): Promise<IrrigationAdvice> {
    const moistureSensors = sensors.filter(s => s.type === 'Moisture');
    const tempSensors = sensors.filter(s => s.type === 'Temperature');
    const forecastSummary = forecast.slice(0, 5).map((d: any) => `${d.date}: ${d.rainSum}mm nedbør, ET0: ${d.evap}mm`).join('; ');

    const fullPrompt = `Du er en olivenirrigeringsspesialist.
${LOCAL_OLIVE_CONTEXT}
${buildOliveReferenceContext('water')}
${await buildReviewedOliveContext('water')}

SENSORER:
- Jordfuktighet: ${moistureSensors.map(s => `${s.name}: ${s.value}${s.unit}`).join(', ') || 'Ingen data'}
- Temperatur: ${tempSensors.map(s => `${s.name}: ${s.value}${s.unit}`).join(', ') || 'Ingen data'}

VÆRUTSIKT (neste 5 dager): ${forecastSummary || 'Ingen data'}

Ingen universell jordfuktighetsgrense gjelder. Input mangler kalibrert rotsonedata, aldersgruppe og jordtype. Gi derfor kun feltkontroll, ikke vanningsordre. Mengde skal være 'Ikke beregnbart fra disse dataene'.

Gi:
- Konkret anbefaling om kontroll av jord, tre og vannreserve
- Kritiske faktorer som påvirker beslutningen
- Mengde: ikke beregnbart uten nødvendige målinger og lokal vannplan
- Tidspunkt for feltkontroll, ikke tidspunkt for ubegrunnet vanning
- Konfidensnivå 0-100
- Kortfattet begrunnelse

Svar i JSON: { "recommendation": "...", "criticalFactors": [...], "amount": "...", "timing": "...", "confidence": number, "reasoning": "..." }`;

    const advice=await this.runWithFallback<IrrigationAdvice>(
      async () => {
        const ai = this.getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: fullPrompt,
          config: { responseMimeType: "application/json" }
        });
        return JSON.parse(response.text || "{}");
      },
      fullPrompt,
      (text) => this.extractJson<IrrigationAdvice>(text, {} as IrrigationAdvice),
      { json: true },
    );
    return {...advice,recommendation:'Kontroller rotsonen, treets livsfase og tilgjengelig vann før beslutning.',amount:'Ikke beregnbart fra disse dataene',timing:'Feltkontroll før vanningsbeslutning'};
  }

  async getOliveExpertAdvice(topic: string, context: string, lang: string): Promise<{ title: string; content: string; actionItems: string[]; urgency: 'low' | 'medium' | 'high' }> {
    const fullPrompt = `Du er Olivias faglige beslutningsstøtte for oliven, med kildebelagt referansekunnskap om middelhavsdyrking.
${LOCAL_OLIVE_CONTEXT}
${buildOliveReferenceContext('expert',topic+' '+context)}
${await buildReviewedOliveContext('expert',topic+' '+context)}
Ikke påstå doktorgrad eller faktisk inspeksjon. Oppgi hvilke kilder som støtter svaret og hvilke feltdata som mangler.

Emne: ${topic}
Kontekst: ${context}
Språk: ${lang === 'no' ? 'norsk' : 'engelsk'}

Gi en utfyllende, faglig korrekt svar som inkluderer:
- Vitenskapelig begrunnelse
- Praktiske handlingstips
- Varsler om potensielle risikoer
- Referanser til anerkjent olivenpraksis

Svar i JSON: { "title": "...", "content": "...", "actionItems": ["...", "..."], "urgency": "low/medium/high" }`;

    return this.runWithFallback<{ title: string; content: string; actionItems: string[]; urgency: 'low' | 'medium' | 'high' }>(
      async () => {
        const ai = this.getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: fullPrompt,
          config: { responseMimeType: "application/json" }
        });
        return JSON.parse(response.text || "{}");
      },
      fullPrompt,
      (text) => this.extractJson(text, { title: '', content: '', actionItems: [], urgency: 'low' as const }),
      { json: true },
    );
  }

  async getProfitabilityAnalysis(batches: any[], transactions: any[], parcels: any[], lang: string): Promise<{
    totalRevenue: number;
    totalCosts: number;
    netProfit: number;
    profitMargin: number;
    revenuePerKg: number;
    costPerKg: number;
    breakEvenKg: number;
    insights: string[];
    parcelROI: Array<{ parcelId: string; roi: number; revenue: number; costs: number }>;
  }> {
    const fullPrompt = `Du er en landbruksøkonom spesialisert i oliven-produksjon.
${buildOliveReferenceContext('economy')}
${await buildReviewedOliveContext('economy')}
Ikke presenter ufullstendige transaksjonsutvalg som årsresultat; ukjent resultat må merkes i insights. Ikke anta lokale oppgjørspriser.

PRODUKSJONSDATA:
${JSON.stringify({ batches: batches.slice(0, 10), transactions: transactions.slice(0, 20), parcels })}

Beregn og analyser:
1. Total omsetning vs kostnader
2. Netto fortjeneste og margin (%)
3. Inntekt per kg og kostnad per kg
4. Break-even volum (kg)
5. ROI per parsell
6. 3 konkrete forbedringstips for lønnsomhet

Svar i JSON med nøyaktige tall basert på dataene over. Felter: totalRevenue, totalCosts, netProfit, profitMargin, revenuePerKg, costPerKg, breakEvenKg, insights (string[]), parcelROI (array av {parcelId, roi, revenue, costs}).`;

    return this.runWithFallback(
      async () => {
        const ai = this.getAI();
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: fullPrompt,
          config: { responseMimeType: "application/json" }
        });
        return JSON.parse(response.text || "{}");
      },
      fullPrompt,
      (text) => this.extractJson(text, {} as any),
      { json: true },
    );
  }
}

export const geminiService = new GeminiService();
