import React from 'react';
import { ArrowUpRight, Clock, Radio } from 'lucide-react';
import { ACTIVE_COUNTRIES, CountryConfig } from '../data/countries';

interface CountryCardProps {
  country: CountryConfig;
  cardRef: React.RefObject<HTMLElement | null>;
  onSelectActiveCountry: (isoNumeric: string) => void;
}

export const CountryCard: React.FC<CountryCardProps> = ({
  country,
  cardRef,
  onSelectActiveCountry,
}) => {
  const isActive = country.status === 'active';

  return (
    <aside
      ref={cardRef}
      className="country-card"
      aria-live="polite"
      aria-label="Selected country regulatory radar details"
    >
      <div className="card-top">
        <div className="card-eyebrow-row">
          <span className="card-eyebrow">
            {isActive ? 'ACTIVE REGULATORY RADAR' : 'SELECTED COUNTRY'}
          </span>
          <span className={`status-pill ${isActive ? 'status-live' : 'status-soon'}`}>
            {isActive ? (
              <>
                <span className="status-dot" />
                Live
              </>
            ) : (
              <>
                <Clock size={11} />
                Coming soon
              </>
            )}
          </span>
        </div>

        <h1 className="card-title">{country.name}</h1>
        <p className="card-tagline">{country.tagline}</p>
        <p className="card-summary">{country.summary}</p>
      </div>

      <div className="card-body">
        {isActive && country.products.length > 0 ? (
          <div className="products-section">
            <span className="section-label">AVAILABLE PRODUCTS</span>
            <div className="products-list">
              {country.products.map((product) => (
                <a
                  key={product.id}
                  href={product.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={product.primary ? 'product-cta-primary' : 'product-cta-secondary'}
                >
                  <div className="product-cta-text">
                    <span className="product-cta-title">
                      <Radio size={15} className="product-icon" />
                      {product.label}
                    </span>
                    <span className="product-cta-desc">{product.description}</span>
                  </div>
                  <ArrowUpRight size={18} className="product-arrow" />
                </a>
              ))}
            </div>
          </div>
        ) : (
          <div className="coming-soon-box">
            <div className="coming-soon-header">
              <Clock size={16} />
              <span>Radar Coming Soon</span>
            </div>
            <p className="coming-soon-text">
              We are expanding our Latin America regulatory intelligence network. Select one of the
              live markets below to open its radar now.
            </p>
          </div>
        )}
      </div>

      <div className="card-footer">
        <div className="quick-jump">
          <span className="section-label">LATIN AMERICA LIVE RADARS</span>
          <div className="quick-jump-pills" role="group" aria-label="Jump to live radar country">
            {ACTIVE_COUNTRIES.map((active) => {
              const selected = active.isoNumeric === country.isoNumeric;
              return (
                <button
                  key={active.isoNumeric}
                  type="button"
                  onClick={() => onSelectActiveCountry(active.isoNumeric)}
                  className={`jump-pill ${selected ? 'jump-pill-active' : ''}`}
                >
                  <span className="jump-pill-dot" />
                  {active.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
