import type { MarketZone } from '../types.ts';

export const NZE_STORE_LOCATION = {
  name: 'Butik NZE ID — Jln. Kampung Melayu',
  subtitle: 'Pusat Pengiriman Pangkalpinang (Renovasi toko, layanan online & COD aktif)',
  lat: -2.1315,
  lng: 106.113,
};

export const BANGKA_DEFAULT_CENTER: [number, number] = [-2.005, 106.105];

export interface DistanceShippingTier {
  distanceKm: number;
  fee: number;
  tierLabel: string;
}

/**
 * Computes straight-line distance in kilometers between two WGS84 coordinates using Haversine.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Tiered distance-based shipping pricing from NZE ID Store HQ (-2.1315, 106.1130):
 * - <= 3 km: Rp 5.000
 * - 3 km - 10 km: Rp 10.000
 * - 10 km - 25 km: Rp 15.000
 * - > 25 km: Rp 25.000
 */
export function calculateDistanceShipping(lat: number, lng: number): DistanceShippingTier {
  const distanceKm = calculateHaversineDistanceKm(
    NZE_STORE_LOCATION.lat,
    NZE_STORE_LOCATION.lng,
    lat,
    lng
  );

  if (distanceKm <= 3) {
    return {
      distanceKm,
      fee: 5000,
      tierLabel: 'Zona Pusat Kota Pangkalpinang',
    };
  }
  if (distanceKm <= 10) {
    return {
      distanceKm,
      fee: 10000,
      tierLabel: 'Zona Outer Pangkalpinang',
    };
  }
  if (distanceKm <= 25) {
    return {
      distanceKm,
      fee: 15000,
      tierLabel: 'Zona Jalur Sungailiat / UBB Balunijuk',
    };
  }
  return {
    distanceKm,
    fee: 25000,
    tierLabel: 'Zona Jarak Jauh / Khusus',
  };
}

export function parsePolygonWkt(wkt: string): Array<[number, number]> {
  const match = wkt.match(/POLYGON\s*\(\((.+)\)\)/i);
  if (!match) return [];
  return match[1]
    .split(',')
    .map((pair) => {
      const parts = pair.trim().split(/\s+/).map(Number);
      if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
        return [parts[0], parts[1]] as [number, number];
      }
      return null;
    })
    .filter((pt): pt is [number, number] => pt !== null);
}

/**
 * Ray-casting algorithm to determine if a [lat, lng] coordinate lies inside a polygon.
 */
export function isPointInPolygon(
  lat: number,
  lng: number,
  polygon: Array<[number, number]>
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];

    const intersect =
      yi > lng !== yj > lng && lat < ((xj - xi) * (lng - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function detectZoneForPoint(
  lat: number,
  lng: number,
  zones: MarketZone[]
): MarketZone | null {
  for (const zone of zones) {
    const coords =
      zone.boundary_coords && zone.boundary_coords.length >= 3
        ? zone.boundary_coords
        : parsePolygonWkt(zone.boundary_wkt);
    if (isPointInPolygon(lat, lng, coords)) {
      return zone;
    }
  }
  return null;
}

export function formatWktPoint(lat: number, lng: number): string {
  return `POINT(${lng.toFixed(4)} ${lat.toFixed(4)})`;
}
