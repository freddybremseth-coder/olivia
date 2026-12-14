import HistoryPhotoGallery from './HistoryPhotoGallery';
import InternalFarmImage from './InternalFarmImage';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  FileText,
  History,
  Image as ImageIcon,
  Leaf,
  Loader2,
  MapPin,
  Plus,
  RefreshCcw,
  Save,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { geminiService, ComprehensiveAnalysisResult, PruningPlan } from '../services/geminiService';
import { Parcel, PruningHistoryItem } from '../types';
import { Language } from '../services/i18nService';
import { filesToResizedDataUrls } from '../lib/imageUpload';
import { deletePruningItem, fetchParcels, fetchPruningHistory, fetchSettings, upsertPruningItem } from '../services/db';
import DonaAnnaBrandMark from './DonaAnnaBrandMark';
import { buildFarmContext, fetchFarmContextImages } from '../services/farmJournal';
import { buildLearningContext, buildCurrentOliveLearningContext, recordAgentAssessment } from '../services/farmIntelligence';
import FarmQuestionsPanel from './FarmQuestionsPanel';
import { OLIVE_LIBRARY_VERSION } from '../services/oliveKnowledgeLibrary';
import AgentFeedbackPanel from './AgentFeedbackPanel';
import OlivePhotoProtocol from './OlivePhotoProtocol';
import { saveConfirmedVarietyReference, scoreReferenceEvidence } from '../services/varietyReference';
import { assignGeoParcelManually, geoContextSummary, requestFarmGeo } from '../services/farmGeo';
import { loadActiveFarmGeo, saveActiveFarmGeo } from '../services/farmGeoSession';
import type { FarmGeoContext } from '../types/farmGeo';
import { registerFarmMediaEvidence, uploadDataUrlFarmMedia } from '../services/farmMediaEvidence';
import { buildSpatialMemoryContext } from '../services/farmSpatialMemory';

type ResultTab = 'summary' | 'health' | 'pruning' | 'history';

const MAX_ANALYSIS_IMAGES = 5;

function makeId(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `${prefix}-${crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}`;
}

function confidencePercent(value: unknown): number {
  const n = Number(value || 0);
  if (!Number.isFinite(n)) return 0;
  const normalized = n <= 1 ? n * 100 : n;
  return Math.max(0, Math.min(100, Math.round(normalized)));
}

function qualityLabel(value: unknown): string {
  const raw = String(value || '').toUpperCase();
  if (raw === 'GOOD') return 'Godt';
  if (raw === 'INSUFFICIENT') return 'Svakt';
  return 'Begrenset';
}

function normalizePriority(priority: any): 'HØY' | 'MIDDELS' | 'LAV' {
  const value = String(priority || '').toUpperCase();
  if (value.includes('H')) return 'HØY';
  if (value.includes('M')) return 'MIDDELS';
  return 'LAV';
}

function normalizePlan(plan?: Partial<PruningPlan>): PruningPlan {
  const steps = Array.isArray(plan?.pruningSteps) ? plan!.pruningSteps : [];
  return {
    treeType: plan?.treeType || 'Oliven · sort usikker',
    ageEstimate: plan?.ageEstimate || 'Ukjent alder',
    pruningSteps: steps
      .filter(step => step && step.action)
      .slice(0, 8)
      .map((step, index) => ({
        area: step.area || `Område ${index + 1}`,
        action: step.action || 'Vurder forsiktig tynning etter visuell kontroll.',
        priority: normalizePriority(step.priority),
        x: Math.max(5, Math.min(95, Number(step.x || 50))),
        y: Math.max(5, Math.min(95, Number(step.y || 50))),
        confidence: confidencePercent(step.confidence || 50),
        evidence: step.evidence,
        riskLevel: step.riskLevel,
        actionType: step.actionType,
        whyNow: step.whyNow,
        consequenceIfSkipped: step.consequenceIfSkipped,
      })),
    recommendedDate: plan?.recommendedDate || new Date().toISOString().slice(0, 10),
    timingAdvice: plan?.timingAdvice || 'AI kunne ikke fastslå optimal timing med høy sikkerhet. Bruk lokal sesong, treets vitalitet og vær før tiltak.',
    toolsNeeded: Array.isArray(plan?.toolsNeeded) && plan!.toolsNeeded.length ? plan!.toolsNeeded : ['Beskjæringssaks', 'Sag', 'Desinfeksjon av verktøy'],
    confidence: confidencePercent(plan?.confidence),
    ageConfidence: confidencePercent(plan?.ageConfidence),
    observationQuality: plan?.observationQuality || (confidencePercent(plan?.confidence) >= 70 ? 'GOOD' : confidencePercent(plan?.confidence) >= 40 ? 'LIMITED' : 'INSUFFICIENT'),
    limitations: Array.isArray(plan?.limitations) ? plan!.limitations : [],
    missingDetails: Array.isArray(plan?.missingDetails) ? plan!.missingDetails : [],
    safetyNotes: Array.isArray(plan?.safetyNotes) ? plan!.safetyNotes : [],
    treeStage: plan?.treeStage,
    trainingSystem: plan?.trainingSystem,
    pruningGoal: plan?.pruningGoal,
    decisionSummary: plan?.decisionSummary,
    expertReview: plan?.expertReview,
  };
}

function normalizeAnalysis(raw: ComprehensiveAnalysisResult | null): ComprehensiveAnalysisResult {
  const pruning = normalizePlan(raw?.pruning);
  const actions = Array.isArray(raw?.diagnosis?.actions) && raw!.diagnosis.actions.length
    ? raw!.diagnosis.actions
    : [
        'Ta minst ett heltrebilde, ett nærbilde av bladverk og ett bilde av stamme/hovedgreiner.',
        'Kontroller jordfukt, skuddvekst, døde greiner og tegn til skadedyr før tiltak.',
        'Ikke utfør harde kutt før treets struktur er tydelig dokumentert.',
      ];

  return {
    diagnosis: {
      subject: raw?.diagnosis?.subject || 'Olivenanalyse fra bilde',
      variety: raw?.diagnosis?.variety || 'Ukjent sort',
      condition: raw?.diagnosis?.condition || 'OBSERVASJON',
      diagnosis: raw?.diagnosis?.diagnosis || 'AI fikk ikke nok sikre detaljer til en presis diagnose. Analysen er derfor en praktisk feltvurdering og bør støttes med flere bilder og observasjoner.',
      actions,
      confidence: confidencePercent(raw?.diagnosis?.confidence),
      evidence: Array.isArray(raw?.diagnosis?.evidence) ? raw!.diagnosis.evidence : [],
    },
    pruning,
    expertReport: {
      urgencyScore: Math.max(0, Math.min(10, Number(raw?.expertReport?.urgencyScore ?? 4))),
      economicImpact: raw?.expertReport?.economicImpact || 'Ukjent. Trenger bedre bildegrunnlag og feltdata for å anslå produksjonstap.',
      yieldEstimate: raw?.expertReport?.yieldEstimate || 'Ikke sikkert estimert fra tilgjengelig bilde.',
      fertilizerRecommendation: raw?.expertReport?.fertilizerRecommendation || 'Ikke anbefal gjødsling kun fra bilde. Bruk jord-/bladprøve ved større tiltak.',
      irrigationNote: raw?.expertReport?.irrigationNote || 'Kontroller jordfukt og siste vanning før konklusjon.',
      rejuvenationNeeded: !!raw?.expertReport?.rejuvenationNeeded,
      nextKeyAction: raw?.expertReport?.nextKeyAction || actions[0],
    },
    varietyConfidence: confidencePercent(raw?.varietyConfidence),
    needsMoreImages: raw?.needsMoreImages ?? confidencePercent(raw?.varietyConfidence) < 60,
    missingDetails: Array.isArray(raw?.missingDetails) && raw!.missingDetails.length
      ? raw!.missingDetails
      : ['heltre', 'bladverk nærbilde', 'stamme/hovedgreiner', 'frukt/skudd hvis relevant'],
    inspection: raw?.inspection,
    expertReview: raw?.expertReview,
  };
}

const FieldConsultantView: React.FC = () => {
  const [images, setImages] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<ComprehensiveAnalysisResult | null>(null);
  const [history, setHistory] = useState<PruningHistoryItem[]>([]);
  const [historyLoading,setHistoryLoading]=useState(true);
  const [historyError,setHistoryError]=useState('');
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [selectedParcelId, setSelectedParcelId] = useState('');
  const [activeTab, setActiveTab] = useState<ResultTab>('summary');
  const [activeMarker, setActiveMarker] = useState<number | null>(null);
  const [language, setLanguage] = useState<Language>('no');
  const [showCamera, setShowCamera] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [useReferenceImages,setUseReferenceImages]=useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [farmContext, setFarmContext] = useState('');
  const [contextLoading, setContextLoading] = useState(false);
  const [contextImagesLoading,setContextImagesLoading]=useState(false);
  const [contextImagesError,setContextImagesError]=useState('');
  const [historicalImages, setHistoricalImages] = useState<Array<{url:string;title:string;observedAt:string}>>([]);
  const [lastAssessmentId,setLastAssessmentId]=useState<string|null>(null);
  const [referenceVariety,setReferenceVariety]=useState('');
  const [referenceTreeLabel,setReferenceTreeLabel]=useState('');
  const [referenceSaving,setReferenceSaving]=useState(false);
  const [referenceSaved,setReferenceSaved]=useState(false);
  const [geoContext,setGeoContext]=useState<FarmGeoContext|null>(null);
  const [isLocating,setIsLocating]=useState(false);
  const [parcelSelectionSource,setParcelSelectionSource]=useState<'none'|'manual'|'geo'>('none');
  const [geoInheritedFromFieldMode,setGeoInheritedFromFieldMode]=useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const selectedParcel = useMemo(() => parcels.find(p => p.id === selectedParcelId), [parcels, selectedParcelId]);
  const confidence = confidencePercent(analysis?.varietyConfidence);

  const startCamera = async () => {
    try {
      stopCamera();
      setShowCamera(true);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Kamera er ikke tilgjengelig i denne nettleseren. Du kan fortsatt laste opp bilder fra enheten.');
        return;
      }
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      streamRef.current = mediaStream;
      if (videoRef.current) videoRef.current.srcObject = mediaStream;
      setError(null);
    } catch {
      setError('Kunne ikke starte kamera. Du kan fortsatt laste opp bilder fra enheten.');
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const loadHistory=async()=>{
    setHistoryLoading(true);setHistoryError('');
    try{setHistory(await fetchPruningHistory(true));}
    catch{setHistoryError('Kunne ikke hente lagret analysehistorikk. Prøv igjen.');}
    finally{setHistoryLoading(false);}
  };
  const loadData = async () => {
    try {
      const [settings, parcelRows] = await Promise.all([
        fetchSettings(),
        fetchParcels(),
      ]);
      if (settings?.language) setLanguage(settings.language as Language);
      setParcels(parcelRows);
      const activeGeo=loadActiveFarmGeo();
      if(activeGeo?.geo){
        setGeoContext(activeGeo.geo);
        setGeoInheritedFromFieldMode(true);
        if(activeGeo.geo.parcelId&&parcelRows.some(parcel=>parcel.id===activeGeo.geo.parcelId)){
          setSelectedParcelId(prev=>prev||activeGeo.geo.parcelId||'');
          setParcelSelectionSource(prev=>prev==='manual'?prev:'geo');
        }
      }
    } catch (err) {
      console.error('[FieldConsultantView] loadData', err);
      setError('Kunne ikke hente parseller/historikk fra Supabase.');
    }
  };

  useEffect(() => {
    loadData();
    void loadHistory();
    startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled=false;
    setHistoricalImages([]);setContextImagesError('');setFarmContext('');
    if(!selectedParcelId){setContextLoading(false);setContextImagesLoading(false);return;}
    setContextLoading(true);setContextImagesLoading(true);
    Promise.all([buildFarmContext(selectedParcelId),buildLearningContext(selectedParcelId)])
      .then(([context,learningContext])=>{if(!cancelled)setFarmContext([context,learningContext].filter(Boolean).join('\n\n'));})
      .catch(()=>{if(!cancelled)setFarmContext('');})
      .finally(()=>{if(!cancelled)setContextLoading(false);});
    fetchFarmContextImages(selectedParcelId,6)
      .then(images=>{if(!cancelled)setHistoricalImages(images);})
      .catch(()=>{if(!cancelled)setContextImagesError('Kunne ikke hente bilder for valgt parsell. Se også den felles analysehistorikken.');})
      .finally(()=>{if(!cancelled)setContextImagesLoading(false);});
    return()=>{cancelled=true;};
  },[selectedParcelId]);

  const captureLiveGeo=async()=>{
    if(isLocating)return geoContext;
    setIsLocating(true);
    try{
      const geo=await requestFarmGeo(parcels,'device_live_capture');
      setGeoContext(geo);
      saveActiveFarmGeo(geo);
      setGeoInheritedFromFieldMode(false);
      if(geo.parcelId&&parcelSelectionSource!=='manual'){
        setSelectedParcelId(geo.parcelId);
        setParcelSelectionSource('geo');
      }else if(geo.parcelId&&selectedParcelId&&geo.parcelId!==selectedParcelId){
        setError('GPS peker mot '+(geo.parcelName||geo.parcelId)+', mens du har valgt en annen parsell. Kontroller parsell før analysen.');
      }
      return geo;
    }catch(err:any){
      setError(err?.message||'Kunne ikke hente GPS-posisjon.');
      return null;
    }finally{
      setIsLocating(false);
    }
  };

  const capturePhoto = () => {
    if (images.length >= MAX_ANALYSIS_IMAGES) {
      setError(`Maks ${MAX_ANALYSIS_IMAGES} bilder per analyse. Fjern et bilde før du legger til flere.`);
      return;
    }
    if (!videoRef.current || !canvasRef.current) return;
    if (!videoRef.current.videoWidth || !videoRef.current.videoHeight) {
      setError('Kameraet er ikke klart ennå. Vent et øyeblikk eller last opp bilder.');
      return;
    }
    const context = canvasRef.current.getContext('2d');
    if (!context) return;
    const maxDim=1280;
    const sourceW=videoRef.current.videoWidth;
    const sourceH=videoRef.current.videoHeight;
    const scale=Math.min(1,maxDim/Math.max(sourceW,sourceH));
    canvasRef.current.width=Math.max(1,Math.round(sourceW*scale));
    canvasRef.current.height=Math.max(1,Math.round(sourceH*scale));
    context.drawImage(videoRef.current,0,0,canvasRef.current.width,canvasRef.current.height);
    const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.74);
    setImages(prev => [...prev, dataUrl]);
    setError(null);
    void captureLiveGeo();
  };

  const handleFilePick = () => fileInputRef.current?.click();

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files?.length) return;
    setIsUploading(true);
    setError(null);
    try {
      const remainingSlots = MAX_ANALYSIS_IMAGES - images.length;
      if (remainingSlots <= 0) {
        setError(`Maks ${MAX_ANALYSIS_IMAGES} bilder per analyse. Fjern et bilde før du legger til flere.`);
        return;
      }
      const selectedFiles = Array.from(files).slice(0, remainingSlots);
      const dataUrls = await filesToResizedDataUrls(selectedFiles,{maxDim:1280,quality:0.74});
      if (!dataUrls.length) {
        setError('Ingen av bildene kunne leses.');
        return;
      }
      setImages(prev => [...prev, ...dataUrls]);
      if (files.length > remainingSlots) {
        setError(`Tok med de første ${remainingSlots} bildene. Maks er ${MAX_ANALYSIS_IMAGES} per analyse.`);
      }
    } catch (err: any) {
      setError(`Kunne ikke lese bilder: ${err?.message || String(err)}`);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const runAnalysis = async () => {
    if (!images.length) return;
    const base64List = images.map(img => img.split(',')[1]).filter(Boolean);
    const approxPayloadMb=base64List.reduce((sum,item)=>sum+item.length,0)*0.75/1024/1024;
    if(approxPayloadMb>3.8){
      setError('Bildene er fortsatt for store for sikker AI-analyse. Fjern ett bilde eller last dem opp på nytt; Olivia komprimerer nye bilder automatisk.');
      return;
    }
    if (!base64List.length) {
      setError('Bildene kunne ikke klargjøres for analyse. Prøv å laste dem opp på nytt.');
      return;
    }
    const approvedReferenceImages=useReferenceImages;
    setUseReferenceImages(false);
    setIsAnalyzing(true);
    setError(null);
    setAnalysis(null);
    try {
      const analysisParcelId=selectedParcelId||geoContext?.parcelId||undefined;
      const results=await Promise.allSettled([
        buildFarmContext(analysisParcelId),
        buildCurrentOliveLearningContext(analysisParcelId),
        buildSpatialMemoryContext({geo:geoContext,parcelId:analysisParcelId}),
      ]);
      const names=['Driftsjournal','Læringshistorikk','Romlig historikk'];
      const analysisContext=results.map((r,i)=>r.status==='fulfilled'?r.value:names[i]+' utilgjengelig ved analysestart. Ikke tolk dette som fravær av data.').filter(Boolean).join('\n\n');
      setFarmContext(analysisContext);
      const raw = await geminiService.analyzeComprehensive(base64List, language, analysisContext, analysisParcelId, approvedReferenceImages);
      const normalized = normalizeAnalysis(raw);
      setAnalysis(normalized);
      setReferenceVariety(normalized.inspection?.varietyAssessment.bestCandidate==='Ukjent sort'?'':(normalized.inspection?.varietyAssessment.bestCandidate||normalized.diagnosis.variety||''));
      setReferenceTreeLabel('');
      setReferenceSaved(false);
      const uncertainties=Array.from(new Set([
        ...(normalized.missingDetails||[]),
        ...(normalized.pruning.missingDetails||[]),
        ...(normalized.pruning.limitations||[]).filter(item=>/mangler|ukjent|kan ikke|ikke synlig|krever/i.test(item)),
      ])).slice(0,8);
      const learning=await recordAgentAssessment({
        agentType:'field_consultant',
        parcelId:analysisParcelId,
        result:normalized,
        contextSnapshot:'Fagbibliotek '+OLIVE_LIBRARY_VERSION+'\n'+analysisContext,
        confidence:Math.max(0,Math.min(1,((Number(normalized.diagnosis.confidence||0)+Number(normalized.pruning.confidence||0))/2)/100)),
        uncertainties,
        sourceRef:'AI Feltkonsulent '+new Date().toISOString(),
        geoContext:geoContext||undefined,
      }).catch(err=>{console.warn('[FieldConsultantView] learning loop',err);return null;});
      setLastAssessmentId(learning?.assessmentId||null);
      setShowCamera(false);
      setActiveTab('summary');
      stopCamera();
    } catch (err: any) {
      setError(`Analyse feilet: ${err?.message || String(err)}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const saveVarietyReference=async()=>{
    if(!analysis?.inspection||!referenceVariety.trim())return;
    setReferenceSaving(true);setReferenceSaved(false);setError(null);
    try{
      await saveConfirmedVarietyReference({
        varietyName:referenceVariety,
        parcelId:selectedParcelId||undefined,
        treeLabel:referenceTreeLabel||undefined,
        inspection:analysis.inspection,
        images,
        sourceAssessmentId:lastAssessmentId,
        notes:'Bekreftet manuelt fra AI Feltkonsulent.',
        geoContext:geoContext||undefined,
      });
      setReferenceSaved(true);
    }catch(err:any){
      setError('Kunne ikke lagre sortsreferansen: '+(err?.message||String(err)));
    }finally{setReferenceSaving(false);}
  };

  const saveAnalysis = async () => {
    if (!analysis || !images.length) return;
    setIsSaving(true);
    setError(null);
    try {
      const historyId=makeId('consultant');
      const storedImages=await uploadDataUrlFarmMedia({
        images,
        sourceModule:'field_consultant',
        sourceRef:historyId,
        parcelId:selectedParcelId||geoContext?.parcelId,
      });
      const item: PruningHistoryItem = {
        id: historyId,
        date: new Date().toISOString(),
        images:storedImages,
        treeType: analysis.diagnosis.variety || analysis.pruning.treeType,
        ageEstimate: analysis.pruning.ageEstimate,
        analysis: {
          diagnosis: analysis.diagnosis,
          pruning: analysis.pruning,
          varietyConfidence: confidence,
          needsMoreImages: analysis.needsMoreImages,
          missingDetails: analysis.missingDetails,
        },
        plan: analysis.pruning,
        parcelId: selectedParcelId || geoContext?.parcelId || undefined,
        scheduledTime: analysis.pruning.recommendedDate,
        geoContext:geoContext||undefined,
      };
      await upsertPruningItem(item);
      await registerFarmMediaEvidence({
        urls:storedImages,
        sourceModule:'field_consultant',
        sourceRef:historyId,
        geo:geoContext,
        parcelId:geoContext?undefined:(selectedParcelId||undefined),
        metadata:{assessmentId:lastAssessmentId||null,analysisParcelId:selectedParcelId||null},
        createdBy:'Olivia',
      }).catch(err=>console.warn('[FieldConsultantView] media evidence',err));
      setHistory(prev => [item, ...prev.filter(h => h.id !== item.id)]);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(`Kunne ikke lagre analysen i Supabase: ${err?.message || String(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const deleteHistory = async (id: string) => {
    try {
      await deletePruningItem(id);
      setHistory(prev => prev.filter(item => item.id !== id));
    } catch (err: any) {
      setError(`Kunne ikke slette analyse: ${err?.message || String(err)}`);
    }
  };

  const reset = () => {
    setUseReferenceImages(false);
    setImages([]);
    setAnalysis(null);
    setLastAssessmentId(null);
    setReferenceVariety('');
    setReferenceTreeLabel('');
    setReferenceSaved(false);
    setGeoContext(null);
    if(parcelSelectionSource==='geo'){setSelectedParcelId('');setParcelSelectionSource('none');}
    setError(null);
    setShowCamera(true);
    setActiveTab('summary');
    setActiveMarker(null);
    startCamera();
  };

  const currentReferenceQuality=analysis?.inspection
    ?scoreReferenceEvidence(analysis.inspection,images.length)
    :null;

  const renderMarkers = (plan?: PruningPlan) => {
    if (!plan?.pruningSteps?.length) return null;
    return (
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
        {plan.pruningSteps.map((step, i) => {
          const color = step.riskLevel === 'RED' ? '#ef4444' : step.riskLevel === 'YELLOW' ? '#f59e0b' : '#22c55e';
          const isActive = activeMarker === i;
          return (
            <g key={`${step.area}-${i}`}>
              <circle cx={step.x} cy={step.y} r={isActive ? 5 : 3} fill={color} fillOpacity="0.25" className="animate-ping" />
              <circle cx={step.x} cy={step.y} r={isActive ? 6 : 4} stroke={color} strokeWidth="1" fill="none" />
              <circle cx={step.x} cy={step.y} r="1.4" fill={color} />
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-700 max-w-6xl mx-auto pb-24">
      <div className="relative overflow-hidden rounded-[2rem] border border-[#d9b657]/20 bg-[#070b08] p-6 shadow-2xl shadow-black/20">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(34,197,94,0.14),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(217,182,87,0.12),transparent_34%)]" />
        <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
          <div className="flex items-center gap-4">
            <DonaAnnaBrandMark variant="symbol" size="md" showText={false} />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.35em] text-[#d9b657]">Doña Anna · Olivia</p>
              <h2 className="text-3xl font-bold text-white flex items-center gap-3 mt-1"><Sparkles className="text-green-400" /> AI Feltkonsulent</h2>
              <p className="text-slate-400 text-sm mt-2">Smart feltanalyse med flere bilder, normalisert sikkerhet og Supabase-lagret historikk.</p>
            </div>
          </div>
          <button onClick={()=>document.getElementById('olivia-field-photo-history')?.scrollIntoView({block:'start',behavior:'smooth'})} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-bold text-white">Se lagrede analyser og bilder</button>
          {(analysis || images.length > 0) && <button onClick={reset} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-4 py-3 rounded-2xl text-xs font-bold border border-white/10"><RefreshCcw size={16} /> Ny analyse</button>}
        </div>
      </div>

      {error && <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-100 flex gap-3"><AlertTriangle size={18} className="flex-shrink-0 mt-0.5" /> {error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-5">
          <div className="relative aspect-[4/5] rounded-[2.5rem] overflow-hidden glass border border-white/10 bg-black shadow-2xl">
            {showCamera ? <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover opacity-80" /> : images[0] ? <img src={images[0]} className="w-full h-full object-cover" alt="Analyse" /> : null}
            {!showCamera && analysis && renderMarkers(analysis.pruning)}
            <canvas ref={canvasRef} className="hidden" />
            <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileUpload} className="hidden" />
            {showCamera && (
              <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4">
                <button onClick={handleFilePick} disabled={isUploading} className="w-14 h-14 rounded-full bg-black/50 border-2 border-white/40 text-white flex items-center justify-center hover:border-white/80 disabled:opacity-40">{isUploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}</button>
                <button onClick={capturePhoto} className="w-20 h-20 rounded-full bg-white/10 border-4 border-white flex items-center justify-center"><div className="w-14 h-14 rounded-full bg-white" /></button>
              </div>
            )}
            {isAnalyzing && <div className="absolute inset-0 bg-black/75 backdrop-blur-lg flex flex-col items-center justify-center gap-4"><Loader2 size={44} className="animate-spin text-green-400" /><p className="text-white font-bold uppercase tracking-widest text-xs">Analyserer {images.length} bilde(r)...</p></div>}
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 min-h-[84px]">
            {images.map((img, index) => <div key={`${img.slice(0, 18)}-${index}`} className="relative flex-shrink-0 w-20 h-20 rounded-2xl overflow-hidden border border-white/10"><img src={img} className="w-full h-full object-cover" /><button onClick={() => setImages(prev => prev.filter((_, i) => i !== index))} className="absolute top-1 right-1 p-1 bg-black/70 text-white rounded-full"><X size={12} /></button></div>)}
            <button onClick={showCamera ? capturePhoto : startCamera} className="flex-shrink-0 w-20 h-20 rounded-2xl border-2 border-dashed border-white/20 flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-white"><Camera size={18} /><span className="text-[9px] font-bold uppercase">{showCamera ? 'Ta bilde' : 'Kamera'}</span></button>
            <button onClick={handleFilePick} disabled={isUploading} className="flex-shrink-0 w-20 h-20 rounded-2xl border-2 border-dashed border-green-500/30 flex flex-col items-center justify-center gap-1 text-green-400"><Upload size={18} /><span className="text-[9px] font-bold uppercase">Last opp</span></button>
          </div>

          <OlivePhotoProtocol imageCount={images.length} mode="field" />

          <div className="glass rounded-2xl p-4 border border-white/10 space-y-3">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">Parsell for analyse</label>
            <select className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white" value={selectedParcelId} onChange={e => {
      const parcelId=e.target.value;
      setSelectedParcelId(parcelId);
      setParcelSelectionSource(parcelId?'manual':'none');
      if(geoContext&&parcelId){
        const parcel=parcels.find(item=>item.id===parcelId);
        if(parcel){
          const corrected=assignGeoParcelManually(geoContext,parcel)||geoContext;
          setGeoContext(corrected);
          saveActiveFarmGeo(corrected);
          setGeoInheritedFromFieldMode(false);
        }
      }
    }}>
              <option value="">Velg parsell / bruk GEO</option>
              {parcels.length ? parcels.map(p => <option key={p.id} value={p.id}>{p.name}</option>) : <option value="" disabled>Ingen parseller funnet i Supabase</option>}
            </select>
            {selectedParcel && <p className="text-xs text-slate-500 flex items-center gap-2"><MapPin size={12} /> {selectedParcel.municipality || 'Biar'} · {selectedParcel.treeVariety || selectedParcel.crop || 'oliven'}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={()=>captureLiveGeo()} disabled={isLocating} className="rounded-xl border border-green-500/20 bg-green-500/10 px-3 py-2 text-[10px] font-black text-green-300 disabled:opacity-50">{isLocating?'Henter GPS…':'Bruk live GPS'}</button>
              {geoContext&&<span className="text-[10px] text-slate-400">{geoContextSummary(geoContext)}{geoInheritedFromFieldMode?' · fra Feltmodus':''}</span>}
            </div>
            {geoContext&&<p className="text-[10px] text-slate-600">Live kamerabilder kan bruke denne posisjonen. Opplastede galleribilder får ikke automatisk GEO-stempel.</p>}
            <div className="rounded-xl border border-green-500/15 bg-green-500/[0.04] p-3">
              <p className="text-[9px] uppercase tracking-widest font-black text-green-400">Kjent historikk fra Driftsjournal</p>
              {contextLoading ? <p className="text-xs text-slate-500 mt-1">Henter gårdskontekst…</p> : farmContext ? <p className="text-xs text-slate-400 mt-1 line-clamp-5 whitespace-pre-line">{farmContext}</p> : <p className="text-xs text-slate-600 mt-1">Ingen verifisert historikk for valgt parsell ennå.</p>}
            </div>
            {contextImagesLoading&&<p role="status" className="text-xs text-slate-400">Henter historiske bilder…</p>}
            {contextImagesError&&<p role="alert" className="text-xs text-amber-300">{contextImagesError}</p>}
            {selectedParcelId&&!contextImagesLoading&&!contextImagesError&&!historicalImages.length&&<p className="text-xs text-slate-500">Ingen bilder registrert på valgt parsell. Bilder uten parsell finnes i felles analysehistorikk.</p>}
            {historicalImages.length>0&&<div>
              <p className="text-[9px] uppercase tracking-widest font-black text-slate-500 mb-2">Siste historiske feltbilder</p>
              <div className="grid grid-cols-3 gap-2">{historicalImages.slice(0,6).map((item,index)=><div key={item.url+'-'+index} className="relative overflow-hidden rounded-xl border border-white/10 bg-black/30"><InternalFarmImage reference={item.url} alt={item.title} className="h-24 w-full object-cover"/><div className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-[8px] text-slate-300">{item.observedAt.slice(0,10)}</div></div>)}</div>
              <p className="text-[9px] text-slate-600 mt-2">Historiske bilder vises som referanse. De legges ikke automatisk inn som nye analysebilder.</p>
            </div>}
          </div>
          <FarmQuestionsPanel key={'field-questions-'+(lastAssessmentId||selectedParcelId)} parcelId={selectedParcelId||undefined} agentType="field_consultant" title="Feltkonsulenten trenger avklaring" compact />
          <AgentFeedbackPanel assessmentId={lastAssessmentId} agentType="field_consultant" parcelId={selectedParcelId||undefined} />

          <div className="rounded-2xl border border-blue-500/20 bg-blue-500/10 p-4 text-xs text-blue-100 leading-relaxed">
            <p className="font-bold text-white mb-2">For bedre treff: ta 3–5 bilder</p>
            <p>1 heltrebilde, 1 bilde av stamme/hovedgreiner, 1 nærbilde av bladverk, og gjerne frukt/skudd eller skade. Da slipper du “0 treff” og får mer presise tiltak.</p>
          </div>

          <label className="flex items-start gap-3 text-xs text-slate-400 rounded-xl border border-white/10 p-3 mb-3"><input type="checkbox" checked={useReferenceImages} disabled={isAnalyzing} onChange={e=>setUseReferenceImages(e.target.checked)}/><span>Bruk også lagrede sortsreferanser i denne analysen. Ved behov sendes inntil seks referansebilder med sort, kvalitetsmerking og eventuelt trenavn til tillatte AI-leverandører, inkludert eventuell reserveleverandør. Uten godkjenning brukes ikke lagrede referansebilder i AI-analysen.</span></label>
          <button onClick={runAnalysis} disabled={!images.length || isAnalyzing} className="w-full bg-green-500 hover:bg-green-400 disabled:opacity-40 text-black font-bold py-4 rounded-2xl flex items-center justify-center gap-2"><Sparkles size={18} /> Start smart analyse</button>
        </div>

        <div className="space-y-6">
          {!analysis ? (
            <div className="glass rounded-[2rem] p-8 border border-white/10 text-center">
              <ImageIcon className="mx-auto text-[#d9b657] mb-4" size={42} />
              <h3 className="text-white font-bold text-xl">Klar for analyse</h3>
              <p className="text-slate-400 text-sm mt-2">Legg inn flere bilder og kjør analyse. Resultatet lagres i Supabase når du trykker “Lagre analyse”.</p>
            </div>
          ) : (
            <div className="space-y-5 animate-in slide-in-from-right-6 duration-500">
              <div className="glass rounded-[2rem] p-6 border border-white/10">
                <div className="flex justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold text-[#d9b657] uppercase tracking-widest flex items-center gap-2"><Award size={13} /> Sort / sikkerhet</p>
                    <h3 className="text-3xl font-bold text-white mt-1">{analysis.diagnosis.variety}</h3>
                    <p className="text-xs text-slate-500 mt-1">Sikkerhet: {confidence}% · {analysis.needsMoreImages ? 'flere bilder anbefales' : 'godt nok grunnlag'}</p>
                  </div>
                  <div className={`p-4 rounded-2xl ${analysis.diagnosis.condition === 'SUNN' ? 'bg-green-500/20 text-green-400' : analysis.diagnosis.condition === 'SYK' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                    {analysis.diagnosis.condition === 'SUNN' ? <CheckCircle2 size={30} /> : <AlertTriangle size={30} />}
                  </div>
                </div>
                {analysis.needsMoreImages && <div className="mt-4 rounded-2xl border border-orange-500/20 bg-orange-500/10 p-3 text-xs text-orange-100">Mangler for bedre presisjon: {analysis.missingDetails.join(', ')}</div>}
              </div>

              {analysis.inspection&&<div className="glass rounded-[2rem] p-5 border border-cyan-500/15">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="text-[10px] uppercase tracking-widest font-black text-cyan-300">Pass 1 · Visuell inspektør</p><p className="text-sm font-bold text-white mt-1">Hva Olivia faktisk så før den ga råd</p></div>
                  <span className="text-[10px] font-black rounded-full border border-white/10 bg-black/20 px-2 py-1 text-slate-300">{qualityLabel(analysis.inspection.imageQuality)}</span>
                </div>
                {analysis.inspection.observations.length>0&&<div className="mt-3 space-y-1">{analysis.inspection.observations.slice(0,5).map((item,i)=><p key={i} className="text-xs text-slate-400">• {item}</p>)}</div>}
                <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3">
                  <div className="flex items-center justify-between gap-2"><p className="text-xs font-black text-white">Sortsvurdering: {analysis.inspection.varietyAssessment.bestCandidate}</p><span className="text-xs font-black text-[#d9b657]">{confidencePercent(analysis.inspection.varietyAssessment.confidence)}%</span></div>
                  <p className="text-[10px] text-slate-500 mt-1">{analysis.inspection.varietyAssessment.reasoning}</p>
                  {analysis.inspection.varietyAssessment.candidates.length>0&&<div className="mt-3 space-y-2">{analysis.inspection.varietyAssessment.candidates.slice(0,3).map(candidate=><div key={candidate.name} className="flex justify-between gap-3 text-xs"><span className="text-slate-300">{candidate.name}</span><span className="text-slate-500">{confidencePercent(candidate.confidence)}%</span></div>)}</div>}
                </div>
                {analysis.inspection.referenceComparison?.used&&<div className={'mt-3 rounded-xl border p-3 '+(analysis.inspection.referenceComparison.agreesWithInitial?'border-green-500/20 bg-green-500/[0.04]':'border-amber-500/20 bg-amber-500/[0.04]')}>
                  <p className="text-[9px] uppercase tracking-widest font-black text-purple-300">Direkte sammenligning med gårdens referansebilder</p>
                  <div className="flex items-center justify-between gap-3 mt-1"><p className="text-xs font-black text-white">{analysis.inspection.referenceComparison.bestCandidate}</p><span className="text-xs font-black text-[#d9b657]">{confidencePercent(analysis.inspection.referenceComparison.confidence)}%</span></div>
                  <p className="text-[10px] text-slate-500 mt-1">{analysis.inspection.referenceComparison.referenceCount} bekreftede referansebilder · {analysis.inspection.referenceComparison.agreesWithInitial?'enig med første vurdering':'avvik fra første vurdering'}</p>
                  <p className="text-[10px] text-slate-400 mt-2">{analysis.inspection.referenceComparison.reasoning}</p>
                </div>}
                {analysis.inspection.nextPhotos.length>0&&<p className="text-[10px] text-amber-200 mt-3">Neste beste bilde: {analysis.inspection.nextPhotos[0]}</p>}
              </div>}

              {analysis.expertReview&&<div className={'rounded-[2rem] border p-5 '+(analysis.expertReview.verdict==='APPROVE'?'border-green-500/20 bg-green-500/[0.04]':analysis.expertReview.verdict==='ADJUST'?'border-amber-500/20 bg-amber-500/[0.04]':'border-red-500/20 bg-red-500/[0.04]')}>
                <div className="flex items-start justify-between gap-3">
                  <div><p className="text-[10px] uppercase tracking-widest font-black text-purple-300">Pass 3 · Kritiker</p><p className="text-sm font-bold text-white mt-1">Uavhengig kontroll av usikre konklusjoner</p></div>
                  <span className="rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[9px] font-black text-slate-300">{analysis.expertReview.verdict==='APPROVE'?'GODKJENT':analysis.expertReview.verdict==='ADJUST'?'JUSTERING':'MER BEVIS'}</span>
                </div>
                <p className="text-xs text-slate-300 mt-3">{analysis.expertReview.summary}</p>
                {analysis.expertReview.concerns.length>0&&<div className="mt-3"><p className="text-[9px] uppercase tracking-widest font-black text-amber-300">Kritiske punkter</p>{analysis.expertReview.concerns.slice(0,4).map((item,i)=><p key={i} className="text-xs text-slate-400 mt-1">• {item}</p>)}</div>}
                {analysis.expertReview.blockingQuestions.length>0&&<p className="text-[10px] text-red-200 mt-3">Må avklares: {analysis.expertReview.blockingQuestions.join(' · ')}</p>}
              </div>}

              {analysis.inspection&&<div className="rounded-[2rem] border border-[#d9b657]/20 bg-[#d9b657]/[0.035] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-[10px] uppercase tracking-widest font-black text-[#d9b657]">Lær Olivia · bekreftet sort</p><p className="text-xs text-slate-400 mt-1">Bekreft bare når du faktisk kjenner sorten. Sorten lagres som gårdskunnskap uansett, men bare sterke bildesett brukes i direkte bilde-match.</p></div>
                  {currentReferenceQuality&&<span className={'rounded-full border px-2 py-1 text-[9px] font-black '+(currentReferenceQuality.eligibleForVisualMatching?'border-purple-500/25 text-purple-300':'border-amber-500/25 text-amber-300')}>{currentReferenceQuality.score}/100 · {currentReferenceQuality.eligibleForVisualMatching?'VISUELL REFERANSE':'KJENT SORT'}</span>}
                </div>
                {currentReferenceQuality&&!currentReferenceQuality.eligibleForVisualMatching&&<div className="mt-3 rounded-xl border border-amber-500/15 bg-amber-500/[0.04] p-3">
                  <p className="text-[10px] text-amber-100">Du kan fortsatt bekrefte sorten, men dette bildesettet blir ikke brukt som visuell fasit ennå.</p>
                  {currentReferenceQuality.missing.length>0&&<p className="text-[10px] text-slate-500 mt-1">For en sterk referanse: {currentReferenceQuality.missing.slice(0,3).join(' · ')}</p>}
                </div>}
                {currentReferenceQuality?.eligibleForVisualMatching&&<div className="mt-3 rounded-xl border border-purple-500/15 bg-purple-500/[0.04] p-3 text-[10px] text-purple-200">Bildesettet har nok sortsrelevante trekk til å kunne brukes i senere direkte sammenligninger.</div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4">
                  <div>
                    <input list="dona-anna-varieties" value={referenceVariety} onChange={e=>{setReferenceVariety(e.target.value);setReferenceSaved(false);}} placeholder="Bekreftet sort" className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white"/>
                    <datalist id="dona-anna-varieties">
                      <option value="Gordal Sevillana"/>
                      <option value="Genovesa"/>
                      <option value="Changlot Real"/>
                      <option value="Picual"/>
                      <option value="Blanqueta"/>
                      <option value="Alfafara"/>
                      <option value="Manzanilla Villalonga"/>
                      <option value="Arbequina"/>
                    </datalist>
                  </div>
                  <input value={referenceTreeLabel} onChange={e=>setReferenceTreeLabel(e.target.value)} placeholder="Tre-ID / navn (valgfritt)" className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white"/>
                </div>
                <button onClick={saveVarietyReference} disabled={referenceSaving||!referenceVariety.trim()||referenceSaved} className="mt-3 w-full rounded-xl bg-[#d9b657] px-4 py-3 text-xs font-black text-black disabled:opacity-40 flex items-center justify-center gap-2">
                  {referenceSaving?<Loader2 size={15} className="animate-spin"/>:<CheckCircle2 size={15}/>}
                  {referenceSaved?'Lagret som bekreftet referanse':'Bekreft og lær Olivia denne sorten'}
                </button>
              </div>}

              <div className="flex p-1 bg-white/5 rounded-2xl border border-white/10">
                {(['summary', 'health', 'pruning', 'history'] as ResultTab[]).map(tab => <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase tracking-widest ${activeTab === tab ? 'bg-green-500 text-black' : 'text-slate-500 hover:text-white'}`}>{tab === 'summary' ? 'Kort' : tab === 'health' ? 'Helse' : tab === 'pruning' ? 'Beskjæring' : 'Historikk'}</button>)}
              </div>

              {activeTab === 'summary' && <SummaryTab analysis={analysis} />}
              {activeTab === 'health' && <HealthTab analysis={analysis} />}
              {activeTab === 'pruning' && <PruningTab plan={analysis.pruning} activeMarker={activeMarker} setActiveMarker={setActiveMarker} />}
              {activeTab === 'history' && <HistoryTab history={history} parcels={parcels} onDelete={deleteHistory} loading={historyLoading} error={historyError} refresh={loadHistory} />}

              <button onClick={saveAnalysis} disabled={isSaving} className={`w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 ${saveSuccess ? 'bg-green-500 text-black' : 'bg-[#d9b657] text-black hover:bg-[#f0cf70]'}`}>{isSaving ? <Loader2 size={18} className="animate-spin" /> : saveSuccess ? <CheckCircle2 size={18} /> : <Save size={18} />} {saveSuccess ? 'Lagret i Supabase' : 'Lagre analyse'}</button>
            </div>
          )}
        </div>
      </div>
      {(!analysis||activeTab!=='history')&&<HistoryTab history={history} parcels={parcels} onDelete={deleteHistory} loading={historyLoading} error={historyError} refresh={loadHistory}/>}
    </div>
  );
};

function SummaryTab({ analysis }: { analysis: ComprehensiveAnalysisResult }) {
  return <div className="glass rounded-[2rem] p-5 border border-white/10 space-y-4"><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Viktigste tiltak nå</p><p className="text-lg text-white font-bold">{analysis.expertReport.nextKeyAction}</p><div className="grid grid-cols-2 gap-3"><Metric label="Hastegrad" value={`${analysis.expertReport.urgencyScore}/10`} /><Metric label="Foryngelse" value={analysis.expertReport.rejuvenationNeeded ? 'Ja' : 'Nei'} /><Metric label="Produksjon" value={analysis.expertReport.yieldEstimate} /><Metric label="Vanning" value={analysis.expertReport.irrigationNote} /></div></div>;
}

function HealthTab({ analysis }: { analysis: ComprehensiveAnalysisResult }) {
  return <div className="space-y-4"><div className="glass rounded-[2rem] p-5 border border-white/10"><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mb-3"><Leaf size={13} className="inline mr-1" /> Diagnose</p><p className="text-sm text-slate-300 leading-relaxed">{analysis.diagnosis.diagnosis}</p>{analysis.diagnosis.evidence?.length ? <p className="text-xs text-slate-500 mt-3">Grunnlag: {analysis.diagnosis.evidence.join(', ')}</p> : null}</div><div className="space-y-2">{analysis.diagnosis.actions.map((action, i) => <div key={action} className="flex gap-3 text-sm text-slate-300 p-3 rounded-xl bg-white/5 border border-white/5"><div className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center text-green-400 text-xs font-bold flex-shrink-0">{i + 1}</div>{action}</div>)}</div></div>;
}

function PruningTab({ plan, activeMarker, setActiveMarker }: { plan: PruningPlan; activeMarker: number | null; setActiveMarker: (index: number | null) => void }) {
  return <div className="space-y-4"><div className="glass rounded-[2rem] p-5 border border-white/10"><p className="text-white font-bold">{plan.treeType}</p><p className="text-xs text-slate-500 mt-1">{plan.ageEstimate} · anbefalt dato {plan.recommendedDate}</p><p className="text-sm text-slate-400 mt-3">{plan.timingAdvice}</p><div className="grid grid-cols-2 gap-3 mt-4"><Metric label="Sikkerhet" value={`${confidencePercent(plan.confidence)}%`} /><Metric label="Bildegrunnlag" value={qualityLabel(plan.observationQuality)} /></div>{(plan.limitations?.length || plan.missingDetails?.length || plan.safetyNotes?.length) ? <div className="mt-4 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-100 space-y-1">{plan.limitations?.length ? <p>Begrensning: {plan.limitations.join(', ')}</p> : null}{plan.missingDetails?.length ? <p>Mangler: {plan.missingDetails.join(', ')}</p> : null}{plan.safetyNotes?.length ? <p>Sikkerhet: {plan.safetyNotes.join(', ')}</p> : null}</div> : null}</div>{plan.pruningSteps.length ? plan.pruningSteps.map((step, i) => <button key={`${step.area}-${i}`} onMouseEnter={() => setActiveMarker(i)} onMouseLeave={() => setActiveMarker(null)} className={`w-full text-left p-4 rounded-2xl border transition-all ${activeMarker === i ? 'bg-green-500/10 border-green-500/30' : 'bg-white/5 border-white/10'}`}><div className="flex justify-between gap-3"><p className="text-white font-bold flex-1 min-w-0"><Scissors size={14} className="inline mr-2" />{step.area}</p><span className="text-[10px] text-[#d9b657] font-bold flex-shrink-0">{step.priority} · {confidencePercent(step.confidence)}%</span></div><p className="text-sm text-slate-400 mt-2">{step.action}</p>{step.evidence && <p className="text-xs text-slate-500 mt-2">Grunnlag: {step.evidence}</p>}</button>) : <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">AI kunne ikke markere trygge snittpunkter. Ta flere bilder før du beskjærer.</div>}<p className="text-xs text-slate-500">Verktøy: {plan.toolsNeeded.join(', ')}</p></div>;
}

function HistoryTab({history,parcels,onDelete,loading,error,refresh}:{history:PruningHistoryItem[];parcels:Parcel[];onDelete:(id:string)=>void;loading:boolean;error:string;refresh:()=>Promise<void>}){
 return <section id="olivia-field-photo-history" className="space-y-3 scroll-mt-24">
  <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold text-white">Lagrede analyser og bilder · felles gårdshistorikk</h3><button disabled={loading} onClick={()=>void refresh()} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300">Oppdater</button></div>
  <p className="text-xs text-slate-400">Se tidligere felt- og beskjæringsanalyser uten å starte en ny AI-analyse. Ingen sending til AI ved visning.</p>
  {loading&&<p role="status" className="text-sm text-slate-400">Henter historikk…</p>}
  {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
  {history.length?history.slice(0,12).map(item=><div key={item.id} className="glass rounded-2xl p-4 border border-white/10">
   <div className="flex justify-between gap-3"><div><p className="text-white font-bold">{item.treeType||'Analyse'}</p><p className="text-xs text-slate-500 mt-1"><History size={12} className="inline mr-1"/>{new Date(item.date).toLocaleDateString('no-NO')} · {parcels.find(p=>p.id===item.parcelId)?.name||'Ingen parsell'}</p></div><button onClick={()=>onDelete(item.id)} className="text-slate-500 hover:text-red-400" aria-label="Slett analyse"><Trash2 size={16}/></button></div>
   <HistoryPhotoGallery title="Lagrede analysebilder" references={item.images}/>
   {(item.afterImages?.length||0)>0&&<HistoryPhotoGallery title="Lagrede etterbilder" references={item.afterImages}/>}
  </div>):!loading&&!error?<div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">Ingen analyser lagret i Supabase ennå.</div>:null}
  {history.length>12&&<p className="text-xs text-slate-500">Viser de 12 nyeste av {history.length} analyser.</p>}
 </section>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-white/5 border border-white/5 p-3"><p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest">{label}</p><p className="text-sm text-white font-bold mt-1 line-clamp-2">{value}</p></div>;
}

export default FieldConsultantView;
