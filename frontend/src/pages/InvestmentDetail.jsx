import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

function formatNumber(value) {
  return new Intl.NumberFormat('en-IN').format(value || 0);
}

export default function InvestmentDetail() {
  const { id } = useParams();
  const { t } = useLanguage();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getInvestment(id)
      .then(setProject)
      .catch(() => setError(t('investmentDetail.notFound')))
      .finally(() => setLoading(false));
  }, [id, t]);

  const groupedPaths = useMemo(() => {
    const groups = {};
    (project?.career_paths || []).forEach((path) => {
      const key = path.specialization.category;
      if (!groups[key]) groups[key] = [];
      groups[key].push(path);
    });
    return groups;
  }, [project]);

  if (loading) return <p className="empty-state">{t('common.loading')}</p>;
  if (error || !project) return <p className="empty-state">{error || t('investmentDetail.notFound')}</p>;

  return (
    <>
      <section className="investment-detail-hero">
        <div className="wrap">
          <Link className="back-link" to="/investments">← {t('investmentDetail.back')}</Link>
          <div className="investment-detail-title-row">
            <div>
              <div className="investment-card-topline">
                <span className="investment-sector">{project.sector}</span>
                <span className="investment-status">{project.status}</span>
              </div>
              <p className="eyebrow">{project.company_name}</p>
              <h1>{project.project_name}</h1>
              <p className="investment-detail-location">
                {project.districts.length ? project.districts.join(' · ') : t('investments.statewide')} — {project.location_detail}
              </p>
            </div>
            <div className="verified-stamp">
              <span>✓</span>
              <strong>{t('investmentDetail.sourceChecked')}</strong>
              <small>{project.verified_as_of}</small>
            </div>
          </div>
        </div>
      </section>

      <section className="section wrap investment-detail-layout">
        <div className="investment-detail-main">
          <div className="investment-detail-metrics">
            <div><span>{t('investments.investment')}</span><strong>{project.investment_display || t('investments.notDisclosed')}</strong></div>
            <div><span>{t('investments.jobs')}</span><strong>{project.projected_jobs ? `${formatNumber(project.projected_jobs)}+` : t('investments.notPublished')}</strong></div>
            <div><span>{t('investmentDetail.announced')}</span><strong>{project.announcement_date}</strong></div>
            <div><span>{t('investmentDetail.projectType')}</span><strong>{project.project_type}</strong></div>
          </div>

          <article className="detail-panel">
            <p className="eyebrow">{t('investmentDetail.projectOverview')}</p>
            <h2>{t('investmentDetail.whatAnnounced')}</h2>
            <p>{project.project_summary}</p>
            <dl className="project-facts">
              <div><dt>{t('investmentDetail.location')}</dt><dd>{project.location_detail}</dd></div>
              <div><dt>{t('investmentDetail.timeline')}</dt><dd>{project.expected_timeline || t('investments.notPublished')}</dd></div>
              <div><dt>{t('investmentDetail.jobsScope')}</dt><dd>{project.jobs_scope || t('investments.notPublished')}</dd></div>
            </dl>
          </article>

          <div className="investment-notice detail-notice" role="note">
            <span className="notice-icon" aria-hidden="true">!</span>
            <div><strong>{t('investmentDetail.careerNotice')}</strong><p>{project.recruitment_note}</p></div>
          </div>

          <section className="career-path-section">
            <p className="eyebrow">{t('investmentDetail.careerEyebrow')}</p>
            <h2>{t('investmentDetail.careerTitle')}</h2>
            <p>{t('investmentDetail.careerDescription')}</p>

            {Object.entries(groupedPaths).map(([category, paths]) => (
              <div className="career-category-group" key={category}>
                <h3>{category}</h3>
                <div className="career-path-grid">
                  {paths.map((path) => (
                    <article className="career-path-card" key={path.id}>
                      <div className="career-path-card-title">
                        <h4>{path.specialization.name}</h4>
                        <span className={path.demand_level === 'High' ? 'demand high' : 'demand'}>{path.demand_level}</span>
                      </div>
                      <div>
                        <strong>{t('investmentDetail.roles')}</strong>
                        <p>{path.specialization.role_examples.join(' · ')}</p>
                      </div>
                      <div>
                        <strong>{t('investmentDetail.qualifications')}</strong>
                        <p>{path.specialization.typical_qualifications.join(' · ')}</p>
                      </div>
                      <div>
                        <strong>{t('investmentDetail.skills')}</strong>
                        <div className="skill-list">{path.specialization.core_skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </section>
        </div>

        <aside className="investment-source-panel">
          <p className="eyebrow">{t('investmentDetail.verification')}</p>
          <h2>{t('investmentDetail.source')}</h2>
          <p>{project.source_title}</p>
          <dl>
            <div><dt>{t('investmentDetail.sourceType')}</dt><dd>{project.source_type}</dd></div>
            <div><dt>{t('investmentDetail.published')}</dt><dd>{project.source_published_date || t('investments.notPublished')}</dd></div>
            <div><dt>{t('investmentDetail.checked')}</dt><dd>{project.verified_as_of}</dd></div>
          </dl>
          <a className="btn btn-primary btn-block" href={project.source_url} target="_blank" rel="noreferrer">
            {t('investmentDetail.openSource')} ↗
          </a>
          {project.company_careers_url && (
            <a className="btn btn-secondary btn-block" href={project.company_careers_url} target="_blank" rel="noreferrer">
              {t('investmentDetail.officialCareers')} ↗
            </a>
          )}
          <small>{t('investmentDetail.careersReminder')}</small>
        </aside>
      </section>
    </>
  );
}
