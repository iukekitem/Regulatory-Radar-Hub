import { ACTIVE_COUNTRIES } from '../data/countries';

export interface RadarRunEntry {
  run_id?: string;
  started_at?: string;
  finished_at?: string;
  sources_checked?: number;
  sources_ok?: number;
  verified_updates?: number;
}

export interface RadarTimeBreakdown {
  isoNumeric: string;
  name: string;
  runsCount: number;
  sourcesChecked: number;
  verifiedUpdates: number;
  minutesSaved: number;
  lastRefreshIso: string | null;
}

export interface CombinedTimeSaved {
  totalMinutes: number;
  totalHours: number;
  totalRuns: number;
  totalSourcesChecked: number;
  totalVerifiedUpdates: number;
  activeRadarsCount: number;
  lastRefreshIso: string | null;
  breakdown: RadarTimeBreakdown[];
}

/**
 * Transparent time-saved model per automated daily regulatory screen:
 * - ~4 minutes of manual analyst work saved per official regulatory portal checked
 * - ~8 minutes of manual triage/summary saved per verified regulatory update
 */
export const MINUTES_PER_SOURCE_CHECK = 4;
export const MINUTES_PER_VERIFIED_UPDATE = 8;

function computeMinutesForRuns(runs: RadarRunEntry[]): {
  runsCount: number;
  sourcesChecked: number;
  verifiedUpdates: number;
  minutesSaved: number;
  lastRefreshIso: string | null;
} {
  let sourcesChecked = 0;
  let verifiedUpdates = 0;
  let lastRefreshIso: string | null = null;

  for (const run of runs) {
    const checked = typeof run.sources_checked === 'number' ? run.sources_checked : 0;
    const verified = typeof run.verified_updates === 'number' ? run.verified_updates : 0;
    sourcesChecked += checked;
    verifiedUpdates += verified;

    const ts = run.finished_at || run.started_at || null;
    if (ts && (!lastRefreshIso || ts > lastRefreshIso)) {
      lastRefreshIso = ts;
    }
  }

  const minutesSaved =
    sourcesChecked * MINUTES_PER_SOURCE_CHECK + verifiedUpdates * MINUTES_PER_VERIFIED_UPDATE;

  return {
    runsCount: runs.length,
    sourcesChecked,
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
        // Cache-bust lightly with the current hour so daily refreshes appear promptly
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
  let totalVerifiedUpdates = 0;
  let lastRefreshIso: string | null = null;

  for (const item of results) {
    totalMinutes += item.minutesSaved;
    totalRuns += item.runsCount;
    totalSourcesChecked += item.sourcesChecked;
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
    totalVerifiedUpdates,
    activeRadarsCount: trackedCountries.length,
    lastRefreshIso,
    breakdown: results,
  };
}

export function formatHours(hours: number): string {
  if (hours >= 100) {
    return `${Math.round(hours).toLocaleString()} hrs`;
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
