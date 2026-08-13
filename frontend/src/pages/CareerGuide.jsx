import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import SearchableSelect from '../components/SearchableSelect.jsx';

export default function CareerGuide() {
  const { t } = useLanguage();
  const [specializations, setSpecializations] = useState([]);
  const [projects, setProjects] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [careerType, setCareerType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.getCareerSpecializations(), api.getInvestments()])
      .then(([paths, investmentRows]) => {
        setSpecializations(paths);
        setProjects(investmentRows);
      })
      .catch(() => setError(t('careers.loadError')))
      .finally(() => setLoading(false));
  }, [t]);

  const projectCounts = useMemo(() => {
    const counts = {};
    projects.forEach((project) => {
      project.career_paths.forEach((path) => {
        const slug = path.specialization.slug;
        counts[slug] = (counts[slug] || 0) + 1;
      });
    });
    return counts;
  }, [projects]);

  const categories = useMemo(() => [...new Set(specializations.map((item) => item.category))], [specializations]);
  const careerTypes = useMemo(() => [...new Set(specializations.map((item) => item.career_type))], [specializations]);
  const specializationOptions = useMemo(() => specializations.map((item) => ({
    value: item.name,
    label: item.name,
    meta: `${item.category} · ${item.career_type}`,
    keywords: [...item.role_examples, ...item.typical_qualifications, ...item.core_skills].join(' '),
  })), [specializations]);
  const filtered = useMemo(() => {
    const wanted = query.trim().toLowerCase();
    return specializations.filter((item) => {
      if (category && item.category !== category) return false;
      if (careerType && item.career_type !== careerType) return false;
      if (!wanted) return true;
      const haystack = [
        item.name,
        item.category,
        item.career_type,
        ...item.role_examples,
        ...item.typical_qualifications,
        ...item.core_skills,
      ].join(' ').toLowerCase();
      return haystack.includes(wanted);
    });
  }, [careerType, category, query, specializations]);

  return (
    <>
      <section className="career-guide-hero">
        <div className="wrap career-guide-hero-inner">
          <div>
            <p className="eyebrow">{t('careers.eyebrow')}</p>
            <h1>{t('careers.title')}</h1>
            <p>{t('careers.description')}</p>
          </div>
          <div className="career-guide-count"><strong>{specializations.length || 45}</strong><span>{t('careers.specializations')}</span></div>
        </div>
      </section>

      <section className="investment-notice wrap" role="note">
        <span className="notice-icon" aria-hidden="true">i</span>
        <div><strong>{t('careers.noticeTitle')}</strong><p>{t('careers.noticeText')}</p></div>
      </section>

      <section className="section wrap career-guide-section">
        <div className="career-guide-toolbar">
          <label>
            <span>{t('common.search')}</span>
            <SearchableSelect
              id="career-specialization-search"
              value={query}
              onChange={setQuery}
              options={specializationOptions}
              placeholder={t('careers.searchPlaceholder')}
              emptyOptionLabel={t('careers.allSpecializations')}
            />
          </label>
          <label>
            <span>{t('careers.category')}</span>
            <select className="input" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">{t('careers.allCategories')}</option>
              {categories.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>
            <span>{t('investments.careerType')}</span>
            <select className="input" value={careerType} onChange={(event) => setCareerType(event.target.value)}>
              <option value="">{t('investments.allCareerTypes')}</option>
              {careerTypes.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>

        <div className="career-guide-results-heading">
          <div><h2>{t('careers.catalogue')}</h2><p>{t('careers.showing', { count: filtered.length })}</p></div>
          <Link to="/investments" className="text-link">← {t('careers.backProjects')}</Link>
        </div>

        {loading && <p className="empty-state">{t('common.loading')}</p>}
        {error && <p className="empty-state">{error}</p>}
        {!loading && !error && filtered.length === 0 && <p className="empty-state">{t('careers.noMatch')}</p>}

        <div className="career-guide-grid">
          {filtered.map((item) => (
            <article className="career-guide-card" key={item.slug}>
              <div className="career-guide-card-head">
                <div><span>{item.category}</span><h2>{item.name}</h2></div>
                <strong>{projectCounts[item.slug] || 0}<small>{t('careers.mappedProjects')}</small></strong>
              </div>
              <div className="career-guide-card-section">
                <h3>{t('careers.exampleRoles')}</h3>
                <ul>{item.role_examples.map((role) => <li key={role}>{role}</li>)}</ul>
              </div>
              <div className="career-guide-card-section">
                <h3>{t('investmentDetail.qualifications')}</h3>
                <p>{item.typical_qualifications.join(' · ')}</p>
              </div>
              <div className="career-guide-card-section">
                <h3>{t('investmentDetail.skills')}</h3>
                <div className="skill-list">{item.core_skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
              </div>
              <Link className="career-project-link" to={`/investments?specialization=${item.slug}`}>
                {t('careers.viewMatching', { count: projectCounts[item.slug] || 0 })} →
              </Link>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
