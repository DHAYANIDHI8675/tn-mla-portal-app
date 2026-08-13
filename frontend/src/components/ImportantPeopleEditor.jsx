import { Link } from 'react-router-dom';
import { useAdminAuth } from '../auth/AdminAuthContext.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const MAX_PEOPLE = 4;

/**
 * Public, read-only presentation of admin-published contacts. Editing moved to
 * the protected admin console so normal visitors can never alter these rows.
 */
export default function ImportantPeopleEditor({ people = [] }) {
  const { t } = useLanguage();
  const { isAuthenticated } = useAdminAuth();
  const published = people.slice(0, MAX_PEOPLE);

  return (
    <section className="people-panel" aria-labelledby="important-people-title">
      <div className="people-panel-heading">
        <div>
          <p className="section-eyebrow">{t('people.eyebrow')}</p>
          <h2 id="important-people-title">{t('people.title')}</h2>
          <p>{t('people.description')}</p>
        </div>
        <span className="people-count">{t('people.count', { count: published.length, max: MAX_PEOPLE })}</span>
      </div>

      {published.length > 0 ? (
        <div className="people-card-grid" aria-label={t('people.savedContacts')}>
          {published.map((person, index) => (
            <article className="important-person-card" key={person.id || `${person.name}-${index}`}>
              <p className="important-person-role">{person.role || t('people.roleUnknown')}</p>
              <h3>{person.name}</h3>
              <div className="important-person-links">
                {person.phone && <a href={`tel:${person.phone.replace(/[^+\d]/g, '')}`}>{person.phone}</a>}
                {person.email && <a href={`mailto:${person.email}`}>{person.email}</a>}
              </div>
              {person.info && <p className="important-person-info">{person.info}</p>}
            </article>
          ))}
        </div>
      ) : (
        <div className="people-public-empty">
          <span aria-hidden="true">◇</span>
          <p>{t('people.empty')}</p>
        </div>
      )}

      {isAuthenticated && (
        <Link className="people-admin-link no-print" to="/admin">
          {t('people.manageAdmin')} <span aria-hidden="true">→</span>
        </Link>
      )}
    </section>
  );
}

