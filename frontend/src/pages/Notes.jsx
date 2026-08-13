import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName } from '../utils/memberDisplay.js';

export default function Notes({ notes, embedded = false }) {
  const { districtName, formatDate, t } = useLanguage();
  const [byId, setById] = useState({});
  const fileInputRef = useRef(null);

  useEffect(() => {
    api.getMlas().then((list) => {
      const map = {};
      list.forEach((c) => { map[c.id] = c; });
      setById(map);
    }).catch(() => setById({}));
  }, []);

  const entries = Object.entries(notes.entries)
    .map(([id, entry]) => ({ id, ...entry, c: byId[id] }))
    .filter((e) => e.c)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  function exportNotes() {
    const blob = new Blob([JSON.stringify(notes.entries, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tn-mla-notes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  }

  function importNotes(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const incoming = JSON.parse(reader.result);
        notes.importEntries({ ...notes.entries, ...incoming });
      } catch {
        alert(t('notes.importError'));
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  }

  function removeEntry(id) {
    if (!confirm(t('notes.confirmDelete'))) return;
    notes.deleteEntry(id);
  }

  function clearAll() {
    if (!confirm(t('notes.confirmClear'))) return;
    notes.clearAll();
  }

  return (
    <div className={embedded ? 'admin-notes-view admin-section-enter' : 'wrap section protected-notes-page'}>
      {embedded ? (
        <section className="admin-source-intro admin-notes-intro">
          <div>
            <span>Protected workspace</span>
            <h2>{t('notes.title')}</h2>
            <p>{t('notes.description')}</p>
          </div>
          <span className="admin-source-shield">✎<small>Admin only</small></span>
        </section>
      ) : (
        <header className="protected-notes-heading">
          <span className="protected-notes-badge"><i /> Administrator only</span>
          <p className="section-eyebrow">{t('notes.private')}</p>
          <h1 className="font-display">{t('notes.title')}</h1>
          <p className="meta">{t('notes.description')}</p>
        </header>
      )}

      <div className="admin-notes-toolbar">
        <button className="btn-ghost" onClick={exportNotes}>{t('notes.export')}</button>
        <label className="btn-ghost" style={{ cursor: 'pointer' }}>
          {t('notes.import')}
          <input type="file" accept="application/json" style={{ display: 'none' }} ref={fileInputRef} onChange={importNotes} />
        </label>
        {entries.length > 0 && (
          <button className="btn-ghost" style={{ color: 'var(--clay)', borderColor: 'rgba(166,69,47,0.4)' }} onClick={clearAll}>
            {t('notes.clearAll')}
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className={embedded ? 'admin-empty-state admin-notes-empty' : 'empty-state'}>
          {embedded ? (
            <><span aria-hidden="true">✎</span><p>{t('notes.empty')}</p></>
          ) : t('notes.empty')}
        </div>
      ) : (
        <div className="admin-notes-list">
          {entries.map((e) => (
            <article className={`card admin-note-card${embedded ? ' is-embedded' : ''}`} key={e.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div>
                  <Link to={`/mlas/${e.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: '1.1rem', margin: 0 }}>
                      {memberDisplayName(e.c) || t('common.vacantSeat')}
                    </h3>
                  </Link>
                  <p className="meta">{e.c.name} · {districtName(e.c.district)} {t('common.district')}</p>
                </div>
                <button className="btn-ghost" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => removeEntry(e.id)}>
                  {t('notes.delete')}
                </button>
              </div>
              <div className="detail-rows" style={{ marginTop: '0.5rem' }}>
                {[[t('detail.qualification'), e.qualification], [t('detail.email'), e.email], [t('detail.phone'), e.phone]]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div className="detail-row" key={label}>
                      <span className="detail-label">{label}</span>
                      <span className="detail-value">{value}</span>
                    </div>
                  ))}
              </div>
              {e.notes && (
                <p style={{ whiteSpace: 'pre-wrap', fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0.5rem 0 0' }}>
                  {e.notes}
                </p>
              )}
              {Array.isArray(e.importantPeople) && e.importantPeople.length > 0 && (
                <div className="notes-people-summary">
                  <strong>{t('people.title')}</strong>
                  {e.importantPeople.slice(0, 4).map((person) => (
                    <span key={person.id || `${person.name}-${person.phone}`}>
                      {person.name}{person.role ? ` — ${person.role}` : ''}{person.phone ? ` · ${person.phone}` : ''}{person.email ? ` · ${person.email}` : ''}{person.info ? ` · ${person.info}` : ''}
                    </span>
                  ))}
                </div>
              )}
              <small style={{ color: 'var(--text-faint)', fontSize: '0.7rem', marginTop: '0.5rem' }}>
                {t('notes.lastUpdated', { date: formatDate(e.updatedAt) })}
              </small>
              <Link className="admin-note-edit-link" to={`/mlas/${e.id}`}>Open profile & edit note <span aria-hidden="true">↗</span></Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
