import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import ImportantPeopleEditor from '../components/ImportantPeopleEditor.jsx';
import MlaCard from '../components/MlaCard.jsx';
import { memberDisplayName, partyDisplayName } from '../utils/memberDisplay.js';
import { useAdminAuth } from '../auth/AdminAuthContext.jsx';

export default function MlaDetail({ notes }) {
  const { formatDate, t } = useLanguage();
  const { id } = useParams();
  const { isAuthenticated } = useAdminAuth();
  const [c, setC] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState({ qualification: '', email: '', phone: '', notes: '' });

  useEffect(() => {
    setC(null);
    setNotFound(false);
    api.getMla(id)
      .then((data) => {
        setC(data);
        const entry = isAuthenticated ? notes.getEntry(id) || {} : {};
        setForm({
          qualification: entry.qualification || '',
          email: entry.email || '',
          phone: entry.phone || '',
          notes: entry.notes || '',
        });
      })
      .catch(() => setNotFound(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isAuthenticated]);

  if (notFound) {
    return (
      <div className="wrap section">
        <div className="empty-state">{t('detail.notFound')} <Link to="/mlas">{t('detail.backAll')}</Link></div>
      </div>
    );
  }
  if (!c) return <div className="wrap section"><p className="meta">{t('common.loading')}</p></div>;

  const entry = isAuthenticated ? notes.getEntry(id) || {} : {};
  const officialName = memberDisplayName(c);
  const displayParty = partyDisplayName(c);

  function saveForm(e) {
    e.preventDefault();
    if (!isAuthenticated) return;
    notes.setEntry(id, form);
  }

  function clearForm() {
    if (!isAuthenticated) return;
    notes.deleteEntry(id);
    setForm({ qualification: '', email: '', phone: '', notes: '' });
  }

  return (
    <>
      <div className="wrap section no-print" style={{ paddingBottom: 0 }}>
        <Link to="/mlas" style={{ fontSize: '0.8rem', color: 'var(--verdigris)', textDecoration: 'none' }}>
          ← {t('detail.backAll')}
        </Link>
      </div>
      <div className="wrap section" style={{ paddingTop: '0.75rem' }}>
        <MlaCard c={c} hasNotes={isAuthenticated && Boolean(entry.updatedAt)} profileMode />
        {isAuthenticated && entry.updatedAt && (
          <p className="detail-last-edited">{t('detail.lastEdited', { date: formatDate(entry.updatedAt) })}</p>
        )}

        {!officialName && (
          <div className="vacancy-box" style={{ marginBottom: '1.5rem' }}>
            <p className="vtitle">{t('detail.currentVacancy')}</p>
            <p>{c.status_note || t('detail.pendingElection')}</p>
            {(c.election_winner || c.election_party) && (
              <div className="detail-rows">
                <div className="detail-row">
                  <span className="detail-label">{t('detail.electionWinner')}</span>
                  <span className="detail-value">{c.election_winner || t('detail.notOnFile')}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">{t('detail.electionParty')}</span>
                  <span className="detail-value">{c.election_party || t('detail.notOnFile')}</span>
                </div>
              </div>
            )}
            {c.election_result_url && (
              <a className="official-link" href={c.election_result_url} target="_blank" rel="noreferrer">
                {t('detail.eciResult')} <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        )}

        {officialName && (
          <>
            <div className="dash-card" style={{ marginBottom: '1.5rem' }}>
              <h3>{t('detail.biography')}</h3>
              <p className="detail-bio">
                {c.bio || <span className="details-empty">{t('detail.noBiography')}</span>}
              </p>
              <h3 style={{ marginTop: '1.25rem' }}>{t('detail.glance')}</h3>
              <div className="detail-rows">
                {[
                  [t('detail.dob'), c.dob],
                  [t('detail.education'), c.education],
                  [t('detail.occupation'), c.occupation],
                  [t('detail.party'), displayParty],
                ].map(([label, value]) => (
                  <div className="detail-row" key={label}>
                    <span className="detail-label">{label}</span>
                    <span className="detail-value">{value || <span className="details-empty">{t('detail.notOnFile')}</span>}</span>
                  </div>
                ))}
                {isAuthenticated && (
                  <div className="detail-row">
                    <span className="detail-label">{t('detail.qualificationNotes')}</span>
                    <span className="detail-value">{entry.qualification || <span className="details-empty">{t('detail.notOnFile')}</span>}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="dash-card" style={{ marginBottom: '1.5rem' }}>
              <h3>{t('detail.contact')}</h3>
              {c.verified_office_phone || c.verified_office_address || c.official_email || c.official_profile_url ? (
                <div className="verified-box">
                  <p className="vtitle">{t('detail.verifiedContact')}</p>
                  {c.verified_office_phone && (
                    <div className="detail-row" style={{ border: 'none', padding: '2px 0' }}>
                      <span className="detail-label">{t('detail.officePhone')}</span>
                      <a className="detail-value" href={`tel:${c.verified_office_phone.replace(/[^+\d]/g, '')}`}>{c.verified_office_phone}</a>
                    </div>
                  )}
                  {c.verified_office_address && (
                    <div className="detail-row" style={{ border: 'none', padding: '2px 0' }}>
                      <span className="detail-label">{t('detail.officeAddress')}</span>
                      <span className="detail-value">{c.verified_office_address}</span>
                    </div>
                  )}
                  {c.official_email && (
                    <div className="detail-row" style={{ border: 'none', padding: '2px 0' }}>
                      <span className="detail-label">{t('detail.email')}</span>
                      <a className="detail-value" href={`mailto:${c.official_email}`}>{c.official_email}</a>
                    </div>
                  )}
                  <div className="official-contact-links">
                    {c.official_profile_url && (
                      <a className="official-link" href={c.official_profile_url} target="_blank" rel="noreferrer">
                        {t('detail.officialWebsite')} <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    {c.election_result_url && (
                      <a className="official-link" href={c.election_result_url} target="_blank" rel="noreferrer">
                        {t('detail.eciResult')} <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                  <small style={{ color: 'var(--text-faint)' }}>
                    {t('detail.source', { source: c.verified_source || t('detail.officialRecord') })}
                    {c.verified_as_of ? ` · ${t('detail.verifiedDate', { date: c.verified_as_of })}` : ''}
                  </small>
                </div>
              ) : (
                <p className="details-empty" style={{ marginBottom: '0.75rem' }}>
                  {t('detail.noVerifiedContact')}
                </p>
              )}
              {isAuthenticated && (entry.email || entry.phone) && (
                <div className="unverified-box">
                  <p className="vtitle">{t('detail.addedByYou')}</p>
                  {entry.email && (
                    <div className="detail-row" style={{ border: 'none', padding: '2px 0' }}>
                      <span className="detail-label">{t('detail.email')}</span>
                      <span className="detail-value">{entry.email}</span>
                    </div>
                  )}
                  {entry.phone && (
                    <div className="detail-row" style={{ border: 'none', padding: '2px 0' }}>
                      <span className="detail-label">{t('detail.phone')}</span>
                      <span className="detail-value">{entry.phone}</span>
                    </div>
                  )}
                  <small style={{ color: 'var(--text-faint)' }}>{t('detail.privateVerified')}</small>
                </div>
              )}
            </div>
          </>
        )}

        {/* Election-result and margin-chart inputs are intentionally excluded
            from every MLA profile. Administrator notes are session-gated. */}
        <ImportantPeopleEditor
          people={c.important_people || []}
        />

        {isAuthenticated && (
          <div className="dash-card admin-only-detail-notes no-print" style={{ marginBottom: '1.5rem' }}>
            <div className="admin-note-heading">
              <div>
                <span>Admin only</span>
                <h3>{t('detail.privateNotes')}</h3>
              </div>
              <i aria-hidden="true">✎</i>
            </div>
            <p className="meta" style={{ margin: '0 0 1rem' }}>
              {t('detail.privateNotesHelp')}
            </p>
            <form className="dark-form" style={{ gridTemplateColumns: '1fr 1fr' }} onSubmit={saveForm}>
              <input
                className="input"
                placeholder={t('detail.qualification')}
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
              />
              <input
                className="input"
                placeholder={t('detail.email')}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <input
                className="input"
                placeholder={t('detail.phone')}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <textarea
                className="input"
                placeholder={t('detail.freeNotes')}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                style={{ gridColumn: '1 / -1', minHeight: '5rem' }}
              />
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.75rem' }}>
                <button className="btn-brass" type="submit">{t('detail.saveNotes')}</button>
                <button className="btn-ghost" type="button" onClick={clearForm}>{t('detail.clear')}</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
