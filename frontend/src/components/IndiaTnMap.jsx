import { useMemo, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName, partyClassName, partyDisplayName } from '../utils/memberDisplay.js';
import { TN_DISTRICTS, TN_MAP_VIEW_H, TN_MAP_VIEW_W } from '../data/tnDistrictBoundaries.js';
import DistrictDetailModal from './DistrictDetailModal.jsx';
import DistrictFinder from './DistrictFinder.jsx';
import BarChart from './BarChart.jsx';

export default function IndiaTnMap({ mlas, collectors, onBackToIndia }) {
  const { districtName, t } = useLanguage();
  const [activeDistrict, setActiveDistrict] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');

  const districtInfo = useMemo(() => {
    const info = new Map();
    (mlas || []).forEach((mla) => {
      if (!mla.district) return;
      if (!info.has(mla.district)) info.set(mla.district, { seats: [] });
      info.get(mla.district).seats.push(mla);
    });
    (collectors || []).forEach((collector) => {
      if (!collector.district) return;
      if (!info.has(collector.district)) info.set(collector.district, { seats: [] });
      info.get(collector.district).collector = collector;
    });
    return info;
  }, [mlas, collectors]);

  const partySeatCounts = useMemo(() => {
    const counts = {};
    (mlas || []).forEach((member) => {
      if (!memberDisplayName(member)) return;
      const code = member.party || t('common.independent');
      counts[code] = (counts[code] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [mlas, t]);

  const active = activeDistrict ? districtInfo.get(activeDistrict) : null;
  const activeSeats = active?.seats || [];
  const representative = activeSeats.find((item) => memberDisplayName(item)) || activeSeats[0];
  const activeEntry = activeDistrict ? TN_DISTRICTS.find((d) => d.name === activeDistrict) : null;
  const tooltipSideX = activeEntry && activeEntry.cx > TN_MAP_VIEW_W * 0.6 ? 'left' : 'right';
  const tooltipSideY = activeEntry && activeEntry.cy < TN_MAP_VIEW_H * 0.16 ? 'bottom' : 'top';
  const selectedInfo = selectedDistrict ? districtInfo.get(selectedDistrict) : null;

  return (
    <section className="tn-map-explorer" aria-labelledby="tn-map-title">
      <div className="tn-map-heading">
        <div>
          {onBackToIndia && (
            <button type="button" className="tn-map-back-link" onClick={onBackToIndia}>
              <span aria-hidden="true">←</span> {t('home.indiaMapBack')}
            </button>
          )}
          <p className="section-eyebrow">{t('home.mapEyebrow')}</p>
          <h2 id="tn-map-title">{t('home.mapTitle')}</h2>
          <p>{t('home.mapDescription')}</p>
        </div>
      </div>

      <div className="tn-map-stage">
        <DistrictFinder
          districtNames={TN_DISTRICTS.map((item) => item.name)}
          activeDistrict={activeDistrict}
          onHover={setActiveDistrict}
          onLeave={() => setActiveDistrict('')}
          onSelect={setSelectedDistrict}
        />

        <div className="tn-map-svg-wrap">
          <svg
            className="tn-map-svg"
            viewBox={`0 0 ${TN_MAP_VIEW_W} ${TN_MAP_VIEW_H}`}
            role="img"
            aria-label={t('home.mapAriaLabel')}
          >
            {TN_DISTRICTS.map((item) => {
              const isActive = item.name === activeDistrict;
              const hasData = districtInfo.has(item.name);
              const handlers = {
                onMouseEnter: () => setActiveDistrict(item.name),
                onMouseLeave: () => setActiveDistrict(''),
                onFocus: () => setActiveDistrict(item.name),
                onBlur: () => setActiveDistrict(''),
                onClick: () => setSelectedDistrict(item.name),
                onKeyDown: (event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedDistrict(item.name);
                  }
                },
              };

              if (item.hasBoundary) {
                return (
                  <g
                    key={item.name}
                    className={`tn-map-district${isActive ? ' is-active' : ''}${hasData ? '' : ' is-empty'}`}
                    tabIndex={0}
                    role="button"
                    aria-label={districtName(item.name)}
                    {...handlers}
                  >
                    <path className="tn-map-district-shape" d={item.path} />
                    <text className="tn-map-district-label" x={item.cx} y={item.cy}>{item.short}</text>
                  </g>
                );
              }

              return (
                <g
                  key={item.name}
                  className={`tn-map-district tn-map-marker-district${isActive ? ' is-active' : ''}${hasData ? '' : ' is-empty'}`}
                  transform={`translate(${item.cx}, ${item.cy})`}
                  tabIndex={0}
                  role="button"
                  aria-label={districtName(item.name)}
                  {...handlers}
                >
                  <circle className="tn-map-marker-halo" r={isActive ? 11 : 0} />
                  <circle className="tn-map-marker-dot" r={isActive ? 5 : 3.4} />
                  <text className="tn-map-district-label tn-map-marker-label" x="0" y="-8">{item.short}</text>
                </g>
              );
            })}
          </svg>

          {active && activeEntry && (
            <div
              className={`tn-map-tooltip side-${tooltipSideX} valign-${tooltipSideY}`}
              style={{ left: `${(activeEntry.cx / TN_MAP_VIEW_W) * 100}%`, top: `${(activeEntry.cy / TN_MAP_VIEW_H) * 100}%` }}
            >
              <span className="tn-map-tooltip-kicker">{t('home.mapDistrictLabel')}</span>
              <h3>{districtName(activeDistrict)}</h3>

              <div className="tn-map-tooltip-row">
                <span>{t('home.mapConstituencyLabel')}</span>
                <b>{representative ? representative.name : '—'}</b>
              </div>
              <div className="tn-map-tooltip-row">
                <span>{t('home.mapMlaLabel')}</span>
                <b>{representative ? (memberDisplayName(representative) || t('common.vacantSeat')) : '—'}</b>
              </div>
              {representative && (
                <span className={`district-party-dot ${partyClassName(representative)}`}>
                  <i aria-hidden="true" /> {partyDisplayName(representative) || t('common.vacant')}
                </span>
              )}
              <div className="tn-map-tooltip-row">
                <span>{t('home.mapCollectorLabel')}</span>
                <b>{active.collector?.collector_name || '—'}</b>
              </div>
              {activeSeats.length > 1 && (
                <p className="tn-map-tooltip-more">{t('home.mapMoreSeats', { count: activeSeats.length })}</p>
              )}
            </div>
          )}
        </div>

        <div className="tn-map-rail tn-map-rail-parties">
          <h3>{t('home.mapPartyTallyTitle')}</h3>
          {partySeatCounts.length === 0 ? (
            <p className="tn-map-finder-empty">{t('home.mapPartyTallyEmpty')}</p>
          ) : (
            <BarChart items={partySeatCounts.map(([party, count]) => ({ label: party, value: count }))} />
          )}
        </div>
      </div>

      {selectedDistrict && (
        <DistrictDetailModal
          district={selectedDistrict}
          seats={selectedInfo?.seats || []}
          collector={selectedInfo?.collector}
          onClose={() => setSelectedDistrict('')}
        />
      )}
    </section>
  );
}
