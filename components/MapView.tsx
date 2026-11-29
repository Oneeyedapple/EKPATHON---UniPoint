'use client';

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

export type MapPoint = {
  id: string;
  code: string;
  name: string;
  building: string;
  institution: string;
  level: 0 | 1 | 2;
  lat: number;
  lng: number;
};

const LEVEL = ['χωρίς αναφερόμενο πρόβλημα', 'αναφέρθηκε πρόβλημα', 'πολλές αναφορές προβλήματος'];
const ICON = ['✓', '!', '✕'];

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function MapView({ points, maxFitZoom }: { points: MapPoint[]; maxFitZoom: number }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const layerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const fittedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !boxRef.current) return;
      if (!mapRef.current) {
        const map = L.map(boxRef.current, { scrollWheelZoom: false, keyboard: true });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }).addTo(map);
        mapRef.current = map;
        layerRef.current = L.layerGroup().addTo(map);
      }
      const map = mapRef.current!;
      const layer = layerRef.current!;
      layer.clearLayers();
      // Πρώτα τα προβλήματα, ώστε να έρχονται πρώτα και στη σειρά του Tab
      const sorted = [...points].sort((a, b) => b.level - a.level);
      for (const p of sorted) {
        const label = `${p.name}, ${p.building}: ${LEVEL[p.level]}`;
        const icon = L.divIcon({
          className: '',
          html: `<span class="pin pin-${p.level}" aria-hidden="true">${ICON[p.level]}</span>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        });
        const marker = L.marker([p.lat, p.lng], {
          icon,
          keyboard: true,
          title: label,
          alt: label,
          zIndexOffset: p.level * 1000, // τα προβλήματα πάντα πάνω από τα πράσινα
        });
        marker.bindPopup(
          `<strong>${esc(p.name)}</strong><br>${esc(p.building)} · ${esc(p.institution)}<br>${esc(
            LEVEL[p.level][0].toUpperCase() + LEVEL[p.level].slice(1),
          )}<br><a href="/p/${encodeURIComponent(p.code)}">Σελίδα σημείου</a>`,
        );
        marker.addTo(layer);
        const el = marker.getElement();
        if (el) {
          el.setAttribute('role', 'button');
          el.setAttribute('aria-label', label);
        }
      }
      // Το κάδρο ορίζεται μόνο την πρώτη φορά, ώστε οι ζωντανές ενημερώσεις να μη μετακινούν τον χάρτη
      if (!fittedRef.current) {
        fittedRef.current = true;
        if (points.length > 0) {
          const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
          map.fitBounds(bounds, { padding: [40, 40], maxZoom: maxFitZoom });
        } else {
          map.setView([37.98, 23.75], 13);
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
