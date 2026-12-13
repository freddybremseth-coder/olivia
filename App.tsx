import {fieldSessionGate,fieldLogoutMessage} from './services/fieldSessionSafety';
import {guardInvestmentNavigation} from './services/investmentDraftGuard';
import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import LandingPage from './components/PublicB2BLandingPage';
import LoginModal, { StoredUser } from './components/LoginModal';
import ResetPasswordPage from './components/ResetPasswordPage';
import { UserProfile, Language, Parcel } from './types';
import { getCurrentSession, onAuthChange, signOut as authSignOut } from './services/auth';
import { BIAR_DEFAULT_COORDS, BIAR_DEFAULT_LOCATION_NAME, EMPTY_OLIVIA_PARCELS, OLIVIA_FALLBACK_USER } from './services/oliviaAppDefaults';
import { parcelWeatherCoords, resolveFarmWeatherLocation } from './services/weatherLocation';
import type { SeasonExecutionAction } from './components/SeasonExecutionPanel';
import DonaAnnaDailyDashboard from './components/DonaAnnaDailyDashboard';
import ModuleErrorBoundary from './components/ModuleErrorBoundary';
import type { FarmJournalTab } from './components/FarmJournalView';

const Layout = lazy(() => import('./components/Layout'));
const Dashboard = lazy(() => import('./components/Dashboard'));
const FarmOverview = lazy(() => import('./components/FarmOverview'));
const FarmMap = lazy(() => import('./components/FarmMap'));
const WeatherView = lazy(() => import('./components/WeatherView'));
const ClimateDecisionStats = lazy(() => import('./components/ClimateDecisionStats'));
const ProductionView = lazy(() => import('./components/ProductionView'));
const FleetView = lazy(() => import('./components/FleetView'));
const IrrigationView = lazy(() => import('./components/IrrigationView'));
const IrrigationAdvisorView = lazy(() => import('./components/IrrigationAdvisorView'));
const IrrigationLogView = lazy(() => import('./components/IrrigationLogView'));
const FieldObservationsView = lazy(() => import('./components/FieldObservationsView'));
const FieldModeView = lazy(() => import('./components/FieldModeView'));
const SalinityDashboard = lazy(() => import('./components/SalinityDashboard'));
const ZoneStatusMapView = lazy(() => import('./components/ZoneStatusMapView'));
const HarvestPlannerView = lazy(() => import('./components/HarvestPlannerView'));
const TraceabilityBatchesView = lazy(() => import('./components/TraceabilityBatchesView'));
const LabelQrGeneratorView = lazy(() => import('./components/LabelQrGeneratorView'));
const ProfessionalLabelTemplateView = lazy(() => import('./components/ProfessionalLabelTemplateView'));
const PrintLabelTemplatesView = lazy(() => import('./components/PrintLabelTemplatesView'));
const DonaAnnaSalesInventoryView = lazy(() => import('./components/DonaAnnaSalesInventoryView'));
const DonaAnnaOrderDocumentsView = lazy(() => import('./components/DonaAnnaOrderDocumentsView'));
const OrganicCertificationView = lazy(() => import('./components/OrganicCertificationView'));
const AutoTasksView = lazy(() => import('./components/AutoTasksView'));
const SeasonReportView = lazy(() => import('./components/SeasonReportView'));
const FarmAdvisorView = lazy(() => import('./components/FarmAdvisorView'));
const PublicTracePage = lazy(() => import('./components/PublicTracePage'));
const TasksView = lazy(() => import('./components/TasksView'));
const SettingsView = lazy(() => import('./components/SettingsView'));
const FieldConsultantView = lazy(() => import('./components/FieldConsultantView'));
const PruningAdvisorView = lazy(() => import('./components/PruningAdvisorView'));
const VarietyReferenceLibraryView = lazy(() => import('./components/VarietyReferenceLibraryView'));
const PropertyDocumentsView = lazy(() => import('./components/PropertyDocumentsView'));
const CaecvDocumentsView = lazy(() => import('./components/CaecvDocumentsView'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const IoTDashboard = lazy(() => import('./components/IoTDashboard'));
const FarmJournalView = lazy(() => import('./components/FarmJournalView'));
const CommerceHub = lazy(() => import('./components/CommerceHub'));
const ProfitabilityPage = lazy(() => import('./pages/Profitability'));

import { portalForPath, resolvePortalNavigation, type PortalMode } from './services/portalRouting';

function isRecoveryUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return /type=recovery/.test(window.location.hash) || /type=recovery/.test(window.location.search);
}

const B2B_PORTAL_PATH = '/b2b';
const OLIVIA_OS_PATH = '/olivia';

function currentPath(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname;
}

function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone);
}

function isStandaloneOliviaRootLaunch(): boolean {
  return isStandaloneApp() && currentPath() === '/';
}

function isB2BUrl(): boolean {
  return portalForPath(currentPath()) === 'b2b';
}

function isOliviaUrl(): boolean {
  return portalForPath(currentPath()) === 'olivia';
}

function isPortalUrl(): boolean {
  return isB2BUrl() || isOliviaUrl();
}

function pathForTargetTab(targetTab: string): string {
  return targetTab === 'b2b_portal' ? B2B_PORTAL_PATH : OLIVIA_OS_PATH;
}

function isTraceUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.startsWith('/trace/');
}

function getTraceSlug(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const parts = window.location.pathname.split('/').filter(Boolean);
  return parts[0] === 'trace' ? parts[1] : undefined;
}

function PublicMobileLoginDock({ onLogin, onAdminLogin }: { onLogin: () => void; onAdminLogin: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] md:hidden border-t border-white/10 bg-[#070b08]/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur-xl shadow-2xl shadow-black/50">
      <div className="mx-auto flex max-w-md gap-2">
        <button onClick={onLogin} className="flex-1 rounded-2xl bg-[#d9b657] px-4 py-3 text-sm font-black uppercase tracking-[0.16em] text-black shadow-lg shadow-[#d9b657]/20">
          B2B Portal
        </button>
        <button onClick={onAdminLogin} className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs font-bold uppercase tracking-[0.16em] text-white">
          Olivia OS
        </button>
      </div>
    </div>
  );
}

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState(() => isB2BUrl() ? 'b2b_portal' : 'dashboard');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showPublicSite, setShowPublicSite] = useState(() => typeof window === 'undefined' ? true : !isStandaloneOliviaRootLaunch() && !isPortalUrl() && !isRecoveryUrl() && !isTraceUrl());
  const [language, setLanguage] = useState<Language>('no');
  const [showLogin, setShowLogin] = useState(() => (isPortalUrl() || isStandaloneOliviaRootLaunch()) && !isRecoveryUrl());
  const [loginDefaultMode, setLoginDefaultMode] = useState<'login' | 'register'>('login');
  const [postLoginTab, setPostLoginTab] = useState(() => isB2BUrl() ? 'b2b_portal' : 'dashboard');
  const navigationRef = useRef(isB2BUrl() ? 'b2b_portal' : 'dashboard');
  const [portalMode, setPortalMode] = useState<PortalMode>(() => isB2BUrl() ? 'b2b' : 'olivia');
  const routePortalMode = portalForPath(currentPath());
  const effectivePortalMode: PortalMode = routePortalMode ?? portalMode;
  const [authReady, setAuthReady] = useState(false);
  const [parcelError, setParcelError] = useState('');
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(isRecoveryUrl);
  const [weatherData, setWeatherData] = useState<any>(null);
  const [locationName] = useState(BIAR_DEFAULT_LOCATION_NAME);
  const [coords] = useState<{lat: number, lon: number}>(BIAR_DEFAULT_COORDS);
  const [user, setUser] = useState<UserProfile>(OLIVIA_FALLBACK_USER);

  const [parcels, setParcels] = useState<Parcel[]>(EMPTY_OLIVIA_PARCELS);
  const [selectedParcel, setSelectedParcel] = useState<Parcel | null>(null);
  const [, setParcelsLoaded] = useState(false);
  const [pendingHarvestPlanId, setPendingHarvestPlanId] = useState<string | null>(null);
  const [pendingPlannerParcelId, setPendingPlannerParcelId] = useState<string | null>(null);
  const [pendingPlannerPlanId, setPendingPlannerPlanId] = useState<string | null>(null);
  const [pendingProductionBatchId, setPendingProductionBatchId] = useState<string | null>(null);
  const [pendingTraceBatchId, setPendingTraceBatchId] = useState<string | null>(null);
  const [pendingFarmJournalTab,setPendingFarmJournalTab]=useState<FarmJournalTab|undefined>(undefined);
  const [pendingFarmJournalParcelId,setPendingFarmJournalParcelId]=useState<string|undefined>(undefined);

  // Public-site links are appended outside React. Remove any previously injected
  // marketing navigation when changing to Olivia or B2B without a page reload.
  useEffect(() => {
    if (showPublicSite) return;
    document.getElementById('donaanna-safe-mobile-menu')?.remove();
    document.getElementById('donaanna-safe-desktop-links')?.remove();
  }, [showPublicSite, effectivePortalMode, isLoggedIn]);

  useEffect(()=>{
    if(!isStandaloneOliviaRootLaunch())return;
    window.history.replaceState({},'',OLIVIA_OS_PATH);
    navigationRef.current='dashboard';
    setPostLoginTab('dashboard');
    setPortalMode('olivia');
    setActiveTab('dashboard');
    setShowPublicSite(false);
    if(!isLoggedIn)setShowLogin(true);
  },[]);

  const activateTab = (target: string, profile = user) => {
    const next = resolvePortalNavigation(target, profile.role, portalForPath(currentPath()) ?? portalMode);
    navigationRef.current = next.tab;
    setPostLoginTab(next.portal === 'b2b' ? 'b2b_portal' : 'dashboard');
    setActiveTab(next.tab);
    setPortalMode(next.portal);
    if (currentPath() !== next.path) window.history.replaceState({}, '', next.path);
  };

  const handleDailyNavigate=(target:string)=>{
    if(!guardInvestmentNavigation())return;
    if(target.startsWith('farm_journal:')){
      const parts=target.split(':');
      const requested=parts[1] as FarmJournalTab;
      const parcelId=parts.length>2?parts.slice(2).join(':'):undefined;
      setPendingFarmJournalTab(requested);
      setPendingFarmJournalParcelId(parcelId);
      activateTab('farm_journal');
      return;
    }
    setPendingFarmJournalParcelId(undefined);
    activateTab(target);
  };

  const startHarvestFromPlan = (planId: string) => {
    setPendingProductionBatchId(null);
    setPendingHarvestPlanId(planId);
    activateTab('production');
  };

  const handleSeasonExecutionAction = (action: SeasonExecutionAction) => {
    if(!guardInvestmentNavigation())return;
    if (action.tab === 'harvest_planner') {
      setPendingPlannerPlanId(action.planId || null);
      setPendingPlannerParcelId(action.planId ? null : action.parcelId);
      activateTab('harvest_planner');
      return;
    }

    if (action.tab === 'production') {
      setPendingHarvestPlanId(action.planId || null);
      setPendingProductionBatchId(action.batchId || null);
      activateTab('production');
      return;
    }

    if (action.tab === 'traceability_batches') {
      setPendingTraceBatchId(action.batchId || null);
      activateTab('traceability_batches');
      return;
    }

    activateTab(action.tab);
  };

  useEffect(() => {
    const onPopState = () => {
      const portal = portalForPath(currentPath());
      setShowPublicSite(!portal);
      if (portal) {
        const target = portal === 'b2b' ? 'b2b_portal' : 'dashboard';
        navigationRef.current = target;
        setPostLoginTab(target);
        setPortalMode(portal);
        if (isLoggedIn) activateTab(target);
        else setShowLogin(true);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isLoggedIn, user.role]);

  useEffect(() => {
    if (showPublicSite || isTraceUrl() || !isLoggedIn || effectivePortalMode === 'b2b' || !['farmer', 'super_admin'].includes(user.role)) {
      setParcelsLoaded(false);
      setParcels(EMPTY_OLIVIA_PARCELS);
      setSelectedParcel(null);
      return;
    }
    let cancelled = false;
    setParcelError('');
    import('./services/db').then(async ({ fetchParcels, fetchSettings }) => {
      try {
        const rows = await fetchParcels();
        if (cancelled) return;
        setParcels(rows);
        setSelectedParcel(rows[0] ?? null);
        setParcelsLoaded(true);
      } catch (err) {
        console.warn('[parcels] failed', err);
        if (!cancelled) { setParcelsLoaded(true); setParcelError('Kunne ikke hente gårdsdata. Last siden på nytt eller kontroller tilgangen til Olivia OS.'); }
      }

      fetchSettings().then(settings => {
        if (cancelled || !settings?.language) return;
        setLanguage(settings.language as Language);
      }).catch(err => console.warn('[settings] failed', err));
    }).catch(err => console.warn('[data] failed', err));
    return () => { cancelled = true; };
  }, [showPublicSite, isLoggedIn, effectivePortalMode, user.id, user.role]);

  const handleParcelSave = async (parcel: Parcel) => {
    const { upsertParcel } = await import('./services/db');
    await upsertParcel(parcel);
    const index = parcels.findIndex(p => p.id === parcel.id);
    if (index !== -1) {
      const newParcels = [...parcels];
      newParcels[index] = parcel;
      setParcels(newParcels);
    } else setParcels([...parcels, parcel]);
  };

  const handleParcelDelete = async (parcelId: string) => {
    const { deleteParcel } = await import('./services/db');
    await deleteParcel(parcelId);
    const remainingParcels = parcels.filter(p => p.id !== parcelId);
    setParcels(remainingParcels);
    if (selectedParcel?.id === parcelId) setSelectedParcel(remainingParcels[0] ?? null);
  };

  useEffect(()=>{
    if(isTraceUrl()||!isLoggedIn)return;
    let cancelled=false;
    setWeatherData(null);
    (async()=>{
      try{
        const {fetchSettings}=await import('./services/db');
        const point=parcelWeatherCoords(selectedParcel)??resolveFarmWeatherLocation(await fetchSettings().catch(()=>null)).coords;
        if(cancelled)return;
        const res=await fetch(`/api/weather/open-meteo?endpoint=forecast&latitude=${point.lat}&longitude=${point.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day&hourly=temperature_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,et0_fao_evapotranspiration,sunrise,sunset&timezone=Europe%2FMadrid`);
        if(!res.ok)throw new Error('Værdata kunne ikke hentes');
        const data=await res.json();
        if(!cancelled&&Number.isFinite(data?.current?.temperature_2m))setWeatherData(data);
      }catch(err){if(!cancelled)console.warn('Weather fetch error:',err);}
    })();
    return ()=>{cancelled=true;};
  },[selectedParcel,isLoggedIn]);

  useEffect(() => {
    if (isTraceUrl()) return;
    let cancelled = false;
    const applySession = (result: Awaited<ReturnType<typeof getCurrentSession>>) => {
      if (cancelled) return;
      setAuthReady(true);
      if (result) {
        setUser(result.user); setIsAdmin(result.isAdmin); setIsLoggedIn(true); setShowLogin(false);
        const internal=['farmer','super_admin'].includes(result.user.role);
        if(isStandaloneApp()&&internal&&currentPath()!=='/olivia'&&currentPath()!=='/app'){
          window.history.replaceState({},'',OLIVIA_OS_PATH);
          navigationRef.current='dashboard';
          setPostLoginTab('dashboard');
          setPortalMode('olivia');
          setActiveTab('dashboard');
          setShowPublicSite(false);
        } else if (isPortalUrl()) {
          activateTab(navigationRef.current, result.user);
        }
      } else {
        setIsLoggedIn(false); setIsAdmin(false); setUser(OLIVIA_FALLBACK_USER);
        setParcels(EMPTY_OLIVIA_PARCELS); setSelectedParcel(null);
        if (isPortalUrl()) setShowLogin(true);
      }
    };
    if (!isRecoveryUrl()) getCurrentSession().then(applySession).catch(error => {
      console.warn('[auth] session failed', error);
      if (!cancelled) setAuthReady(true);
    });
    else setAuthReady(true);
    const unsubscribe = onAuthChange(applySession,
      () => { if (!cancelled) setIsPasswordRecovery(true); });
    return () => { cancelled = true; unsubscribe(); };
  }, []);

  const handleLoginSuccess = (storedUser: StoredUser, admin: boolean) => {
    setUser(storedUser); setIsAdmin(admin); setIsLoggedIn(true); setAuthReady(true);
    activateTab(navigationRef.current, storedUser); setShowLogin(false);
  };

  const handleLogout = async () => {
    if(!guardInvestmentNavigation())return;
    const release=fieldSessionGate.beginLogout();
    if(!release){window.alert('Feltlagring eller synkronisering pågår. Prøv utlogging etter at den er avsluttet.');return;}
    try{
      if(effectivePortalMode==='olivia'){
        let pending:number|null=null,unassigned:number|null=null;
        try{const {fieldQueueStatus}=await import('./services/fieldOfflineQueue');const status=await fieldQueueStatus();pending=status.pending;unassigned=status.unassigned;}catch{}
        const warning=fieldLogoutMessage(pending,unassigned);
        if(warning&&!window.confirm(warning))return;
      }
      await authSignOut(); setIsLoggedIn(false); setIsAdmin(false); setUser(OLIVIA_FALLBACK_USER); setParcels(EMPTY_OLIVIA_PARCELS); setSelectedParcel(null); setActiveTab('dashboard');
    }finally{release();}
  };
  const updateLanguage = (newLang: Language) => { setLanguage(newLang); };
  const openLogin = (mode: 'login' | 'register' = 'login', targetTab = 'dashboard') => { setShowPublicSite(false); const targetPath = pathForTargetTab(targetTab); if (typeof window !== 'undefined' && window.location.pathname !== targetPath) window.history.pushState({}, '', targetPath); navigationRef.current = targetTab; setPostLoginTab(targetTab); setPortalMode(targetTab === 'b2b_portal' ? 'b2b' : 'olivia'); setLoginDefaultMode(mode); setShowLogin(true); };
  const openApp = (mode: 'login' | 'register' = 'login', targetTab = 'dashboard') => { setShowPublicSite(false); const targetPath = pathForTargetTab(targetTab); if (typeof window !== 'undefined' && window.location.pathname !== targetPath) window.history.pushState({}, '', targetPath); navigationRef.current = targetTab; setPostLoginTab(targetTab); setPortalMode(targetTab === 'b2b_portal' ? 'b2b' : 'olivia'); if (isLoggedIn) { activateTab(targetTab); return; } openLogin(mode, targetTab); };

  if (isTraceUrl()) return <Suspense fallback={<div className="min-h-screen bg-[#060807] p-8 text-slate-300">Laster DonaAnna sporbarhet...</div>}><PublicTracePage slug={getTraceSlug()} /></Suspense>;
  if (isPasswordRecovery) return <ResetPasswordPage onDone={() => setIsPasswordRecovery(false)} />;
  if (showPublicSite) return <><LandingPage onLogin={() => openApp('login', 'b2b_portal')} onAdminLogin={() => openApp('login', 'dashboard')} onRegister={() => openApp('register', 'b2b_portal')} />{!showLogin && <PublicMobileLoginDock onLogin={() => openApp('login', 'b2b_portal')} onAdminLogin={() => openApp('login', 'dashboard')} />}{showLogin && <LoginModal portalContext={postLoginTab === 'b2b_portal' ? 'b2b' : 'olivia'} defaultMode={loginDefaultMode} allowRegister={postLoginTab === 'b2b_portal'} onClose={() => setShowLogin(false)} onLogin={handleLoginSuccess} />}</>;
  if (!authReady) return <div className="min-h-screen bg-[#060807] p-8 text-white">Kontrollerer innlogging...</div>;
  if (!isLoggedIn) return <><LandingPage onLogin={() => openLogin('login', 'b2b_portal')} onAdminLogin={() => openLogin('login', 'dashboard')} onRegister={() => openLogin('register', 'b2b_portal')} />{!showLogin && <PublicMobileLoginDock onLogin={() => openLogin('login', 'b2b_portal')} onAdminLogin={() => openLogin('login', 'dashboard')} />}{showLogin && <LoginModal portalContext={postLoginTab === 'b2b_portal' ? 'b2b' : 'olivia'} defaultMode={loginDefaultMode} allowRegister={postLoginTab === 'b2b_portal'} onClose={() => setShowLogin(false)} onLogin={handleLoginSuccess} />}</>;

  const parcelCoords = parcelWeatherCoords(selectedParcel) ?? coords;
  const renderContent = () => {
    if (effectivePortalMode === 'b2b' || !['farmer', 'super_admin'].includes(user.role)) {
      return activeTab === 'settings' ? <SettingsView language={language} onLanguageChange={updateLanguage} /> : <CommerceHub user={user} mode="customer" />;
    }
    if (isAdmin && activeTab === 'admin') return <AdminDashboard />;
    switch (activeTab) {
      case 'farm_overview': return <FarmOverview language={language} weatherData={weatherData} locationName={(parcelWeatherCoords(selectedParcel)?selectedParcel?.name:locationName)||locationName} parcels={parcels} onNavigate={handleDailyNavigate} />;
      case 'dashboard':
      case 'dona_anna_daily': return <ModuleErrorBoundary title="Olivia Daily kunne ikke vises" onRetry={()=>activateTab('dashboard')}><DonaAnnaDailyDashboard onNavigate={handleDailyNavigate} onSeasonAction={handleSeasonExecutionAction} /></ModuleErrorBoundary>;
      case 'field_mode': return <FieldModeView parcels={parcels} onNavigate={handleDailyNavigate} />;
      case 'farm_journal': return <ModuleErrorBoundary title="Driftsjournalen kunne ikke vises" onRetry={()=>activateTab('farm_journal')}><FarmJournalView
        parcels={parcels}
        initialTab={pendingFarmJournalTab}
        initialParcelId={pendingFarmJournalParcelId}
        onInitialTabConsumed={()=>setPendingFarmJournalTab(undefined)}
        onInitialParcelConsumed={()=>setPendingFarmJournalParcelId(undefined)}
      /></ModuleErrorBoundary>;
      case 'farm_advisor': return <FarmAdvisorView />;
      case 'dashboard_classic': return <Dashboard language={language} weatherData={weatherData} locationName={(parcelWeatherCoords(selectedParcel)?selectedParcel?.name:locationName)||locationName} />;
      case 'consultant': return <FieldConsultantView />;
      case 'pruning': return <PruningAdvisorView />;
      case 'variety_library': return <VarietyReferenceLibraryView parcels={parcels} />;
      case 'property_documents': return <PropertyDocumentsView />;
      case 'caecv_documents': return <CaecvDocumentsView />;
      case 'map': return <FarmMap parcels={parcels} onParcelSave={handleParcelSave} onParcelDelete={handleParcelDelete} language={language} />;
      case 'weather': return <WeatherView initialData={weatherData} initialLocationName={selectedParcel?.name || ''} initialCoords={parcelCoords} language={language} parcels={parcels} selectedParcel={selectedParcel} onParcelSelect={setSelectedParcel} />;
      case 'climate_stats': return <ClimateDecisionStats />;
      case 'production': return <ProductionView
        parcels={parcels}
        language={language}
        initialHarvestPlanId={pendingHarvestPlanId}
        onHarvestPlanConsumed={() => setPendingHarvestPlanId(null)}
        initialBatchId={pendingProductionBatchId}
        onBatchContextConsumed={() => setPendingProductionBatchId(null)}
      />;
      case 'commerce': return <CommerceHub user={user} mode="backend" />;
      case 'b2b_portal': return <CommerceHub user={user} mode="customer" />;
      case 'economy': return <ProfitabilityPage language={language} parcels={parcels} />;
      case 'fleet': return <FleetView />;
      case 'irrigation': return <IrrigationView />;
      case 'irrigation_advisor': return <IrrigationAdvisorView />;
      case 'irrigation_log': return <IrrigationLogView />;
      case 'salinity': return <SalinityDashboard />;
      case 'zone_status': return <ZoneStatusMapView />;
      case 'harvest_planner': return <HarvestPlannerView
        onStartHarvest={startHarvestFromPlan}
        initialParcelId={pendingPlannerParcelId}
        initialPlanId={pendingPlannerPlanId}
        onContextConsumed={() => { setPendingPlannerParcelId(null); setPendingPlannerPlanId(null); }}
      />;
      case 'traceability_batches': return <TraceabilityBatchesView
        initialBatchId={pendingTraceBatchId}
        onContextConsumed={() => setPendingTraceBatchId(null)}
      />;
      case 'label_qr': return <LabelQrGeneratorView />;
      case 'professional_label': return <ProfessionalLabelTemplateView />;
      case 'print_labels': return <PrintLabelTemplatesView />;
      case 'sales_inventory': return <DonaAnnaSalesInventoryView />;
      case 'order_documents': return <DonaAnnaOrderDocumentsView />;
      case 'organic_certification': return <OrganicCertificationView />;
      case 'auto_tasks': return <AutoTasksView />;
      case 'season_report': return <SeasonReportView />;
      case 'field_observations': return <FieldObservationsView key={user.id} ownerId={user.id} parcels={parcels} />;
      case 'tasks': return <TasksView parcels={parcels} />;
      case 'iot': return <IoTDashboard />;
      case 'settings': return <SettingsView language={language} onLanguageChange={updateLanguage} showLegacyMediaCopy={user.role==='super_admin'} />;
      default: return <FarmOverview language={language} weatherData={weatherData} locationName={(parcelWeatherCoords(selectedParcel)?selectedParcel?.name:locationName)||locationName} parcels={parcels} onNavigate={handleDailyNavigate} />;
    }
  };

  return <Suspense fallback={<div className="min-h-screen bg-[#0a0a0b] p-8 text-slate-300">{effectivePortalMode === 'b2b' ? 'Laster B2B-portalen...' : 'Laster Olivia OS...'}</div>}><Layout user={user} activeTab={activeTab} portalMode={effectivePortalMode} onTabChange={target=>{if(guardInvestmentNavigation())activateTab(target)}} onLogout={handleLogout} language={language}><Suspense fallback={<div className="p-8 text-slate-400">Laster modul...</div>}>{parcelError && effectivePortalMode === 'olivia' && <div role="alert" className="mb-4 rounded-xl bg-amber-950 p-4 text-amber-200">{parcelError}</div>}{renderContent()}</Suspense></Layout></Suspense>;
};

export default App;
