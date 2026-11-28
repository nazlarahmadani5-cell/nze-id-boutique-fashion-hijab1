import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair } from 'lucide-react';
import {
  BANGKA_DEFAULT_CENTER,
  NZE_STORE_LOCATION,
  calculateDistanceShipping,
  formatWktPoint,
  parsePolygonWkt,
} from '../lib/geo.ts';
import { formatRupiah } from '../lib/format.ts';
import type { CodSpot, DeliveryType, MarketZone } from '../types.ts';

interface CheckoutLeafletMapProps {
  deliveryType: DeliveryType;
  zones: MarketZone[];
  codSpots: CodSpot[];
  selectedZoneId: number | '';
  selectedSpotId: number | '';
  pinLat: number;
  pinLng: number;
  onPinMove: (lat: number, lng: number) => void;
  onSelectSpot: (spotId: number) => void;
}

function makePinIcon(color: string, label?: string) {
  return L.divIcon({
    className: 'nze-custom-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      ${
        label
          ? `<span style="background:#1C1917;color:#FAF8F5;font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;white-space:nowrap;margin-bottom:3px;box-shadow:0 2px 6px rgba(0,0,0,0.2);">${label}</span>`
          : ''
      }
      <span style="width:18px;height:18px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:block;"></span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function CheckoutLeafletMap({
  deliveryType,
  zones,
  codSpots,
  selectedZoneId,
  selectedSpotId,
  pinLat,
  pinLng,
  onPinMove,
  onSelectSpot,
}: CheckoutLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsNote, setGpsNote] = useState<string | null>(null);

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

  // Re-render layers cleanly whenever mode, zones, spots, or pin coordinates change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Draw Market Zone polygons
    zones.forEach((zone, idx) => {
      const coords =
        zone.boundary_coords && zone.boundary_coords.length >= 3
          ? zone.boundary_coords
          : parsePolygonWkt(zone.boundary_wkt);
      if (coords.length < 3) return;

      const isSelected = deliveryType === 'ONLINE_DELIVERY' && zone.zone_id === Number(selectedZoneId);
      const color = idx === 0 ? '#C26D53' : '#D97706';

      const poly = L.polygon(coords, {
        color,
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: isSelected ? 0.22 : 0.08,
        dashArray: isSelected ? undefined : '4 4',
      }).addTo(group);

      poly.bindTooltip(`${zone.zone_name} (${formatRupiah(zone.delivery_fee)})`, {
        sticky: true,
      });
    });

    // Click map handler in ONLINE_DELIVERY mode
    map.off('click');
    if (deliveryType === 'ONLINE_DELIVERY') {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPinMove(e.latlng.lat, e.latlng.lng);
      });

      const shipping = calculateDistanceShipping(pinLat, pinLng);

      // Store HQ marker
      const hqMarker = L.marker([NZE_STORE_LOCATION.lat, NZE_STORE_LOCATION.lng], {
        icon: makePinIcon('#1C1917', 'Toko NZE ID'),
      }).addTo(group);
      hqMarker.bindPopup(
        `<div style="font-size:12px;"><strong>${NZE_STORE_LOCATION.name}</strong><br/>Titik asal perhitungan jarak</div>`
      );

      // Geodesic dashed line between Store HQ and customer pin
      const line = L.polyline(
        [
          [NZE_STORE_LOCATION.lat, NZE_STORE_LOCATION.lng],
          [pinLat, pinLng],
        ],
        {
          color: '#C26D53',
          weight: 2.5,
          dashArray: '6 6',
          opacity: 0.85,
        }
      ).addTo(group);
      line.bindTooltip(`${shipping.distanceKm.toFixed(1)} km · ${formatRupiah(shipping.fee)}`, {
        sticky: true,
      });

      const marker = L.marker([pinLat, pinLng], {
        draggable: true,
        icon: makePinIcon('#E11D48', `${shipping.distanceKm.toFixed(1)} km (Geser)`),
      }).addTo(group);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onPinMove(pos.lat, pos.lng);
      });

      marker.bindPopup(
        `<div style="font-size:12px;"><strong>Titik Antar Pesanan</strong><br/>Jarak: ${shipping.distanceKm.toFixed(
          1
        )} km · Ongkir: ${formatRupiah(shipping.fee)}<br/>${formatWktPoint(pinLat, pinLng)}</div>`
      );
    } else if (deliveryType === 'COD') {
      codSpots.forEach((spot) => {
        const isSelected = spot.spot_id === Number(selectedSpotId);
        const marker = L.marker([spot.coord_x, spot.coord_y], {
          icon: makePinIcon(
            isSelected ? '#059669' : '#10B981',
            isSelected ? `✓ ${spot.spot_name}` : spot.spot_name
          ),
        }).addTo(group);

        marker.on('click', () => {
          onSelectSpot(spot.spot_id);
        });

        marker.bindPopup(
          `<div style="font-size:12px;">
            <strong>${spot.spot_name}</strong><br/>
            <span style="color:#059669;font-weight:600;">COD Gratis Ongkir (Rp 0)</span><br/>
            <span style="font-family:monospace;font-size:11px;">${spot.coord_x.toFixed(
              4
            )}, ${spot.coord_y.toFixed(4)}</span>
          </div>`
        );

        if (isSelected) {
          map.panTo([spot.coord_x, spot.coord_y], { animate: true });
        }
      });
    } else if (deliveryType === 'PICKUP_STORE') {
      const storeMarker = L.marker([NZE_STORE_LOCATION.lat, NZE_STORE_LOCATION.lng], {
        icon: makePinIcon('#1C1917', 'Butik NZE ID'),
      }).addTo(group);

      storeMarker
        .bindPopup(
          `<div style="font-size:12px;max-width:220px;">
            <strong>${NZE_STORE_LOCATION.name}</strong><br/>
            <span style="color:#D97706;">${NZE_STORE_LOCATION.subtitle}</span>
          </div>`
        )
        .openPopup();

      map.setView([NZE_STORE_LOCATION.lat, NZE_STORE_LOCATION.lng], 14, { animate: true });
    }
  }, [
    deliveryType,
    zones,
    codSpots,
    selectedZoneId,
    selectedSpotId,
    pinLat,
    pinLng,
    onPinMove,
    onSelectSpot,
  ]);

  const handleUseGps = () => {
    setGpsNote(null);
    if (!navigator.geolocation) {
      setGpsNote('Browser Anda tidak mendukung GPS. Geser pin merah di peta secara manual.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        onPinMove(lat, lng);
        mapRef.current?.setView([lat, lng], 14, { animate: true });
        setGpsNote(`GPS terdeteksi: ${formatWktPoint(lat, lng)}`);
        setGpsLoading(false);
      },
      () => {
        setGpsNote('Izin GPS tidak tersedia. Geser pin merah atau klik peta di Bangka.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[#57534E]">
          {deliveryType === 'ONLINE_DELIVERY' && (
            <span>Klik peta atau geser pin merah ke lokasi pengantaran Anda.</span>
          )}
          {deliveryType === 'COD' && (
            <span>Klik penanda hijau di peta untuk memilih titik pertemuan COD.</span>
          )}
          {deliveryType === 'PICKUP_STORE' && (
            <span>Lokasi pengambilan di Jln. Kampung Melayu, Pangkalpinang.</span>
          )}
        </div>

        {deliveryType === 'ONLINE_DELIVERY' && (
          <button
            type="button"
            onClick={handleUseGps}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E5E4] bg-white hover:border-[#C26D53] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#C26D53]" />
            <span>{gpsLoading ? 'Mendeteksi GPS...' : 'Gunakan Lokasi Saya (Live GPS)'}</span>
          </button>
        )}
      </div>

      <div className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FAF8F5]">
        <div ref={containerRef} className="w-full h-72" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono tabular-nums text-[#57534E] bg-[#FAF8F5] border border-[#E7E5E4] px-2.5 py-1 rounded-md">
          {deliveryType === 'ONLINE_DELIVERY'
            ? `Koordinat: ${formatWktPoint(pinLat, pinLng)}`
            : deliveryType === 'PICKUP_STORE'
            ? `Toko: ${formatWktPoint(NZE_STORE_LOCATION.lat, NZE_STORE_LOCATION.lng)}`
            : `Titik COD aktif: ${codSpots.length} lokasi`}
        </span>
        {gpsNote && <span className="text-[#C26D53] font-medium">{gpsNote}</span>}
      </div>
    </div>
  );
}
