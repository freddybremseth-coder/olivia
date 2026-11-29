// Representative weather model point: arithmetic mean of the seven registered
// La Canya, Biar parcel coordinates (2026-11-29). Not a surveyed station position.
export const BIAR_FARM_COORDS = { lat: 38.625388, lon: -0.800291 } as const;
export const BIAR_FARM_NAME = 'Doña Anna · La Canya, Biar (Alicante)';
export const FARM_TIMEZONE = 'Europe/Madrid';

function numberOrNull(value: unknown): number | null {
  if(typeof value !== 'number' && typeof value !== 'string') return null;
  if(typeof value === 'string' && !value.trim()) return null;
  const n=Number(value);
  return Number.isFinite(n)?n:null;
}
export function parseWeatherCoords(lat:unknown,lon:unknown):{lat:number;lon:number}|null {
  const a=numberOrNull(lat), b=numberOrNull(lon);
  if(a===null||b===null||Math.abs(a)>90||Math.abs(b)>180||(a===0&&b===0))return null;
  return {lat:a,lon:b};
}
// Olivia is this Biar estate. Reject stale or accidentally swapped/out-of-area
// farm settings rather than presenting another location as Doña Anna.
export function localFarmCoords(lat:unknown,lon:unknown){
  const p=parseWeatherCoords(lat,lon);
  return p&&Math.abs(p.lat-BIAR_FARM_COORDS.lat)<=0.25&&Math.abs(p.lon-BIAR_FARM_COORDS.lon)<=0.25?p:null;
}
export function resolveFarmWeatherLocation(settings?:{farm_lat?:unknown;farm_lon?:unknown}|null){
  const configured=localFarmCoords(settings?.farm_lat,settings?.farm_lon);
  return {coords:configured??BIAR_FARM_COORDS,source:configured?'configured' as const:'parcel-reference' as const};
}
export function parcelWeatherCoords(parcel?:{lat?:unknown;lon?:unknown;coordinates?:unknown[][]}|null){
  return localFarmCoords(parcel?.lat,parcel?.lon)??localFarmCoords(parcel?.coordinates?.[0]?.[0],parcel?.coordinates?.[0]?.[1]);
}
