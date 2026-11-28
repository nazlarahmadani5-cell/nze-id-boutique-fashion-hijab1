import { useEffect, useRef, useState, type FormEvent } from 'react';
import L from 'leaflet';
import { MapPin, Plus, Store, X } from 'lucide-react';
import {
  BANGKA_DEFAULT_CENTER,
  NZE_STORE_LOCATION,
  parsePolygonWkt,
} from '../lib/geo.ts';
import { formatRupiah } from '../lib/format.ts';
import { apiRequest } from '../lib/api.ts';
import type { CodSpot, Competitor, SpatialOverview } from '../types.ts';

interface AdminIntelligenceMapProps {
  spatial: SpatialOverview;
  onSpotAdded: (spot: CodSpot) => void;
  onCompetitorAdded: (comp: Competitor) => void;
  notify: (text: string, tone?: 'success' | 'error') => void;
}

type MapMode = 'browse' | 'add_cod' | 'add_competitor';

function makeMarkerIcon(color: string, shortLabel: string) {
  return L.divIcon({
    className: 'nze-admin-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <span style="background:#1C1917;color:#FAF8F5;font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;white-space:nowrap;margin-bottom:3px;box-shadow:0 2px 6px rgba(0,0,0,0.2);">${shortLabel}</span>
      <span style="width:16px;height:16px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:block;"></span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function AdminIntelligenceMap({
  spatial,
  onSpotAdded,
  onCompetitorAdded,
  notify,
}: AdminIntelligenceMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [showZones, setShowZones] = useState(true);
  const [showCustomers, setShowCustomers] = useState(true);
  const [showCodSpots, setShowCodSpots] = useState(true);
  const [showCompetitors, setShowCompetitors] = useState(true);

  const [mode, setMode] = useState<MapMode>('browse');
  const [draftCoord, setDraftCoord] = useState<{ lat: number; lng: number } | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftZoneId, setDraftZoneId] = useState<number | ''>(
    spatial.zones[0]?.zone_id ?? ''
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: BANGKA_DEFAULT_CENTER,
      zoom: 11,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // 1. Market Zones
    if (showZones) {
      spatial.zones.forEach((zone, idx) => {
        const coords =
          zone.boundary_coords && zone.boundary_coords.length >= 3
            ? zone.boundary_coords
            : parsePolygonWkt(zone.boundary_wkt);
        if (coords.length < 3) return;
        const color = idx === 0 ? '#C26D53' : '#D97706';
        const poly = L.polygon(coords, {
          color,
          weight: 2,
          fillColor: color,
          fillOpacity: 0.14,
        }).addTo(group);

        poly.bindPopup(
          `<div style="font-size:12px;">
            <strong>${zone.zone_name}</strong><br/>
            Ongkir: <strong>${formatRupiah(zone.delivery_fee)}</strong>
          </div>`
        );
      });
    }

    // Store marker always helpful as reference
    L.marker([NZE_STORE_LOCATION.lat, NZE_STORE_LOCATION.lng], {
      icon: makeMarkerIcon('#1C1917', 'Butik NZE ID'),
    })
      .addTo(group)
      .bindPopup(
        `<div style="font-size:12px;"><strong>${NZE_STORE_LOCATION.name}</strong><br/>${NZE_STORE_LOCATION.subtitle}</div>`
      );

    // 2. Customer Locations (Blue)
    if (showCustomers) {
      spatial.customers
        .filter((c) => c.coord_x !== 0 || c.coord_y !== 0)
        .forEach((c) => {
          L.marker([c.coord_x, c.coord_y], {
            icon: makeMarkerIcon('#2563EB', c.full_name),
          })
            .addTo(group)
            .bindPopup(
              `<div style="font-size:12px;">
                <strong>Pelanggan: ${c.full_name}</strong><br/>
                ${c.address_detail}<br/>
                <span style="font-family:monospace;">(${c.coord_x.toFixed(4)}, ${c.coord_y.toFixed(4)})</span>
              </div>`
            );
        });
    }

    // 3. COD Spots (Green)
    if (showCodSpots) {
      spatial.cod_spots.forEach((spot) => {
        L.marker([spot.coord_x, spot.coord_y], {
          icon: makeMarkerIcon('#059669', spot.spot_name.replace('Point COD ', '')),
        })
          .addTo(group)
          .bindPopup(
            `<div style="font-size:12px;">
              <strong>${spot.spot_name}</strong><br/>
              Status: <strong style="color:#059669;">${spot.status}</strong><br/>
              <span style="font-family:monospace;">(${spot.coord_x.toFixed(4)}, ${spot.coord_y.toFixed(4)})</span>
            </div>`
          );
      });
    }

    // 4. Competitors (Rose/Orange)
    if (showCompetitors) {
      spatial.competitors.forEach((comp) => {
        L.marker([comp.coord_x, comp.coord_y], {
          icon: makeMarkerIcon('#E11D48', comp.store_name),
        })
          .addTo(group)
          .bindPopup(
            `<div style="font-size:12px;">
              <strong>Kompetitor: ${comp.store_name}</strong><br/>
              Zona: ${comp.zone_name || 'Belum dikaitkan'}<br/>
              <span style="font-family:monospace;">(${comp.coord_x.toFixed(4)}, ${comp.coord_y.toFixed(4)})</span>
            </div>`
          );
      });
    }

    // 5. Draft pin if adding
    if (draftCoord && mode !== 'browse') {
      L.marker([draftCoord.lat, draftCoord.lng], {
        icon: makeMarkerIcon(
          mode === 'add_cod' ? '#059669' : '#E11D48',
          mode === 'add_cod' ? 'Titik COD Baru' : 'Kompetitor Baru'
        ),
      }).addTo(group);
    }

    map.off('click');
    if (mode !== 'browse') {
      map.on('click', (e: L.LeafletMouseEvent) => {
        setDraftCoord({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
    }
  }, [spatial, showZones, showCustomers, showCodSpots, showCompetitors, mode, draftCoord]);

  const handleSaveMarker = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftCoord || !draftName.trim()) return;
    setSubmitting(true);
    try {
      if (mode === 'add_cod') {
        const res = await apiRequest<{ spot: CodSpot }>('/api/spatial/cod-spots', {
          method: 'POST',
          body: JSON.stringify({
            spot_name: draftName.trim(),
            coord_x: draftCoord.lat,
            coord_y: draftCoord.lng,
            status: 'ACTIVE',
          }),
        });
        onSpotAdded(res.spot);
        notify(`Titik COD "${res.spot.spot_name}" berhasil ditambahkan ke peta.`);
      } else if (mode === 'add_competitor') {
        const res = await apiRequest<{ competitor: Competitor }>('/api/spatial/competitors', {
          method: 'POST',
          body: JSON.stringify({
            store_name: draftName.trim(),
            coord_x: draftCoord.lat,
            coord_y: draftCoord.lng,
            zone_id: draftZoneId ? Number(draftZoneId) : null,
          }),
        });
        onCompetitorAdded(res.competitor);
        notify(`Kompetitor "${res.competitor.store_name}" berhasil dipetakan.`);
      }
      setDraftCoord(null);
      setDraftName('');
      setMode('browse');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar: Layer Checkboxes & Add Mode Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-[#E7E5E4]">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#1C1917]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showZones}
              onChange={(e) => setShowZones(e.target.checked)}
              className="accent-[#C26D53]"
            />
            <span className="w-2.5 h-2.5 rounded-sm bg-[#C26D53]" />
            <span>Market Zones ({spatial.zones.length})</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showCustomers}
              onChange={(e) => setShowCustomers(e.target.checked)}
              className="accent-[#2563EB]"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
            <span>Pelanggan ({spatial.customers.length})</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showCodSpots}
              onChange={(e) => setShowCodSpots(e.target.checked)}
              className="accent-[#059669]"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
            <span>Titik COD ({spatial.cod_spots.length})</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showCompetitors}
              onChange={(e) => setShowCompetitors(e.target.checked)}
              className="accent-[#E11D48]"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#E11D48]" />
            <span>Kompetitor ({spatial.competitors.length})</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'add_cod' ? 'browse' : 'add_cod');
              setDraftCoord(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'add_cod'
                ? 'bg-[#059669] border-[#059669] text-white'
                : 'bg-white border-[#E7E5E4] text-[#1C1917] hover:border-[#059669]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>+ Tambah Titik COD</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'add_competitor' ? 'browse' : 'add_competitor');
              setDraftCoord(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'add_competitor'
                ? 'bg-[#E11D48] border-[#E11D48] text-white'
                : 'bg-white border-[#E7E5E4] text-[#1C1917] hover:border-[#E11D48]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>+ Tambah Kompetitor</span>
          </button>
        </div>
      </div>

      {mode !== 'browse' && (
        <div className="p-3.5 rounded-lg border border-[#C26D53]/40 bg-[#C26D53]/5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="text-xs text-[#1C1917]">
            <strong>
              {mode === 'add_cod' ? 'Mode Tambah Titik COD:' : 'Mode Tambah Kompetitor:'}
            </strong>{' '}
            Klik di mana saja pada peta Pangkalpinang–Sungailiat untuk menetapkan koordinat.
          </div>
          <button
            type="button"
            onClick={() => {
              setMode('browse');
              setDraftCoord(null);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] self-start cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Tutup Mode Tambah</span>
          </button>
        </div>
      )}

      {/* Map Container */}
      <div className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FAF8F5]">
        <div ref={containerRef} className="w-full h-[460px]" />
      </div>

      {/* Inline form when coordinate clicked */}
      {draftCoord && mode !== 'browse' && (
        <form
          onSubmit={handleSaveMarker}
          className="p-4 rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              {mode === 'add_cod' ? 'Nama Titik COD Baru' : 'Nama Toko Kompetitor'}
            </label>
            <input
              type="text"
              required
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder={
                mode === 'add_cod' ? 'Contoh: Point COD Transmart Pangkalpinang' : 'Contoh: Galeri Hijab C'
              }
              className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-white text-sm focus:outline-none focus:border-[#C26D53]"
            />
          </div>

          {mode === 'add_competitor' && (
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Zona Pasar
              </label>
              <select
                value={draftZoneId}
                onChange={(e) => setDraftZoneId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-white text-sm"
              >
                <option value="">Luar Zona</option>
                {spatial.zones.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>
                    {z.zone_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={mode === 'add_competitor' ? 'md:col-span-3' : 'md:col-span-5'}>
            <label className="block text-xs font-medium text-[#57534E] mb-1">
              Koordinat Terpilih (Lat, Lng)
            </label>
            <div className="px-3 py-2 rounded-lg border border-[#E7E5E4] bg-white text-xs font-mono tabular-nums text-[#1C1917]">
              {draftCoord.lat.toFixed(5)}, {draftCoord.lng.toFixed(5)}
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 px-4 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
