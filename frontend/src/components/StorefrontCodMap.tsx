import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { BANGKA_DEFAULT_CENTER, NZE_STORE_LOCATION } from '../lib/geo.ts';
import type { CodSpot } from '../types.ts';

function makeMarkerIcon(color: string, label: string) {
  return L.divIcon({
    className: 'nze-public-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <span style="background:#1C1917;color:#FAF8F5;font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;white-space:nowrap;margin-bottom:3px;box-shadow:0 2px 6px rgba(0,0,0,0.2);">${label}</span>
      <span style="width:16px;height:16px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:block;"></span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function StorefrontCodMap({ codSpots }: { codSpots: CodSpot[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: BANGKA_DEFAULT_CENTER,
      zoom: 11,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    L.marker([NZE_STORE_LOCATION.lat, NZE_STORE_LOCATION.lng], {
      icon: makeMarkerIcon('#1C1917', 'Butik NZE ID'),
    })
      .addTo(group)
      .bindPopup(
        `<div style="font-size:12px;"><strong>${NZE_STORE_LOCATION.name}</strong><br/>Pusat Pengiriman Pangkalpinang</div>`
      );

    codSpots.forEach((spot) => {
      L.marker([spot.coord_x, spot.coord_y], {
        icon: makeMarkerIcon('#059669', spot.spot_name.replace('Point COD ', '')),
      })
        .addTo(group)
        .bindPopup(
          `<div style="font-size:12px;"><strong>${spot.spot_name}</strong><br/><span style="color:#059669;font-weight:600;">COD Gratis Ongkir (Rp 0)</span></div>`
        );
    });
  }, [codSpots]);

  return (
    <div className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FAF8F5]">
      <div ref={containerRef} className="w-full h-64 sm:h-72" />
    </div>
  );
}
