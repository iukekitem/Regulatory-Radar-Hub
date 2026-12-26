import { ACTIVE_COUNTRIES } from '../data/countries';

export interface RadarRunEntry {
  run_id?: string;
  started_at?: string;
  finished_at?: string;
  sources_checked?: number;
  sources_ok?: number;
  noise_filtered_out?: number;
  verified_updates?: number;
}

export interface RadarTimeBreakdown {
  isoNumeric: string;
  name: string;
  runsCount: number;
  sourcesChecked: number;
  noiseFilteredOut: number;
  verifiedUpdates: number;
  minutesSaved: number;
  lastRefreshIso: string | null;
}

export interface CombinedTimeSaved {
  totalMinutes: number;
  totalHours: number;
  totalRuns: number;
  totalSourcesChecked: number;
  totalNoiseFilteredOut: number;
  totalVerifiedUpdates: number;
  activeRadarsCount: number;
  lastRefreshIso: string | null;
  breakdown: RadarTimeBreakdown[];
}

/**
 * Exact compliance-engineer time-saved formula matching the Brazil, Colombia, and Peru dashboards:
 * - 5 min per official source checked
 * - 3 min per noisy candidate triaged/filtered out
 * - 60 min per verified regulatory update (PDF read, bilingual summary, deadlines & takeaways)
 */
export const MINUTES_PER_SOURCE_CHECK = 5;
export const MINUTES_PER_NOISE_FILTERED = 3;
export const MINUTES_PER_VERIFIED_UPDATE = 60;

function computeMinutesForRuns(runs: RadarRunEntry[]): {
  runsCount: number;
  sourcesChecked: number;
  noiseFilteredOut: number;
  verifiedUpdates: number;
  minutesSaved: number;
  lastRefreshIso: string | null;
} {
  let sourcesChecked = 0;
  let noiseFilteredOut = 0;
  let verifiedUpdates = 0;
  let lastRefreshIso: string | null = null;

  for (const run of runs) {
    const checked = typeof run.sources_checked === 'number' ? run.sources_checked : 0;
    const noise = typeof run.noise_filtered_out === 'number' ? run.noise_filtered_out : 0;
    const verified = typeof run.verified_updates === 'number' ? run.verified_updates : 0;

    sourcesChecked += checked;
    noiseFilteredOut += noise;
    verifiedUpdates += verified;

    const ts = run.finished_at || run.started_at || null;
    if (ts && (!lastRefreshIso || ts > lastRefreshIso)) {
      lastRefreshIso = ts;
    }
  }

  const minutesSaved =
    sourcesChecked * MINUTES_PER_SOURCE_CHECK +
    noiseFilteredOut * MINUTES_PER_NOISE_FILTERED +
    verifiedUpdates * MINUTES_PER_VERIFIED_UPDATE;

  return {
    runsCount: runs.length,
    sourcesChecked,
    noiseFilteredOut,
    verifiedUpdates,
    minutesSaved,
    lastRefreshIso,
  };
}

/**
 * Fetches live `data/runs.json` logs from every active country configured with `runsDataUrl`.
 * As new countries are added to `ACTIVE_COUNTRIES` or existing radars refresh daily,
 * the combined time-saved total automatically increases.
 */
export async function fetchCombinedTimeSaved(): Promise<CombinedTimeSaved> {
  const trackedCountries = ACTIVE_COUNTRIES.filter((c) => Boolean(c.runsDataUrl));

  const results = await Promise.all(
    trackedCountries.map(async (country): Promise<RadarTimeBreakdown> => {
      try {
        const cacheKey = Math.floor(Date.now() / (1000 * 60 * 30));
        const res = await fetch(`${country.runsDataUrl}?v=${cacheKey}`, {
          cache: 'no-cache',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as unknown;
        const runs = Array.isArray(data) ? (data as RadarRunEntry[]) : [];
        const stats = computeMinutesForRuns(runs);

        return {
          isoNumeric: country.isoNumeric,
          name: country.name,
          ...stats,
        };
      } catch {
        return {
          isoNumeric: country.isoNumeric,
          name: country.name,
          runsCount: 0,
          sourcesChecked: 0,
          noiseFilteredOut: 0,
          verifiedUpdates: 0,
          minutesSaved: 0,
          lastRefreshIso: null,
        };
      }
    })
  );

  let totalMinutes = 0;
  let totalRuns = 0;
  let totalSourcesChecked = 0;
  let totalNoiseFilteredOut = 0;
  let totalVerifiedUpdates = 0;
  let lastRefreshIso: string | null = null;

  for (const item of results) {
    totalMinutes += item.minutesSaved;
    totalRuns += item.runsCount;
    totalSourcesChecked += item.sourcesChecked;
    totalNoiseFilteredOut += item.noiseFilteredOut;
    totalVerifiedUpdates += item.verifiedUpdates;
    if (item.lastRefreshIso && (!lastRefreshIso || item.lastRefreshIso > lastRefreshIso)) {
      lastRefreshIso = item.lastRefreshIso;
    }
  }

  return {
    totalMinutes,
    totalHours: totalMinutes / 60,
    totalRuns,
    totalSourcesChecked,
    totalNoiseFilteredOut,
    totalVerifiedUpdates,
    activeRadarsCount: trackedCountries.length,
    lastRefreshIso,
    breakdown: results,
  };
}

export function formatHours(hours: number): string {
  const totalMins = Math.round(hours * 60);
  if (totalMins < 60) {
    return `${totalMins} min`;
  }
  return `${hours.toFixed(1)} hrs`;
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}
