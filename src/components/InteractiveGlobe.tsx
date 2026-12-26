import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas50m from 'world-atlas/countries-50m.json';
import {
  ACTIVE_COUNTRIES,
  ACTIVE_COUNTRY_BY_ID,
  CountryConfig,
  LATAM_ISO_CODES,
  buildFallbackCountry,
} from '../data/countries';
import {
  ParsedCountry,
  findCountryAtLatLon,
  latLonToRotation,
  latLonToVector3,
  parseGeoFeature,
  vector3ToLatLon,
} from '../utils/geo';

export interface AnchorScreenPosition {
  x: number;
  y: number;
  visible: boolean;
  countryName: string;
}

interface InteractiveGlobeProps {
  selectedCountry: CountryConfig;
  onSelectCountry: (country: CountryConfig) => void;
  onAnchorUpdate: (pos: AnchorScreenPosition) => void;
  focusRequest: { isoNumeric: string; nonce: number } | null;
}

const TEXTURE_WIDTH = 4096;
const TEXTURE_HEIGHT = 2048;
const GLOBE_RADIUS = 1;

// Initial camera orientation: centered squarely on Latin America (Brazil, Colombia, Peru)
const INITIAL_LAT = -11;
const INITIAL_LON = -66;

function drawCountryPolygons(
  ctx: CanvasRenderingContext2D,
  country: ParsedCountry,
  fillStyle: string
) {
  ctx.fillStyle = fillStyle;
  for (const poly of country.polygons) {
    ctx.beginPath();
    const traceRing = (pts: [number, number][]) => {
      for (let i = 0; i < pts.length; i++) {
        const [lon, lat] = pts[i];
        const x = ((lon + 180) / 360) * TEXTURE_WIDTH;
        const y = ((90 - lat) / 180) * TEXTURE_HEIGHT;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          // Avoid horizontal streak across antimeridian
          const prevLon = pts[i - 1][0];
          if (Math.abs(lon - prevLon) > 180) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      ctx.closePath();
    };

    traceRing(poly.outer.points);
    for (const hole of poly.holes) {
      traceRing(hole.points);
    }
    ctx.fill('evenodd');
  }
}

function buildBorderLines(countries: ParsedCountry[], radius: number): THREE.BufferGeometry {
  const positions: number[] = [];

  for (const country of countries) {
    for (const poly of country.polygons) {
      const rings = [poly.outer, ...poly.holes];
      for (const ring of rings) {
        const pts = ring.points;
        for (let i = 0; i < pts.length - 1; i++) {
          const [lon1, lat1] = pts[i];
          const [lon2, lat2] = pts[i + 1];
          if (Math.abs(lon1 - lon2) > 180) continue;

          const v1 = latLonToVector3(lat1, lon1, radius);
          const v2 = latLonToVector3(lat2, lon2, radius);
          positions.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

export const InteractiveGlobe: React.FC<InteractiveGlobeProps> = ({
  selectedCountry,
  onSelectCountry,
  onAnchorUpdate,
  focusRequest,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<CountryConfig>(selectedCountry);
  const hoveredRef = useRef<ParsedCountry | null>(null);
  const countriesRef = useRef<ParsedCountry[]>([]);
  const redrawTextureRef = useRef<(() => void) | null>(null);
  const targetRotationRef = useRef<{ x: number; y: number } | null>(null);

  selectedRef.current = selectedCountry;

  // Trigger texture repaint when selectedCountry changes
  useEffect(() => {
    redrawTextureRef.current?.();
  }, [selectedCountry]);

  // Smoothly rotate globe to frame a country when requested via quick-jump pills
  useEffect(() => {
    if (!focusRequest) return;
    const cfg = ACTIVE_COUNTRY_BY_ID[focusRequest.isoNumeric];
    if (!cfg) return;
    const [lat, lon] = cfg.anchor;
    targetRotationRef.current = latLonToRotation(lat, lon);
  }, [focusRequest]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 1. Parse world-atlas TopoJSON once
    const topology = worldAtlas50m as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const geojson = feature(topology, topology.objects.countries);
    const parsedCountries: ParsedCountry[] = [];
    for (const f of geojson.features) {
      const parsed = parseGeoFeature(f as never);
      if (parsed) parsedCountries.push(parsed);
    }
    countriesRef.current = parsedCountries;

    // 2. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0, 3.35);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    // 3. Globe Group (rotated to Latin America by default)
    const globeGroup = new THREE.Group();
    const initialRot = latLonToRotation(INITIAL_LAT, INITIAL_LON);
    globeGroup.rotation.order = 'XYZ';
    globeGroup.rotation.x = initialRot.x;
    globeGroup.rotation.y = initialRot.y;
    scene.add(globeGroup);

    // 4. Dynamic Equirectangular CanvasTexture for crisp country fills
    const texCanvas = document.createElement('canvas');
    texCanvas.width = TEXTURE_WIDTH;
    texCanvas.height = TEXTURE_HEIGHT;
    const ctx = texCanvas.getContext('2d')!;

    const globeTexture = new THREE.CanvasTexture(texCanvas);
    globeTexture.colorSpace = THREE.SRGBColorSpace;
    globeTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const redrawTexture = () => {
      // Base ocean tone matching the translucent indigo/cobalt globe aesthetic
      ctx.clearRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
      ctx.fillStyle = '#4765e6';
      ctx.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);

      const selectedId = selectedRef.current.isoNumeric;
      const hoveredId = hoveredRef.current?.id ?? null;

      for (const country of parsedCountries) {
        const isSelected = country.id === selectedId;
        const isHovered = country.id === hoveredId;
        const isActive = Boolean(ACTIVE_COUNTRY_BY_ID[country.id]);
        const isLatam = LATAM_ISO_CODES.has(country.id);

        let fill = 'rgba(130, 155, 255, 0.24)'; // Global land
        if (isLatam) {
          fill = 'rgba(155, 180, 255, 0.34)'; // Latin America subtle highlight
        }
        if (isActive) {
          fill = 'rgba(196, 219, 255, 0.56)'; // Live radar countries (BR, CO, PE)
        }
        if (isHovered && !isSelected) {
          fill = isActive ? 'rgba(222, 237, 255, 0.78)' : 'rgba(190, 212, 255, 0.54)';
        }
        if (isSelected) {
          fill = 'rgba(236, 246, 255, 0.88)'; // Selected country radiant ice-blue
        }

        drawCountryPolygons(ctx, country, fill);
      }

      globeTexture.needsUpdate = true;
    };

    redrawTextureRef.current = redrawTexture;
    redrawTexture();

    // 5. Base Sphere Mesh
    const sphereGeom = new THREE.SphereGeometry(GLOBE_RADIUS, 96, 96);
    const sphereMat = new THREE.MeshBasicMaterial({
      map: globeTexture,
      transparent: true,
      opacity: 0.92,
    });
    const sphereMesh = new THREE.Mesh(sphereGeom, sphereMat);
    globeGroup.add(sphereMesh);

    // 6. Subtle Fresnel Atmospheric Rim Shader
    const atmosphereGeom = new THREE.SphereGeometry(GLOBE_RADIUS * 1.018, 64, 64);
    const atmosphereMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPositionNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPositionNormal = normalize((modelViewMatrix * vec4(position, 1.0)).xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vPositionNormal;
        void main() {
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
          gl_FragColor = vec4(0.62, 0.76, 1.0, 1.0) * max(0.0, intensity) * 0.65;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
    });
    const atmosphereMesh = new THREE.Mesh(atmosphereGeom, atmosphereMat);
    scene.add(atmosphereMesh);

    // 7. Crisp 3D Country Borders
    const allBordersGeom = buildBorderLines(parsedCountries, GLOBE_RADIUS * 1.0022);
    const allBordersMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
    });
    globeGroup.add(new THREE.LineSegments(allBordersGeom, allBordersMat));

    // Brighter borders for Active Radar countries (Brazil, Colombia, Peru)
    const activeParsed = parsedCountries.filter((c) => Boolean(ACTIVE_COUNTRY_BY_ID[c.id]));
    const activeBordersGeom = buildBorderLines(activeParsed, GLOBE_RADIUS * 1.0038);
    const activeBordersMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    });
    globeGroup.add(new THREE.LineSegments(activeBordersGeom, activeBordersMat));

    // 8. Subtle Radar Beacons for Active Countries (Brazil, Colombia, Peru)
    const beaconRingMeshes: THREE.Mesh[] = [];
    for (const active of ACTIVE_COUNTRIES) {
      const [lat, lon] = active.anchor;
      const pos = latLonToVector3(lat, lon, GLOBE_RADIUS * 1.007);
      const normal = pos.clone().normalize();

      const dotGeom = new THREE.CircleGeometry(0.011, 24);
      const dotMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
      });
      const dot = new THREE.Mesh(dotGeom, dotMat);
      dot.position.copy(pos);
      dot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      globeGroup.add(dot);

      const ringGeom = new THREE.RingGeometry(0.016, 0.022, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.position.copy(pos.clone().multiplyScalar(1.001));
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      globeGroup.add(ring);
      beaconRingMeshes.push(ring);
    }

    // 9. Resize handling
    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    // 10. Pointer Interaction (Drag to rotate + Hover highlight + Click to select)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    let isDragging = false;
    let dragDistance = 0;
    let lastX = 0;
    let lastY = 0;
    let velX = 0;
    let velY = 0;

    const getCountryUnderPointer = (clientX: number, clientY: number): ParsedCountry | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(sphereMesh, false);
      if (hits.length === 0) return null;

      const localPoint = globeGroup.worldToLocal(hits[0].point.clone());
      const [lat, lon] = vector3ToLatLon(localPoint);
      return findCountryAtLatLon(parsedCountries, lat, lon);
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      velX = 0;
      velY = 0;
      targetRotationRef.current = null;
      renderer.domElement.setPointerCapture(e.pointerId);
      container.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        dragDistance += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;

        const sensitivity = 0.0042;
        globeGroup.rotation.y += dx * sensitivity;
        globeGroup.rotation.x = Math.max(
          -1.25,
          Math.min(1.25, globeGroup.rotation.x + dy * sensitivity)
        );
        velY = dx * sensitivity * 0.55;
        velX = dy * sensitivity * 0.55;
        return;
      }

      const hit = getCountryUnderPointer(e.clientX, e.clientY);
      if (hit?.id !== hoveredRef.current?.id) {
        hoveredRef.current = hit;
        redrawTexture();
      }
      container.style.cursor = hit ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }

      const hit = getCountryUnderPointer(e.clientX, e.clientY);
      container.style.cursor = hit ? 'pointer' : 'grab';

      // Distinguish click from drag
      if (dragDistance < 6 && hit) {
        const active = ACTIVE_COUNTRY_BY_ID[hit.id];
        if (active) {
          onSelectCountry(active);
        } else {
          onSelectCountry(buildFallbackCountry(hit.id, hit.name, hit.centroid));
        }
      }
    };

    const onPointerLeave = () => {
      if (!isDragging && hoveredRef.current) {
        hoveredRef.current = null;
        redrawTexture();
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // 11. Animation Loop + 3D-to-2D Anchor Projection
    let rafId = 0;
    const clock = new THREE.Clock();
    const worldVec = new THREE.Vector3();
    const cameraDir = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Smoothly ease to target country rotation if requested
      if (targetRotationRef.current && !isDragging) {
        const target = targetRotationRef.current;
        const diffY = ((target.y - globeGroup.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const diffX = target.x - globeGroup.rotation.x;

        globeGroup.rotation.y += diffY * 0.085;
        globeGroup.rotation.x += diffX * 0.085;

        if (Math.abs(diffY) < 0.002 && Math.abs(diffX) < 0.002) {
          targetRotationRef.current = null;
        }
      } else if (!isDragging) {
        // Gentle inertia damping
        globeGroup.rotation.y += velY;
        globeGroup.rotation.x = Math.max(-1.25, Math.min(1.25, globeGroup.rotation.x + velX));
        velY *= 0.92;
        velX *= 0.92;
      }

      // Subtle radar pulse on active beacons
      const pulse = 1 + 0.35 * Math.sin(elapsed * 2.4);
      const pulseOpacity = 0.28 + 0.32 * (0.5 + 0.5 * Math.cos(elapsed * 2.4));
      for (const ring of beaconRingMeshes) {
        ring.scale.setScalar(pulse);
        (ring.material as THREE.MeshBasicMaterial).opacity = pulseOpacity;
      }

      renderer.render(scene, camera);

      // Project the active pill anchor (hovered country takes preview priority, else selected)
      const hovered = hoveredRef.current;
      const sel = selectedRef.current;
      const displayName = hovered ? hovered.name : sel.name;
      const [anchorLat, anchorLon] = hovered
        ? (ACTIVE_COUNTRY_BY_ID[hovered.id]?.anchor ?? hovered.centroid)
        : sel.anchor;

      worldVec.copy(latLonToVector3(anchorLat, anchorLon, GLOBE_RADIUS * 1.01));
      globeGroup.updateMatrixWorld();
      worldVec.applyMatrix4(globeGroup.matrixWorld);

      // Front-facing hemisphere check
      cameraDir.copy(camera.position).normalize();
      const dot = worldVec.clone().normalize().dot(cameraDir);

      const projected = worldVec.clone().project(camera);
      const rect = container.getBoundingClientRect();
      const screenX = rect.left + (projected.x * 0.5 + 0.5) * rect.width;
      const screenY = rect.top + (-projected.y * 0.5 + 0.5) * rect.height;

      const visible =
        dot > 0.12 &&
        screenX > 24 &&
        screenX < window.innerWidth - 24 &&
        screenY > 24 &&
        screenY < window.innerHeight - 24;

      onAnchorUpdate({
        x: screenX,
        y: screenY,
        visible,
        countryName: displayName,
      });
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      sphereGeom.dispose();
      sphereMat.dispose();
      globeTexture.dispose();
      atmosphereGeom.dispose();
      atmosphereMat.dispose();
      allBordersGeom.dispose();
      allBordersMat.dispose();
      activeBordersGeom.dispose();
      activeBordersMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onAnchorUpdate, onSelectCountry]);

  return <div ref={containerRef} className="globe-canvas-host" aria-label="Interactive 3D Globe" />;
};
