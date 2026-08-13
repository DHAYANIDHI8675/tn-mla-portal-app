import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName, partyClassName, partyDisplayName } from '../utils/memberDisplay.js';
import MlaAvatar from './MlaAvatar.jsx';

export default function MlaCard({ c, hasNotes = false, animationIndex = 0, profileMode = false }) {
  const { districtName, reservationName, t } = useLanguage();
  const officialName = memberDisplayName(c);
  const displayName = officialName || t('common.vacantSeat');
  const displayParty = partyDisplayName(c) || t('common.independent');
  const location = t('card.location', {
    constituency: c.name,
    district: districtName(c.district),
  });
  const cardDelay = Math.min(Math.max(animationIndex, 0), 14) * 42;
  const cardStyle = { '--card-delay': `${cardDelay}ms` };

  return (
    <article
      className={`mla-profile-card${c.is_vacant ? ' is-vacant' : ''}${profileMode ? ' is-profile' : ''}`}
      style={cardStyle}
    >
      <div className="mla-card-portrait" aria-hidden="true">
        <MlaAvatar c={c} className="mla-card-avatar" decorative />
        <span className="mla-portrait-ring" />
      </div>

      <div className="mla-profile-card-content">
        <div className="mla-card-topline">
          <span className="mla-district-label">{districtName(c.district)} {t('common.district')}</span>
          <span className={`mla-status ${officialName ? 'is-seated' : 'is-vacant'}`}>
            {officialName ? t('common.seated') : t('common.vacant')}
          </span>
        </div>

        <h2>{displayName}</h2>
        <p className="mla-card-location">{location}</p>

        <div className="mla-card-tags">
          <span className={`mla-party-tag ${partyClassName(c)}`}>
            <i aria-hidden="true" />
            {officialName ? displayParty : t('card.vacantPending')}
          </span>
          <span className="mla-data-chip">{t('card.acNumber')} {String(c.id).padStart(3, '0')}</span>
          <span className="mla-data-chip">{reservationName(c.reservation)}</span>
          {hasNotes && <span className="mla-notes-badge">✎ {t('all.hasNotes')}</span>}
        </div>

        {profileMode && c.ministry && <p className="mla-card-ministry">{c.ministry}</p>}

        {!profileMode ? (
          <Link
            className="mla-profile-link"
            to={`/mlas/${c.id}`}
            aria-label={t('card.openProfile', { name: displayName })}
          >
            <span>{t('card.viewProfile')}</span>
            <span aria-hidden="true">↗</span>
          </Link>
        ) : (
          <p className="mla-profile-source">
            {t('card.verified', { date: c.verified_as_of || '2026-08-07' })}
          </p>
        )}
      </div>
    </article>
  );
}
