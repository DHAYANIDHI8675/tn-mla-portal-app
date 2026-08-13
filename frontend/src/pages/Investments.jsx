import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import SearchableSelect from '../components/SearchableSelect.jsx';

const EMPTY_FILTERS = {
  district: '',
  sector: '',
  status: '',
  specialization: '',
  careerType: '',
  q: '',
};

function formatNumber(value) {
  return new Intl.NumberFormat('en-IN').format(value || 0);
}

function ProjectCard({ project, t }) {
  const paths = project.career_paths || [];
  return (
    <article className="investment-card">
      <div className="investment-card-topline">
        <span className="investment-sector">{project.sector}</span>
        <span className="investment-status">{project.status}</span>
      </div>
      <h2>{project.company_name}</h2>
      <h3>{project.project_name}</h3>
      <p className="investment-location">
        <span aria-hidden="true">⌖</span>{' '}
        {project.districts.length ? project.districts.join(' · ') : t('investments.statewide')}
      </p>
      <p className="investment-summary">{project.project_summary}</p>

      <div className="investment-metrics">
        <div>
          <span>{t('investments.investment')}</span>
          <strong>{project.investment_display || t('investments.notDisclosed')}</strong>
        </div>
        <div>
          <span>{t('investments.jobs')}</span>
          <strong>{project.projected_jobs ? formatNumber(project.projected_jobs) : t('investments.notPublished')}</strong>
        </div>
      </div>

      <div className="career-chip-list" aria-label={t('investments.relatedSpecializations')}>
        {paths.slice(0, 5).map((path) => (
          <span className={path.demand_level === 'High' ? 'career-chip high' : 'career-chip'} key={path.id}>
            {path.specialization.name}
          </span>
        ))}
        {paths.length > 5 && <span className="career-chip more">+{paths.length - 5}</span>}
      </div>

      <div className="investment-card-footer">
        <span>{t('investments.verified', { date: project.verified_as_of })}</span>
        <Link to={`/investments/${project.id}`}>{t('investments.viewProject')} →</Link>
      </div>
    </article>
  );
}

export default function Investments() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [summary, setSummary] = useState(null);
  const [projects, setProjects] = useState([]);
  const [searchProjects, setSearchProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(() => ({
    ...EMPTY_FILTERS,
    district: searchParams.get('district') || '',
    specialization: searchParams.get('specialization') || '',
    careerType: searchParams.get('careerType') || '',
  }));

  useEffect(() => {
    Promise.all([api.getInvestmentMeta(), api.getInvestmentSummary(), api.getInvestments()])
      .then(([metadata, stats, allProjects]) => {
        setMeta(metadata);
        setSummary(stats);
        setSearchProjects(allProjects);
      })
      .catch(() => setError(t('investments.loadError')));
  }, [t]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.getInvestments(filters)
      .then((rows) => {
        if (active) setProjects(rows);
      })
      .catch(() => {
        if (active) setError(t('investments.loadError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [filters, t]);

  const districtCounts = summary?.projects_by_district || {};
  const selectedSpecialization = useMemo(
    () => meta?.specializations.find((item) => item.slug === filters.specialization),
    [filters.specialization, meta],
  );
  const projectSearchOptions = useMemo(() => searchProjects.map((project) => ({
    value: project.project_name,
    label: project.company_name,
    meta: `${project.project_name} · ${project.districts.length ? project.districts.join(', ') : t('investments.statewide')}`,
    keywords: `${project.project_name} ${project.sector} ${project.sub_sector || ''} ${project.location_detail}`,
  })), [searchProjects, t]);

  function updateFilter(key, value) {
    const next = { ...filters, [key]: value };
    setFilters(next);
    const params = {};
    if (next.district) params.district = next.district;
    if (next.specialization) params.specialization = next.specialization;
    if (next.careerType) params.careerType = next.careerType;
    setSearchParams(params, { replace: true });
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS);
    setSearchParams({}, { replace: true });
  }

  return (
    <>
      <section className="investments-hero">
        <div className="wrap investments-hero-inner">
          <div>
            <p className="eyebrow">{t('investments.eyebrow')}</p>
            <h1>{t('investments.title')}</h1>
            <p>{t('investments.description')}</p>
            <div className="hero-actions">
              <a className="btn btn-light" href="#investment-explorer">{t('investments.explore')}</a>
              <Link className="btn btn-outline-light" to="/careers">{t('investments.careerGuide')}</Link>
            </div>
          </div>
          {summary && (
            <div className="investment-hero-stats">
              <div><strong>{summary.total_projects}</strong><span>{t('investments.projects')}</span></div>
              <div><strong>{summary.districts_covered}</strong><span>{t('investments.covered')}</span></div>
              <div><strong>₹{formatNumber(summary.total_announced_investment_crore)} Cr</strong><span>{t('investments.publishedInvestment')}</span></div>
              <div><strong>{formatNumber(summary.total_projected_jobs)}+</strong><span>{t('investments.projectedJobs')}</span></div>
            </div>
          )}
        </div>
      </section>

      <section className="investment-notice wrap" role="note">
        <span className="notice-icon" aria-hidden="true">i</span>
        <div>
          <strong>{t('investments.noticeTitle')}</strong>
          <p>{t('investments.noticeText')}</p>
        </div>
      </section>

      <section className="section wrap district-investment-section">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">{t('investments.districtView')}</p>
            <h2>{t('investments.chooseDistrict')}</h2>
          </div>
          {filters.district && (
            <button className="text-button" onClick={() => updateFilter('district', '')}>
              {t('investments.showAllDistricts')}
            </button>
          )}
        </div>
        <div className="district-investment-grid">
          {(meta?.districts || []).map((district) => (
            <button
              className={`district-investment-tile${filters.district === district ? ' active' : ''}`}
              key={district}
              onClick={() => updateFilter('district', filters.district === district ? '' : district)}
            >
              <span>{district}</span>
              <strong>{districtCounts[district] || 0}</strong>
              <small>{(districtCounts[district] || 0) === 1 ? t('investments.project') : t('investments.projects')}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="section investment-explorer" id="investment-explorer">
        <div className="wrap">
          <div className="investment-filter-panel">
            <div className="investment-filter-heading">
              <div>
                <p className="eyebrow">{t('investments.filters')}</p>
                <h2>{t('investments.findProjects')}</h2>
              </div>
              <button className="text-button" onClick={resetFilters}>{t('investments.reset')}</button>
            </div>
            <div className="investment-filter-grid">
              <label>
                <span>{t('common.search')}</span>
                <SearchableSelect
                  id="investment-project-search"
                  value={filters.q}
                  onChange={(value) => updateFilter('q', value)}
                  options={projectSearchOptions}
                  placeholder={t('investments.searchPlaceholder')}
                  emptyOptionLabel={t('investments.allProjects')}
                />
              </label>
              <label>
                <span>{t('common.district')}</span>
                <select className="input" value={filters.district} onChange={(event) => updateFilter('district', event.target.value)}>
                  <option value="">{t('investments.allDistricts')}</option>
                  {(meta?.districts || []).map((district) => <option key={district}>{district}</option>)}
                </select>
              </label>
              <label>
                <span>{t('investments.sector')}</span>
                <select className="input" value={filters.sector} onChange={(event) => updateFilter('sector', event.target.value)}>
                  <option value="">{t('investments.allSectors')}</option>
                  {(meta?.sectors || []).map((sector) => <option key={sector}>{sector}</option>)}
                </select>
              </label>
              <label>
                <span>{t('investments.status')}</span>
                <select className="input" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
                  <option value="">{t('investments.allStatuses')}</option>
                  {(meta?.statuses || []).map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
              <label>
                <span>{t('investments.careerType')}</span>
                <select className="input" value={filters.careerType} onChange={(event) => updateFilter('careerType', event.target.value)}>
                  <option value="">{t('investments.allCareerTypes')}</option>
                  {(meta?.career_types || []).map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>
              <label>
                <span>{t('investments.specialization')}</span>
                <select className="input" value={filters.specialization} onChange={(event) => updateFilter('specialization', event.target.value)}>
                  <option value="">{t('investments.allSpecializations')}</option>
                  {(meta?.specializations || []).map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}
                </select>
              </label>
            </div>
          </div>

          <div className="investment-results-heading">
            <div>
              <h2>{filters.district || selectedSpecialization?.name || t('investments.allProjects')}</h2>
              <p>{t('investments.showing', { count: projects.length })}</p>
            </div>
            <Link to="/careers" className="text-link">{t('investments.browseSpecializations')} →</Link>
          </div>

          {loading && <p className="empty-state">{t('common.loading')}</p>}
          {error && <p className="empty-state">{error}</p>}
          {!loading && !error && projects.length === 0 && (
            <div className="empty-state investment-empty">
              <strong>{t('investments.noProjects')}</strong>
              <p>{t('investments.noProjectsHelp')}</p>
              <button className="btn btn-primary" onClick={resetFilters}>{t('investments.clearFilters')}</button>
            </div>
          )}
          {!loading && !error && (
            <div className="investment-grid">
              {projects.map((project) => <ProjectCard project={project} t={t} key={project.id} />)}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
