import 'server-only';
import { db } from './supabase';
import type { Level } from './text';

export type Institution = {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  participating: boolean;
  withdrawn_at: string | null;
};

export type Building = {
  id: string;
  institution_id: string;
  slug: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  porter_phone: string | null;
};

export type Place = {
  id: string;
  building_id: string;
  code: string;
  name: string;
  location_hint?: string | null;
  floor: string;
  floor_order: number;
  kind: string;
  lat: number | null;
  lng: number | null;
  qr_status: string;
  level: Level;
  open_incident_id: string | null;
  last_report_at: string | null;
  notified_at: string | null;
  works_votes: number;
};

export type PlaceFull = Place & { building: Building; institution: Institution };

// Διατηρούμε τα παλιά QR και το ιστορικό τους εκτός του δημόσιου καταλόγου.
const LEGACY_DI_CODES = new Set([
  'EKPA-DI-ELV-A',
  'EKPA-DI-ELV-B',
  'EKPA-DI-RMP-1',
  'EKPA-DI-WC-0',
  'EKPA-DI-WC-1',
  'EKPA-DI-RM-A1',
  'EKPA-DI-LFT-1',
]);

export function isPubliclyListed(place: Place): boolean {
  return !LEGACY_DI_CODES.has(place.code);
}

// '*' ώστε νέες στήλες (π.χ. location_hint) να μη σπάνε τίποτα πριν τρέξει το SQL
const PLACE_FIELDS = '*';

export async function getInstitutions(): Promise<Institution[]> {
  const { data, error } = await db().from('institutions').select('*').order('short_name');
  if (error) throw error;
  return data as Institution[];
}

export async function getInstitution(slug: string) {
  const { data } = await db().from('institutions').select('*').eq('slug', slug).maybeSingle();
  return data as Institution | null;
}

export async function getBuildings(institutionId?: string): Promise<Building[]> {
  let q = db().from('buildings').select('*').order('name');
  if (institutionId) q = q.eq('institution_id', institutionId);
  const { data, error } = await q;
  if (error) throw error;
  return data as Building[];
}

export async function getBuilding(institutionId: string, slug: string) {
  const { data } = await db()
    .from('buildings')
    .select('*')
    .eq('institution_id', institutionId)
    .eq('slug', slug)
    .maybeSingle();
  return data as Building | null;
}

export async function getPlaces(buildingId?: string): Promise<Place[]> {
  let q = db().from('places').select(PLACE_FIELDS).order('floor_order').order('name');
  if (buildingId) q = q.eq('building_id', buildingId);
  const { data, error } = await q;
  if (error) throw error;
  return data as Place[];
}

/** Όλα τα σημεία με κτίριο και ίδρυμα (για χάρτη, λίστα, προσωπικό). */
export async function getAllPlacesFull(): Promise<PlaceFull[]> {
  const [insts, buildings, places] = await Promise.all([getInstitutions(), getBuildings(), getPlaces()]);
  const bById = new Map(buildings.map((b) => [b.id, b]));
  const iById = new Map(insts.map((i) => [i.id, i]));
  return places.map((p) => {
    const building = bById.get(p.building_id)!;
    return { ...p, building, institution: iById.get(building.institution_id)! };
  });
}

export async function getPlaceFull(code: string): Promise<PlaceFull | null> {
  const { data } = await db().from('places').select(PLACE_FIELDS).eq('code', code.toUpperCase()).maybeSingle();
  if (!data) return null;
  const place = data as Place;
  const { data: b } = await db().from('buildings').select('*').eq('id', place.building_id).single();
  const { data: i } = await db().from('institutions').select('*').eq('id', b!.institution_id).single();
  return { ...place, building: b as Building, institution: i as Institution };
}

export type Incident = {
  id: string;
  place_id: string;
  category: string;
  opened_at: string;
  closed_at: string | null;
  close_reason: string | null;
  internal_status: string;
  notified_at: string | null;
  first_action_at: string | null;
  resolved_at: string | null;
};

export async function getIncident(id: string) {
  const { data } = await db().from('incidents').select('*').eq('id', id).maybeSingle();
  return data as Incident | null;
}
