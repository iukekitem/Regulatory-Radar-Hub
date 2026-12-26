<div align="center">

# Regulatory Radar Hub — Latin America

**Interactive 3D geospatial portal for Latin American Regulatory Intelligence Radars**

### Live Website: [https://iukekitem.github.io/Regulatory-Radar-Hub/](https://iukekitem.github.io/Regulatory-Radar-Hub/)

[![Live Site](https://img.shields.io/badge/Live%20Site-GitHub%20Pages-2563eb?style=for-the-badge&logo=github)](https://iukekitem.github.io/Regulatory-Radar-Hub/)
[![React](https://img.shields.io/badge/React-19-1d4ed8?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-1e40af?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-0f172a?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6-3b82f6?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)

<br />

![Regulatory Radar Hub — Latin America Hero View](docs/screenshots/hero-brazil.png)

*Default desktop view centered on Latin America with Brazil selected, live radar beacons, floating country pill, dynamic SVG elbow connector, and frosted-glass detail card.*

</div>

---

## Overview

**Regulatory Radar Hub** is the unified front-end portal for exploring regional **Regulatory Radar** dashboards and compliance intelligence products across Latin America (and built to scale globally).

Designed for **zero-cost static hosting on GitHub Pages**, the application renders an interactive WebGL 3D globe completely client-side — requiring **no external map API keys, no tile servers, and no backend infrastructure**.

### Key Highlights

- **Latin America Focus, Global Scale** — Opens smoothly framed on Latin America with **Brazil**, **Colombia**, and **Peru** highlighted as active live markets, while allowing free 3D drag-to-rotate exploration across the entire globe.
- **Hover + Click Precision UX** — Hovering any country highlights its borders and previews its floating name pill; clicking locks the country into the frosted-glass detail card so users can move cleanly to product links without losing focus.
- **Dynamic 3D-to-2D SVG Connector** — Projects the selected country's geographic anchor from 3D WebGL world space into live 2D viewport coordinates every frame, linking the floating tooltip pill to the glass card with a crisp rounded-elbow SVG connector.
- **Live Markets + Coming Soon States** — Active countries expose direct **Open Regulatory Radar** links (plus room for multiple products per country); inactive countries gracefully display a **Coming soon** expansion card.
- **Single-File Data Configuration** — Adding a new country (e.g., Mexico, Chile, Argentina) or a second product for an existing market takes a single entry in [`src/data/countries.ts`](src/data/countries.ts) without touching 3D rendering code.
- **Live Combined Time-Saved Counter** — A discreet top-right card ([`TimeSavedCard.tsx`](src/components/TimeSavedCard.tsx)) fetches each active radar's live `data/runs.json` log on GitHub Pages and automatically increments total hours saved every day the radars refresh (with a click-to-expand per-country breakdown).
- **Responsive Desktop & Mobile Layout** — Split overlapping hero composition on desktop (`>= 1024px`) and a clean stacked layout on tablet/mobile screens.

---

## Live Markets & Connected Radars

| Country | ISO Code | Status | Regulatory Coverage | Live Dashboard |
| :--- | :---: | :---: | :--- | :--- |
| **Brazil** | `076` (`BR`) | Live | Federal & state iGaming, sports betting, and iLottery compliance | [Open Brazil Radar ↗](https://iukekitem.github.io/Regulatory-Monitor-GoogleAPI-and-DashBoard/) |
| **Colombia** | `170` (`CO`) | Live | iGaming, landbased (`MET/SCLM+`), AML/CFT, and territorial lotteries | [Open Colombia Radar ↗](https://iukekitem.github.io/Colombia-Regulatory-Monitor-Dashboard/) |
| **Peru** | `604` (`PE`) | Live | iGaming & sports betting (`MINCETUR`, `DGJCMT`, *El Peruano*, `MEF`, `SUNAT`) — Bilingual EN/ES | [Open Peru Radar ↗](https://iukekitem.github.io/Peru-Regulatory-Monitor-Dashboard/) |
| **Other LatAm** | — | Coming Soon | Regional expansion pipeline (Argentina, Chile, Mexico, Uruguay, Paraguay, Ecuador, etc.) | Planned |

---

## Visual Tour

### Active Market Selection (Colombia)
Clicking a country on the globe or using the quick-jump pills smoothly eases the globe rotation to center the market, highlights its polygon and borders, and updates the frosted-glass card with its live product links.

![Colombia Active Regulatory Radar View](docs/screenshots/live-colombia.png)

### Regional Expansion State (Coming Soon)
Clicking any inactive country on the globe (such as Argentina, Bolivia, or Chile) highlights its territory and displays a clean **Coming soon** state while keeping quick-jump access to live Latin America radars.

![Argentina Coming Soon State](docs/screenshots/coming-soon-argentina.png)

### Responsive Mobile Layout
On viewports narrower than `1024px`, the globe and frosted-glass card stack vertically with full touch drag-to-rotate support and quick-jump pills.

<p align="center">
  <img src="docs/screenshots/mobile-view.png" alt="Mobile Responsive Layout" width="320" />
</p>

---

## Architecture & Technical Deep Dive

The application combines a lightweight React 19 UI layer with a custom Three.js WebGL globe renderer powered by bundled TopoJSON geometry (`world-atlas/countries-50m.json`).

```mermaid
flowchart LR
    subgraph Data["Data & Geometry (100% Client-Side)"]
        A["world-atlas/countries-50m.json<br/>(TopoJSON)"] --> B["src/utils/geo.ts<br/>Polygon Parser & Hit Testing"]
        C["src/data/countries.ts<br/>Active Markets & Product URLs"] --> D["InteractiveGlobe.tsx"]
        B --> D
    end

    subgraph WebGL["Three.js 3D Globe Engine"]
        D --> E["4096x2048 Equirectangular<br/>CanvasTexture Fills"]
        D --> F["3D Vector Border Lines<br/>(THREE.LineSegments)"]
        D --> G["Fresnel Atmospheric Rim<br/>+ Pulsing Radar Beacons"]
        D --> H["Raycaster -> Local (lat, lon)<br/>-> Point-in-Polygon Picker"]
    end

    subgraph UI["React Overlay Layer"]
        D -- "3D-to-2D Anchor Projection" --> I["Floating Tooltip Pill<br/>+ ConnectorLine.tsx (SVG)"]
        H -- "Selected Country State" --> J["CountryCard.tsx<br/>(Frosted Glass CTA & Quick-Jump)"]
    end
```

### How the 3D Globe Works
1. **Exact Sub-Pixel Texture & Border Alignment** — `latLonToVector3()` in [`src/utils/geo.ts`](src/utils/geo.ts) matches Three.js `SphereGeometry` UV mapping identically. Country fills are painted onto a `4096×2048` equirectangular `CanvasTexture` (avoiding triangulation artifacts across curved polygons and the antimeridian), while crisp white country boundaries are drawn as 3D `THREE.LineSegments` slightly above the sphere surface (`r = 1.0022` for all countries, `r = 1.0038` for active radar markets).
2. **Exact Point-in-Polygon Raycasting** — Pointer hover and click events raycast onto the sphere mesh, transform the hit point into local globe space, convert it via `vector3ToLatLon()`, and perform bounding-box-accelerated ray-casting point-in-polygon tests (with polygon hole support) against every country feature.
3. **Smooth Inertial Controls & Target Easing** — Dragging rotates the sphere with subtle damping inertia while distinguishing clicks from drags (`< 6px` travel threshold). Selecting a quick-jump pill smoothly eases `globeGroup.rotation` along the shortest angular path to frame that country.
4. **Hemisphere-Aware 2D Projection** — Every animation frame projects the active country's 3D anchor through the camera into viewport `(x, y)` coordinates and performs a front-hemisphere dot-product check so the floating pill and SVG elbow connector automatically hide when rotated to the back side of the globe.

---

## Project Structure

```text
Regulatory Radar/
├── .github/
│   └── workflows/
│       └── deploy.yml                # Automated GitHub Pages build & deploy workflow
├── docs/
│   └── screenshots/                  # README visual assets
│       ├── hero-brazil.png
│       ├── live-colombia.png
│       ├── coming-soon-argentina.png
│       └── mobile-view.png
├── index.html                        # App entry HTML & Inter webfont
├── package.json                      # Dependencies & scripts
├── tsconfig.json                     # Strict TypeScript configuration
├── vite.config.ts                    # Vite config with relative base ('./') for GitHub Pages
└── src/
    ├── main.tsx                      # React root bootstrap
    ├── App.tsx                       # Layout state, desktop/mobile responsiveness & anchor sync
    ├── styles.css                    # Cobalt-blue & white glassmorphic design system
    ├── data/
    │   └── countries.ts              # Single source of truth for active countries & product links
    ├── utils/
    │   └── geo.ts                    # Spherical projection, GeoJSON parsing & hit-testing math
    └── components/
        ├── InteractiveGlobe.tsx      # Three.js WebGL scene, borders, beacons & pointer controls
        ├── CountryCard.tsx           # Frosted-glass detail card, product CTAs & quick-jump pills
        └── ConnectorLine.tsx         # Rounded-elbow SVG connector line with endpoint dots
```

---

## Adding New Countries or Products

You do **not** need to edit any Three.js or UI code to launch a new market or attach additional products to an existing country. Simply edit [`src/data/countries.ts`](src/data/countries.ts) and add an entry to `ACTIVE_COUNTRIES`:

```ts
{
  isoNumeric: '484', // 3-digit ISO 3166-1 numeric code (zero-padded)
  isoAlpha2: 'MX',
  name: 'Mexico',
  region: 'Latin America',
  status: 'active',
  tagline: 'iGaming & Federal Gaming Regulatory Monitor',
  summary:
    'Automated regulatory intelligence tracking SEGOB and federal gaming updates in Mexico.',
  anchor: [23.6, -102.5], // [latitude, longitude] for tooltip pill & radar beacon
  products: [
    {
      id: 'mx-radar',
      label: 'Open Regulatory Radar',
      description: 'Mexico Regulatory Monitor Dashboard',
      url: 'https://iukekitem.github.io/Mexico-Regulatory-Monitor-Dashboard/',
      badge: 'Live',
      primary: true,
    },
    // Optional: add additional products for the same country
    {
      id: 'mx-checkoffs',
      label: 'Compliance Checkoffs',
      description: 'Technical standard checkoff templates',
      url: 'https://example.com/mx-checkoffs',
      primary: false,
    },
  ],
}
```

### Quick ISO 3166-1 Numeric Reference (Upcoming LatAm Markets)

| Country | `isoNumeric` | Suggested `anchor` `[lat, lon]` |
| :--- | :---: | :---: |
| Argentina | `'032'` | `[-34.6, -64.0]` |
| Bolivia | `'068'` | `[-16.3, -63.6]` |
| Chile | `'152'` | `[-33.4, -70.7]` |
| Costa Rica | `'188'` | `[9.7, -83.8]` |
| Dominican Republic | `'214'` | `[18.7, -70.2]` |
| Ecuador | `'218'` | `[-1.8, -78.2]` |
| Mexico | `'484'` | `[23.6, -102.5]` |
| Panama | `'591'` | `[8.5, -80.8]` |
| Paraguay | `'600'` | `[-23.4, -58.4]` |
| Uruguay | `'858'` | `[-32.5, -55.8]` |

---

## Local Development

### Prerequisites
- **Node.js** `20+` (tested on Node `22` / `26`)
- **npm** `10+`

### Run Locally
```bash
# Install dependencies
npm install

# Start local development server with HMR
npm run dev

# Type-check and build production bundle into ./dist
npm run build

# Preview production build locally
npm run preview
```

---

## Deployment (GitHub Pages)

This repository includes a zero-config GitHub Actions workflow at [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. Every push to the `main` branch triggers an automated `npm ci` + `npm run build`.
2. Vite compiles with `base: './'` ([`vite.config.ts`](vite.config.ts)), ensuring all asset paths resolve cleanly under both project subpaths (`https://<user>.github.io/<repo>/`) and custom domains.
3. The workflow uploads `./dist` and publishes directly to **GitHub Pages** via `actions/deploy-pages@v4`.

---

## Roadmap

- [x] Interactive 3D WebGL globe centered on Latin America
- [x] Live Regulatory Radar links for **Brazil**, **Colombia**, and **Peru**
- [x] Frosted-glass detail card, floating tooltip pill, and dynamic SVG connector
- [x] **Coming soon** expansion state for inactive countries
- [x] Automated GitHub Pages CI/CD pipeline
- [ ] Additional Latin American markets (Chile, Argentina, Mexico, Uruguay, Paraguay)
- [ ] Multi-product country catalog (Checkoffs, Compliance Trackers, Regulatory Alerts)
- [ ] Optional search / region switcher as coverage expands beyond Latin America

---

<div align="center">

**Developed by João Victor**

</div>
