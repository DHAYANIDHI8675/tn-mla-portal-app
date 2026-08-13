import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

function ProjectCard({ project, districtName, t }) {
  return (
    <article className="project-card">
      <div className="project-card-top">
        <span className={`project-status project-status-${project.status.replace(/\s+/g, '-').toLowerCase()}`}>
          {project.status}
        </span>
        <span className="project-sector">{project.sector}</span>
      </div>
      <h3>{project.title}</h3>
      <p className="project-district">{districtName(project.district)} {t('common.district')}</p>
      <p className="project-desc">{project.description}</p>
      <dl className="project-stats">
        <div>
          <dt>{t('projects.investment')}</dt>
          <dd>{project.investment_cr > 0 ? `₹${project.investment_cr.toLocaleString('en-IN')} Cr` : '—'}</dd>
        </div>
        <div>
          <dt>{t('projects.jobs')}</dt>
          <dd>{project.expected_jobs > 0 ? `${project.expected_jobs.toLocaleString('en-IN')}+` : '—'}</dd>
        </div>
        <div>
          <dt>{t('projects.completion')}</dt>
          <dd>{project.expected_completion}</dd>
        </div>
      </dl>
      <p className="project-agency">{project.implementing_agency}</p>
      {project.source_url && (
        <a className="project-source-link" href={project.source_url} target="_blank" rel="noopener noreferrer">
          {t('projects.source')}
        </a>
      )}
    </article>
  );
}

export default function UpcomingProjects() {
  const { districtName, t } = useLanguage();
  const [allDistricts, setAllDistricts] = useState([]);
  const [query, setQuery] = useState('');
  const [district, setDistrict] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [careerFilter, setCareerFilter] = useState('all'); // 'all' | 'IT' | 'Non-IT'

  useEffect(() => {
    api.getDistricts()
      .then((d) => setAllDistricts(d.map((x) => x.name)))
      .catch(() => setAllDistricts([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    api.getProjects({ district: district || undefined })
      .then(setProjects)
      .catch(() => setError(t('projects.loadError')))
      .finally(() => setLoading(false));
  }, [district, t]);

  // Sorted, language-aware list of every district name — shown in full (scrollable)
  // when the search box is focused with no typed text yet.
  const sortedDistricts = useMemo(
    () => [...allDistricts].sort((a, b) => districtName(a).localeCompare(districtName(b), 'en')),
    [allDistricts, districtName],
  );

  const suggestions = useMemo(() => {
    if (!query.trim()) return sortedDistricts;
    const q = query.trim().toLowerCase();
    return allDistricts.filter(
      (d) => d.toLowerCase().includes(q) || districtName(d).toLowerCase().includes(q),
    );
  }, [query, allDistricts, sortedDistricts, districtName]);

  function pickDistrict(d) {
    setDistrict(d);
    setQuery(districtName(d));
    setShowSuggestions(false);
  }

  function clearDistrict() {
    setDistrict('');
    setQuery('');
  }

  const itProjects = projects.filter((p) => p.category === 'IT');
  const nonItProjects = projects.filter((p) => p.category === 'Non-IT');
  const showIt = careerFilter === 'all' || careerFilter === 'IT';
  const showNonIt = careerFilter === 'all' || careerFilter === 'Non-IT';

  return (
    <>
      <section className="collectors-hero">
        <div className="wrap collectors-hero-inner">
          <div>
            <p className="eyebrow">{t('projects.eyebrow')}</p>
            <h1>{t('projects.title')}</h1>
            <p>{t('projects.description')}</p>
          </div>
          <div className="collectors-count"><strong>{projects.length}</strong><span>{t('projects.projectsCount')}</span></div>
        </div>
      </section>

      <section className="section wrap">
        <div className="district-search">
          <label htmlFor="project-district-search">{t('projects.searchDistrict')}</label>
          <div className="district-search-box">
            <input
              id="project-district-search"
              className="input"
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); if (!e.target.value) clearDistrict(); }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              placeholder={t('projects.searchDistrictPlaceholder')}
            />
            {district && (
              <button type="button" className="district-clear-btn" onClick={clearDistrict} aria-label={t('projects.clearDistrict')}>
                ✕
              </button>
            )}
            {showSuggestions && suggestions.length > 0 && (
              <div className="nav-results district-suggestions">
                {suggestions.map((d) => (
                  <div key={d} className="nav-result-item" onMouseDown={() => pickDistrict(d)}>
                    {districtName(d)}
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="district-status-text">
            {district ? t('projects.showingDistrict', { district: districtName(district) }) : t('projects.showingAll')}
          </p>
        </div>

        <div className="career-filter">
          <label>{t('projects.careerFilterLabel')}</label>
          <div className="tabs">
            <button type="button" className={`tab-btn ${careerFilter === 'all' ? 'active' : ''}`} onClick={() => setCareerFilter('all')}>
              {t('projects.filterAll')}
            </button>
            <button type="button" className={`tab-btn ${careerFilter === 'IT' ? 'active' : ''}`} onClick={() => setCareerFilter('IT')}>
              {t('projects.filterIt')}
            </button>
            <button type="button" className={`tab-btn ${careerFilter === 'Non-IT' ? 'active' : ''}`} onClick={() => setCareerFilter('Non-IT')}>
              {t('projects.filterNonIt')}
            </button>
          </div>
        </div>

        {loading && <p className="empty-state">{t('common.loading')}</p>}
        {error && <p className="empty-state">{error}</p>}

        {!loading && !error && (
          <div className="career-section">
            <p className="section-eyebrow">{t('projects.careerEyebrow')}</p>
            <h2 className="career-heading">{t('projects.careerTitle')}</h2>
            <p className="career-intro">{t('projects.careerIntro')}</p>

            {showIt && (
            <div className="career-subsection">
              <h3 className="career-subheading">
                <span className="career-tag career-tag-it">{t('projects.itTag')}</span>
                {t('projects.itProjects')} <span className="career-count">({itProjects.length})</span>
              </h3>
              {itProjects.length === 0 ? (
                <p className="empty-state">{district ? t('projects.noProjectsDistrict', { district: districtName(district) }) : t('projects.noProjects')}</p>
              ) : (
                <div className="projects-grid">
                  {itProjects.map((p) => (
                    <ProjectCard key={p.id} project={p} districtName={districtName} t={t} />
                  ))}
                </div>
              )}
            </div>
            )}

            {showNonIt && (
            <div className="career-subsection">
              <h3 className="career-subheading">
                <span className="career-tag career-tag-nonit">{t('projects.nonItTag')}</span>
                {t('projects.nonItProjects')} <span className="career-count">({nonItProjects.length})</span>
              </h3>
              {nonItProjects.length === 0 ? (
                <p className="empty-state">{district ? t('projects.noProjectsDistrict', { district: districtName(district) }) : t('projects.noProjects')}</p>
              ) : (
                <div className="projects-grid">
                  {nonItProjects.map((p) => (
                    <ProjectCard key={p.id} project={p} districtName={districtName} t={t} />
                  ))}
                </div>
              )}
            </div>
            )}

            <p className="project-sample-note">{t('projects.sourceNote')}</p>
          </div>
        )}
      </section>
    </>
  );
}
