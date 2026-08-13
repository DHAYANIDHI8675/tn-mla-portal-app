import { useMemo, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext.jsx';

export default function DistrictFinder({ districtNames, activeDistrict, onHover, onLeave, onSelect }) {
  const { districtName, t } = useLanguage();
  const [query, setQuery] = useState('');

  const sortedDistricts = useMemo(
    () => [...districtNames].sort((a, b) => districtName(a).localeCompare(districtName(b), undefined, { sensitivity: 'base' })),
    [districtNames, districtName],
  );

  const filtered = useMemo(() => {
    const wanted = query.trim().toLocaleLowerCase();
    if (!wanted) return sortedDistricts;
    return sortedDistricts.filter((name) => districtName(name).toLocaleLowerCase().includes(wanted));
  }, [sortedDistricts, query, districtName]);

  return (
    <div className="tn-map-rail tn-map-rail-finder">
      <h3>{t('home.mapFinderTitle')}</h3>
      <input
        type="text"
        className="input tn-map-finder-input"
        placeholder={t('home.mapFinderPlaceholder')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label={t('home.mapFinderPlaceholder')}
      />
      {filtered.length === 0 ? (
        <p className="tn-map-finder-empty">{t('home.mapFinderEmpty')}</p>
      ) : (
        <ul className="tn-map-finder-list">
          {filtered.map((name) => (
            <li key={name}>
              <button
                type="button"
                className={name === activeDistrict ? 'is-active' : ''}
                onMouseEnter={() => onHover(name)}
                onMouseLeave={onLeave}
                onFocus={() => onHover(name)}
                onBlur={onLeave}
                onClick={() => onSelect(name)}
              >
                {districtName(name)}
                <span aria-hidden="true">→</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
