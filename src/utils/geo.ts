import * as THREE from 'three';

export interface GeoRing {
  points: [number, number][]; // [lon, lat]
  bbox: [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]
}

export interface GeoPolygon {
  outer: GeoRing;
  holes: GeoRing[];
}

export interface ParsedCountry {
  id: string;
  name: string;
  polygons: GeoPolygon[];
  bbox: [number, number, number, number];
  centroid: [number, number]; // [lat, lon]
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Converts geographic (lat, lon) in degrees to a 3D point on a sphere of radius `r`,
 * matching Three.js SphereGeometry UV mapping so CanvasTexture and 3D lines align exactly.
 */
export function latLonToVector3(lat: number, lon: number, radius = 1): THREE.Vector3 {
  const theta = (90 - lat) * DEG2RAD;
  const phi = (lon + 180) * DEG2RAD;
  const sinTheta = Math.sin(theta);

  return new THREE.Vector3(
    -radius * sinTheta * Math.cos(phi),
    radius * Math.cos(theta),
    radius * sinTheta * Math.sin(phi)
  );
}

/**
 * Inverse of latLonToVector3: converts a local-space 3D point on the sphere to [lat, lon].
 */
export function vector3ToLatLon(vec: THREE.Vector3): [number, number] {
  const normalized = vec.clone().normalize();
  const lat = Math.asin(Math.max(-1, Math.min(1, normalized.y))) * RAD2DEG;
  let phi = Math.atan2(normalized.z, -normalized.x);
  if (phi < 0) phi += Math.PI * 2;
  const lon = phi * RAD2DEG - 180;
  return [lat, lon];
}

/**
 * Computes Euler (rotX, rotY) in 'XYZ' order so the given (lat, lon) faces +Z directly.
 */
export function latLonToRotation(lat: number, lon: number): { x: number; y: number } {
  return {
    x: lat * DEG2RAD,
    y: -((lon + 90) * DEG2RAD),
  };
}

function computeRingBBox(points: [number, number][]): [number, number, number, number] {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const [lon, lat] = points[i];
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return [minLon, minLat, maxLon, maxLat];
}

function ringArea(points: [number, number][]): number {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    area += (points[j][0] + points[i][0]) * (points[j][1] - points[i][1]);
  }
  return Math.abs(area * 0.5);
}

function ringCentroid(points: [number, number][]): [number, number] {
  let lonSum = 0;
  let latSum = 0;
  for (let i = 0; i < points.length; i++) {
    lonSum += points[i][0];
    latSum += points[i][1];
  }
  const n = Math.max(1, points.length);
  return [latSum / n, lonSum / n];
}

export function parseGeoFeature(feature: {
  id?: string | number;
  properties?: { name?: string };
  geometry?: { type: string; coordinates: unknown } | null;
}): ParsedCountry | null {
  if (!feature.geometry) return null;
  const id = String(feature.id ?? '').padStart(3, '0');
  const name = feature.properties?.name ?? 'Unknown';
  const polygons: GeoPolygon[] = [];

  const toRing = (coords: [number, number][]): GeoRing => ({
    points: coords,
    bbox: computeRingBBox(coords),
  });

  if (feature.geometry.type === 'Polygon') {
    const rings = feature.geometry.coordinates as [number, number][][];
    if (rings.length > 0) {
      polygons.push({
        outer: toRing(rings[0]),
        holes: rings.slice(1).map(toRing),
      });
    }
  } else if (feature.geometry.type === 'MultiPolygon') {
    const polys = feature.geometry.coordinates as [number, number][][][];
    for (const rings of polys) {
      if (rings.length > 0) {
        polygons.push({
          outer: toRing(rings[0]),
          holes: rings.slice(1).map(toRing),
        });
      }
    }
  }

  if (polygons.length === 0) return null;

  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  let largestArea = -1;
  let bestCentroid: [number, number] = [0, 0];

  for (const poly of polygons) {
    const [b0, b1, b2, b3] = poly.outer.bbox;
    if (b0 < minLon) minLon = b0;
    if (b1 < minLat) minLat = b1;
    if (b2 > maxLon) maxLon = b2;
    if (b3 > maxLat) maxLat = b3;

    const area = ringArea(poly.outer.points);
    if (area > largestArea) {
      largestArea = area;
      bestCentroid = ringCentroid(poly.outer.points);
    }
  }

  return {
    id,
    name,
    polygons,
    bbox: [minLon, minLat, maxLon, maxLat],
    centroid: bestCentroid,
  };
}

function pointInRing(lon: number, lat: number, ring: GeoRing): boolean {
  const [minLon, minLat, maxLon, maxLat] = ring.bbox;
  if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) {
    return false;
  }

  let inside = false;
  const pts = ring.points;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];

    // Skip antimeridian wrap segments
    if (Math.abs(xi - xj) > 180) continue;

    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findCountryAtLatLon(
  countries: ParsedCountry[],
  lat: number,
  lon: number
): ParsedCountry | null {
  for (let c = 0; c < countries.length; c++) {
    const country = countries[c];
    const [minLon, minLat, maxLon, maxLat] = country.bbox;
    if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) continue;

    for (let p = 0; p < country.polygons.length; p++) {
      const poly = country.polygons[p];
      if (!pointInRing(lon, lat, poly.outer)) continue;

      let inHole = false;
      for (let h = 0; h < poly.holes.length; h++) {
        if (pointInRing(lon, lat, poly.holes[h])) {
          inHole = true;
          break;
        }
      }
      if (!inHole) return country;
    }
  }
  return null;
}
