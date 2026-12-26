import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Clock } from 'lucide-react';
import {
  CombinedTimeSaved,
  MINUTES_PER_NOISE_FILTERED,
  MINUTES_PER_SOURCE_CHECK,
  MINUTES_PER_VERIFIED_UPDATE,
  fetchCombinedTimeSaved,
  formatHours,
  formatShortDate,
} from '../utils/timeSaved';

export const TimeSavedCard: React.FC = () => {
  const [stats, setStats] = useState<CombinedTimeSaved | null>(null);
  const [expanded, setExpanded] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchCombinedTimeSaved().then((data) => {
      if (active) setStats(data);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, [expanded]);

  return (
    <div ref={wrapperRef} className="time-saved-wrapper">
      <button
        type="button"
        className={`time-saved-card ${expanded ? 'time-saved-card-open' : ''}`}
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        aria-label="Combined time saved across all active regulatory radars"
      >
        <div className="time-saved-header">
          <span className="time-saved-eyebrow">
            <Clock size={11} className="time-saved-icon" />
            TIME SAVED
          </span>
          <ChevronDown
            size={13}
            className={`time-saved-chevron ${expanded ? 'time-saved-chevron-open' : ''}`}
          />
        </div>

        <div className="time-saved-value">
          {stats ? formatHours(stats.totalHours) : '—'}
        </div>

        <div className="time-saved-meta">
          {stats
            ? `${stats.totalRuns} daily runs · ${stats.activeRadarsCount} radars`
            : 'Syncing live runs…'}
        </div>
      </button>

      {expanded && stats && (
        <div className="time-saved-popover" role="region" aria-label="Time saved breakdown">
          <div className="popover-title">Live Automated Refresh Breakdown</div>
          <div className="popover-rows">
            {stats.breakdown.map((item) => (
              <div key={item.isoNumeric} className="popover-row">
                <div className="popover-country">
                  <span className="popover-country-name">{item.name}</span>
                  <span className="popover-country-sub">
                    {item.runsCount} runs · {item.sourcesChecked.toLocaleString()} checks
                  </span>
                </div>
                <div className="popover-metric">
                  <span className="popover-hours">{formatHours(item.minutesSaved / 60)}</span>
                  <span className="popover-date">Updated {formatShortDate(item.lastRefreshIso)}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="popover-footnote">
            Matches each radar&apos;s formula ({MINUTES_PER_SOURCE_CHECK}m/source +{' '}
            {MINUTES_PER_NOISE_FILTERED}m/noise filtered + {MINUTES_PER_VERIFIED_UPDATE}m/verified
            update). Auto-updates daily.
          </div>
        </div>
      )}
    </div>
  );
};
