import React from 'react';
import { CalendarDays, Camera, ClipboardCheck, CloudRain, Droplets, MapPin, Wheat, FileText } from 'lucide-react';

const actions = [
  { title: 'Feltbilde / observasjon', detail: 'Tre, jord eller skade', tab: 'field_observations', icon: Camera },
  { title: 'Høsting / veiing', detail: 'Faktisk innhøsting', tab: 'production', icon: Wheat },
  { title: 'Høsteplan', detail: 'Plan per parsell', tab: 'harvest_planner', icon: CalendarDays },
  { title: 'Registrer regn', detail: 'Manuell måling', tab: 'farm_journal:rain', icon: CloudRain },
  { title: 'Utført arbeid', detail: 'Bekreft i årshjulet', tab: 'farm_journal:yearwheel', icon: ClipboardCheck },
  { title: 'Dokument / melding', detail: 'Kilde til driftsjournal', tab: 'farm_journal:inbox', icon: FileText },
  { title: 'Vanningslogg', detail: 'Kun faktisk vanning', tab: 'irrigation_log', icon: Droplets },
  { title: 'Feltmodus', detail: 'GPS, soner og tregrupper', tab: 'field_mode', icon: MapPin },
] as const;

export default function FarmQuickActions({onNavigate}: {onNavigate?: (tab: string) => void}) {
  if (!onNavigate) return null;
  return <section aria-label="Hurtigregistrering" className="rounded-3xl border border-white/10 bg-white/[0.025] p-4 sm:p-6">
    <h3 className="text-lg font-black text-white">Registrer og planlegg</h3>
    <p className="mt-1 text-xs text-slate-400">Gå rett til riktig arbeidsflate. Ingenting lagres før du bekrefter registreringen der.</p>
    <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
      {actions.map(({title,detail,tab,icon:Icon}) => <button key={tab} type="button" onClick={()=>onNavigate(tab)} className="flex min-h-[76px] items-start gap-2 rounded-xl border border-white/10 bg-black/20 p-3 text-left hover:border-[#d9b657]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#d9b657]">
        <Icon size={18} className="mt-0.5 shrink-0 text-[#d9b657]" />
        <span className="min-w-0"><span className="block break-words text-sm font-bold text-white">{title}</span><span className="mt-1 block text-xs text-slate-400">{detail}</span></span>
      </button>)}
    </div>
  </section>;
}
