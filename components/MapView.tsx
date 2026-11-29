'use client';

import { useEffect, useRef } from 'react';
import type * as Leaflet from 'leaflet';
import { LEVELS } from '@/lib/text';
import 'leaflet/dist/leaflet.css';

export type MapPoint = {
  id: string;
  code: string;
  name: string;
  floor: string;
  building: string;
  institution: string;
  level: 0 | 1 | 2;
  lat: number;
  lng: number;
};

type Pin = {
  marker: Leaflet.Marker;
  control: HTMLButtonElement;
  symbol: HTMLSpanElement;
  title: HTMLElement;
  context: HTMLParagraphElement;
  status: HTMLParagraphElement;
  link: HTMLAnchorElement;
};

function createPin(L: typeof Leaflet, map: Leaflet.Map, p: MapPoint): Pin {
  const control = document.createElement('button');
  control.type = 'button';
  control.setAttribute('aria-expanded', 'false');
  const symbol = document.createElement('span');
  symbol.setAttribute('aria-hidden', 'true');
  control.append(symbol);
  L.DomEvent.disableClickPropagation(control);

  const icon = L.divIcon({ className: '', html: control, iconSize: [34, 34], iconAnchor: [17, 17] });
  const marker = L.marker([p.lat, p.lng], { icon, keyboard: false });
  const panel = document.createElement('div');
  panel.className = 'map-point-popup';
  const title = document.createElement('strong');
  const context = document.createElement('p');
  const status = document.createElement('p');
  const link = document.createElement('a');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Κλείσιμο';
  panel.append(title, context, status, link, close);
  marker.bindPopup(panel, { closeButton: false, closeOnEscapeKey: false, offset: [0, -17] });
  // Το εγγενές κουμπί μετατρέπει ήδη Enter/Space σε click.
  marker.off('keypress');
  marker.on('popupopen', () => control.setAttribute('aria-expanded', 'true'));
  marker.on('popupclose', () => control.setAttribute('aria-expanded', 'false'));

  function closeAndRestoreFocus() {
    marker.closePopup();
    control.focus({ preventScroll: true });
  }
  function dismissOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !marker.isPopupOpen()) return;
    event.preventDefault();
    event.stopPropagation();
    closeAndRestoreFocus();
  }
  close.addEventListener('click', closeAndRestoreFocus);
  panel.addEventListener('keydown', dismissOnEscape);
  control.addEventListener('keydown', dismissOnEscape);
  control.addEventListener('focus', () => {
    map.panInside(marker.getLatLng(), { padding: [24, 24], animate: false });
  });
  control.addEventListener('click', (event) => {
    marker.togglePopup();
    if (event.detail === 0 && marker.isPopupOpen()) link.focus({ preventScroll: true });
  });

  return { marker, control, symbol, title, context, status, link };
}

function updatePin(pin: Pin, p: MapPoint) {
  const { label, icon } = LEVELS[p.level];
  pin.control.className = `pin pin-${p.level}`;
  pin.control.setAttribute('aria-label', `${p.name}, ${p.floor}, ${p.building}, ${p.institution}. ${label}`);
  pin.symbol.textContent = icon;
  pin.title.textContent = p.name;
  pin.context.textContent = `${p.floor} · ${p.building} · ${p.institution}`;
  pin.status.textContent = label;
  pin.link.href = `/p/${encodeURIComponent(p.code)}`;
  pin.link.textContent = `Σελίδα σημείου: ${p.name}`;
  if (!pin.marker.getLatLng().equals([p.lat, p.lng], 0)) pin.marker.setLatLng([p.lat, p.lng]);
  pin.marker.setZIndexOffset(p.level * 1000);
}

export function MapView({ points, maxFitZoom }: { points: MapPoint[]; maxFitZoom: number }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const pinsRef = useRef(new Map<string, Pin>());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !boxRef.current) return;
      if (!mapRef.current) {
        const map = L.map(boxRef.current, {
          scrollWheelZoom: false,
          keyboard: true,
          zoomControl: false,
          attributionControl: false,
        });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }).addTo(map);
        L.control.attribution().addTo(map);
        L.control.zoom({ zoomInTitle: 'Μεγέθυνση', zoomOutTitle: 'Σμίκρυνση' }).addTo(map);
        // Το κάδρο ορίζεται μόνο στην αρχή, χωρίς μετακίνηση σε ζωντανές ενημερώσεις.
        if (points.length > 0) {
          const bounds = L.latLngBounds(points.map(({ lat, lng }) => [lat, lng] as Leaflet.LatLngTuple));
          map.fitBounds(bounds, { padding: [40, 40], maxZoom: maxFitZoom });
        } else {
          map.setView([37.98, 23.75], 13);
        }
        mapRef.current = map;
      }
      const map = mapRef.current;
      const pins = pinsRef.current;
      const ids = new Set(points.map((p) => p.id));
      for (const [id, pin] of pins) {
        if (ids.has(id)) continue;
        pin.marker.remove();
        pins.delete(id);
      }
      // Διατηρούμε τα στοιχεία και τη σειρά Tab όταν αλλάζει η κατάσταση.
      for (const p of [...points].sort((a, b) => b.level - a.level)) {
        const existing = pins.get(p.id);
        const pin = existing ?? createPin(L, map, p);
        updatePin(pin, p);
        if (!existing) {
          pin.marker.addTo(map);
          pins.set(p.id, pin);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [points, maxFitZoom]);

  useEffect(
    () => () => {
      mapRef.current?.remove();
      mapRef.current = null;
      pinsRef.current.clear();
    },
    [],
  );

  return (
    <div
      ref={boxRef}
      className="map-box"
      role="region"
      aria-label="Χάρτης σημείων. Τα ίδια σημεία υπάρχουν και στη Λίστα."
    />
  );
}
