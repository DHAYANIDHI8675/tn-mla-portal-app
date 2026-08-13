import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import SearchableSelect from '../components/SearchableSelect.jsx';

function CollectorPhoto({ collector }) {
  const [failed, setFailed] = useState(false);
  const initial = collector.collector_name.replace(/^(Dr\.|Thiru\.|Tmt\.)\s*/i, '').charAt(0) || 'C';

  return (
    <div className="collector-photo">
      {!failed && collector.photo_url ? (
        <img
          src={collector.photo_url}
          alt={collector.collector_name}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </div>
  );
}

export default function Collectors() {
  const { districtName, t } = useLanguage();
  const [collectors, setCollectors] = useState([]);
  const [selectedCollectorId, setSelectedCollectorId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getCollectors()
      .then(setCollectors)
      .catch(() => setError(t('collectors.loadError')))
      .finally(() => setLoading(false));
  }, [t]);

  const filtered = useMemo(() => {
    if (!selectedCollectorId) return collectors;
    return collectors.filter((collector) => String(collector.id) === String(selectedCollectorId));
  }, [collectors, selectedCollectorId]);
  const collectorOptions = useMemo(() => collectors.map((collector) => ({
    value: String(collector.id),
    label: districtName(collector.district),
    meta: collector.collector_name,
    keywords: `${collector.district} ${collector.collector_name}`,
  })), [collectors, districtName]);

  return (
    <>
      <section className="collectors-hero">
        <div className="wrap collectors-hero-inner">
          <div>
            <p className="eyebrow">{t('collectors.eyebrow')}</p>
            <h1>{t('collectors.title')}</h1>
            <p>{t('collectors.description')}</p>
          </div>
          <div className="collectors-count"><strong>38</strong><span>{t('home.districts')}</span></div>
        </div>
      </section>

      <section className="section wrap collectors-section">
        <div className="collectors-toolbar">
          <label htmlFor="collector-search">{t('common.search')}</label>
          <SearchableSelect
            id="collector-search"
            value={selectedCollectorId}
            onChange={setSelectedCollectorId}
            options={collectorOptions}
            placeholder={t('collectors.searchPlaceholder')}
            emptyOptionLabel={t('collectors.allCollectors')}
          />
          {!loading && !error && <p>{t('collectors.showing', { count: filtered.length })}</p>}
        </div>

        {loading && <p className="empty-state">{t('common.loading')}</p>}
        {error && <p className="empty-state">{error}</p>}
        {!loading && !error && filtered.length === 0 && (
          <p className="empty-state">{t('collectors.noMatch')}</p>
        )}

        <div className="collectors-grid">
          {filtered.map((collector) => (
            <article className="collector-card" key={collector.id}>
              <CollectorPhoto collector={collector} />
              <div className="collector-card-body">
                <p className="collector-district">{districtName(collector.district)} {t('common.district')}</p>
                <h2>{collector.collector_name}</h2>
                <p className="collector-designation">{t('collectors.designation')}</p>

                <dl className="collector-contact-list">
                  <div>
                    <dt>{t('collectors.officeAddress')}</dt>
                    <dd>{collector.office_address}</dd>
                  </div>
                  <div>
                    <dt>{t('collectors.email')}</dt>
                    <dd><a href={`mailto:${collector.email}`}>{collector.email}</a></dd>
                  </div>
                  <div>
                    <dt>{t('collectors.officePhone')}</dt>
                    <dd><a href={`tel:${collector.office_phone.replace(/[^+\d]/g, '')}`}>{collector.office_phone}</a></dd>
                  </div>
                </dl>

                <div className="collector-card-footer">
                  <a href={collector.official_url} target="_blank" rel="noreferrer">
                    {t('collectors.officialSource')} <span aria-hidden="true">↗</span>
                  </a>
                  <span>{t('collectors.verified', { date: collector.verified_as_of })}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
