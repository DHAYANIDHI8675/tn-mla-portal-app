import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName, partyClassName, partyDisplayName } from '../utils/memberDisplay.js';
import MlaAvatar from './MlaAvatar.jsx';

export default function DistrictDetailModal({ district, seats, collector, onClose }) {
  const { districtName, t } = useLanguage();
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const sortedSeats = [...(seats || [])].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="tn-map-modal-layer" role="dialog" aria-modal="true" aria-label={districtName(district)}>
      <button type="button" className="tn-map-modal-scrim" aria-label={t('home.mapModalClose')} onClick={onClose} />

      <div className="tn-map-modal">
        <div className="tn-map-modal-topbar">
          <button type="button" ref={closeRef} className="tn-map-modal-back" onClick={onClose}>
            <span aria-hidden="true">←</span> {t('home.mapModalBack')}
          </button>
        </div>
        <div className="tn-map-modal-header">
          <div>
            <span className="tn-map-modal-kicker">{t('home.mapDistrictLabel')}</span>
            <h2>{districtName(district)}</h2>
            <p>
              {sortedSeats.length > 0
                ? t('home.mapModalSeats', { count: sortedSeats.length })
                : t('home.mapModalEmpty')}
            </p>
          </div>
          <button
            type="button"
            className="tn-map-modal-close"
            onClick={onClose}
            aria-label={t('home.mapModalClose')}
          >
            ✕
          </button>
        </div>

        <div className="tn-map-modal-body">
          {collector && (
            <div className="tn-map-modal-collector">
              <div className="collector-photo tn-map-modal-collector-photo">
                {collector.photo_url ? (
                  <img src={collector.photo_url} alt="" loading="lazy" />
                ) : (
                  <span aria-hidden="true">{(collector.collector_name || 'C').charAt(0)}</span>
                )}
              </div>
              <div className="tn-map-modal-collector-body">
                <span className="tn-map-modal-collector-label">{t('home.mapCollectorLabel')}</span>
                <b>{collector.collector_name}</b>
                <div className="tn-map-modal-collector-contact">
                  {collector.office_phone && (
                    <a href={`tel:${collector.office_phone.replace(/[^+\d]/g, '')}`}>{collector.office_phone}</a>
                  )}
                  {collector.email && <a href={`mailto:${collector.email}`}>{collector.email}</a>}
                </div>
                {collector.office_address && (
                  <p className="tn-map-modal-collector-address">{collector.office_address}</p>
                )}
              </div>
              {collector.official_url && (
                <a
                  className="tn-map-modal-collector-link"
                  href={collector.official_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('collectors.officialSource')} <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
          )}

          {sortedSeats.length === 0 ? (
            <p className="tn-map-modal-empty">{t('home.mapModalEmpty')}</p>
          ) : (
            <ul className="tn-map-modal-seat-list">
              {sortedSeats.map((seat) => {
                const name = memberDisplayName(seat);
                return (
                  <li key={seat.id} className="tn-map-modal-seat">
                    <div className="tn-map-modal-seat-avatar">
                      <MlaAvatar c={seat} className="mla-card-avatar" decorative />
                    </div>
                    <div className="tn-map-modal-seat-body">
                      <div className="tn-map-modal-seat-top">
                        <span className="tn-map-modal-seat-ac">
                          {t('card.acNumber')} {String(seat.id).padStart(3, '0')}
                        </span>
                        <span className={`mla-status ${name ? 'is-seated' : 'is-vacant'}`}>
                          {name ? t('common.seated') : t('common.vacant')}
                        </span>
                      </div>
                      <h3>{seat.name}</h3>
                      <p className="tn-map-modal-seat-mla">{name || t('common.vacantSeat')}</p>
                      <span className={`mla-party-tag ${partyClassName(seat)}`}>
                        <i aria-hidden="true" />
                        {name ? (partyDisplayName(seat) || t('common.independent')) : t('card.vacantPending')}
                      </span>
                    </div>
                    <Link
                      className="tn-map-modal-seat-link"
                      to={`/mlas/${seat.id}`}
                      aria-label={t('card.openProfile', { name: name || seat.name })}
                    >
                      <span>{t('card.viewProfile')}</span>
                      <span aria-hidden="true">↗</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <button type="button" className="tn-map-modal-back tn-map-modal-back-bottom" onClick={onClose}>
            <span aria-hidden="true">←</span> {t('home.mapModalBack')}
          </button>
        </div>
      </div>
    </div>
  );
}
