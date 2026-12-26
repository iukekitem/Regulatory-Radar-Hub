import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ACTIVE_COUNTRIES, ACTIVE_COUNTRY_BY_ID, CountryConfig } from './data/countries';
import { AnchorScreenPosition, InteractiveGlobe } from './components/InteractiveGlobe';
import { CountryCard } from './components/CountryCard';
import { ConnectorLine } from './components/ConnectorLine';
import { TimeSavedCard } from './components/TimeSavedCard';

export const App: React.FC = () => {
  const [selectedCountry, setSelectedCountry] = useState<CountryConfig>(ACTIVE_COUNTRIES[0]);
  const [focusRequest, setFocusRequest] = useState<{ isoNumeric: string; nonce: number } | null>(
    null
  );
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const cardRef = useRef<HTMLElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);

  const [connector, setConnector] = useState({
    startX: 0,
    startY: 0,
    endX: 0,
    endY: 0,
    pillX: 0,
    pillY: 0,
    countryName: ACTIVE_COUNTRIES[0].name,
    visible: false,
  });

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleSelectCountry = useCallback((country: CountryConfig) => {
    setSelectedCountry(country);
  }, []);

  const handleSelectActiveCountry = useCallback((isoNumeric: string) => {
    const cfg = ACTIVE_COUNTRY_BY_ID[isoNumeric];
    if (!cfg) return;
    setSelectedCountry(cfg);
    setFocusRequest((prev) => ({ isoNumeric, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const handleAnchorUpdate = useCallback(
    (pos: AnchorScreenPosition) => {
      if (!isDesktop || !pos.visible) {
        setConnector((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      const cardEl = cardRef.current;
      if (!cardEl) return;
      const cardRect = cardEl.getBoundingClientRect();

      const pillWidth = pillRef.current?.offsetWidth ?? 148;
      const pillHeight = pillRef.current?.offsetHeight ?? 44;

      // Keep floating pill cleanly to the left of the glass card
      const maxPillLeft = cardRect.left - pillWidth - 48;
      const pillLeft = Math.max(24, Math.min(pos.x - pillWidth * 0.5, maxPillLeft));
      const pillTop = Math.max(72, Math.min(pos.y - pillHeight * 0.5, window.innerHeight - 96));

      const startX = pillLeft + pillWidth;
      const startY = pillTop + pillHeight * 0.5;
      const endX = cardRect.left;
      const endY = cardRect.top + cardRect.height * 0.42;

      setConnector({
        startX,
        startY,
        endX,
        endY,
        pillX: pillLeft,
        pillY: pillTop,
        countryName: pos.countryName,
        visible: true,
      });
    },
    [isDesktop]
  );

  return (
    <main className="app-shell">
      <div className="bg-grid" aria-hidden="true" />
      <div className="bg-vignette" aria-hidden="true" />

      <header className="top-brand">
        <span className="brand-mark" />
        <span className="brand-title">Regulatory Radar</span>
        <span className="brand-divider">·</span>
        <span className="brand-region">Latin America</span>
      </header>

      <TimeSavedCard />

      <div className="stage">
        <section className="globe-stage">
          <InteractiveGlobe
            selectedCountry={selectedCountry}
            onSelectCountry={handleSelectCountry}
            onAnchorUpdate={handleAnchorUpdate}
            focusRequest={focusRequest}
          />
        </section>

        <CountryCard
          country={selectedCountry}
          cardRef={cardRef}
          onSelectActiveCountry={handleSelectActiveCountry}
        />
      </div>

      {isDesktop && connector.visible && (
        <>
          <div
            ref={pillRef}
            className="country-tooltip"
            style={{
              transform: `translate3d(${connector.pillX}px, ${connector.pillY}px, 0)`,
            }}
            aria-hidden="true"
          >
            {connector.countryName}
          </div>
          <ConnectorLine
            startX={connector.startX}
            startY={connector.startY}
            endX={connector.endX}
            endY={connector.endY}
            visible={connector.visible}
          />
        </>
      )}

      <footer className="developer-credit">
        <span>Developed by João Victor</span>
      </footer>
    </main>
  );
};

export default App;
