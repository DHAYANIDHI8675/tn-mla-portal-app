import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAdminAuth } from '../auth/AdminAuthContext.jsx';
import Notes from './Notes.jsx';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: '◫' },
  { id: 'records', label: 'MLA records', icon: '◎' },
  { id: 'notes', label: 'Private notes', icon: '✎' },
  { id: 'removed', label: 'Removed items', icon: '⊘' },
  { id: 'sources', label: 'Data sources', icon: '◇' },
  { id: 'activity', label: 'Update activity', icon: '↺' },
  { id: 'settings', label: 'Admin settings', icon: '⚙' },
];

const EMPTY_PERSON = { name: '', role: '', phone: '', email: '', info: '' };

function formatDate(value, includeTime = false) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

function formatBytes(value) {
  if (!value) return '0 KB';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function MetricCard({ label, value, detail, tone = 'gold', icon }) {
  return (
    <article className={`admin-metric-card tone-${tone}`}>
      <div className="admin-metric-icon" aria-hidden="true">{icon}</div>
      <div>
        <span>{label}</span>
        <strong>{value ?? '—'}</strong>
        <small>{detail}</small>
      </div>
    </article>
  );
}

function ActivityList({ updates, compact = false }) {
  if (!updates?.length) {
    return <div className="admin-empty-state"><span>↺</span><p>No admin changes have been recorded yet.</p></div>;
  }
  return (
    <div className={`admin-activity-list${compact ? ' is-compact' : ''}`}>
      {updates.map((update) => (
        <article className="admin-activity-item" key={update.id}>
          <span className="admin-activity-dot" aria-hidden="true" />
          <div className="admin-activity-copy">
            <div><strong>{update.summary}</strong><time>{formatDate(update.created_at, true)}</time></div>
            <p>{update.target_label}</p>
            {!compact && (
              <small>
                {Object.keys(update.changes || {}).slice(0, 4).join(' · ') || 'Content list changed'}
                {' · '}{update.updated_by}
              </small>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function AdminEditDrawer({ record, saving, onClose, onSave, onRemove }) {
  const [section, setSection] = useState('profile');
  const [form, setForm] = useState({});
  const [people, setPeople] = useState([]);

  useEffect(() => {
    if (!record) return;
    setSection('profile');
    setForm({
      name: record.name || '',
      official_member_name: record.official_member_name || record.mla_name || '',
      party: record.party || '',
      seat_status: record.seat_status || 'Serving',
      reservation: record.reservation || 'General',
      photo_url: record.photo_url || '',
      dob: record.dob || '',
      education: record.education || '',
      occupation: record.occupation || '',
      ministry: record.ministry || '',
      bio: record.bio || '',
      verified_office_phone: record.verified_office_phone || record.official_phone || '',
      official_email: record.official_email || '',
      verified_office_address: record.verified_office_address || record.official_contact_address || '',
      official_profile_url: record.official_profile_url || '',
      verified_source: record.verified_source || '',
      verified_source_url: record.verified_source_url || '',
      verified_as_of: record.verified_as_of || '',
      status_note: record.status_note || '',
    });
    setPeople((record.important_people || []).map((person) => ({
      name: person.name || '',
      role: person.role || '',
      phone: person.phone || '',
      email: person.email || '',
      info: person.info || '',
    })));
  }, [record]);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  if (!record) return null;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updatePerson(index, field, value) {
    setPeople((current) => current.map((person, personIndex) => (
      personIndex === index ? { ...person, [field]: value } : person
    )));
  }

  function addPerson() {
    if (people.length < 4) setPeople((current) => [...current, { ...EMPTY_PERSON }]);
  }

  function submit(event) {
    event.preventDefault();
    const filteredPeople = people
      .map((person) => Object.fromEntries(Object.entries(person).map(([key, value]) => [key, value.trim()])))
      .filter((person) => person.name);
    onSave({ ...form, mla_name: form.official_member_name }, filteredPeople);
  }

  return (
    <div className="admin-drawer-layer" role="presentation">
      <button className="admin-drawer-scrim" aria-label="Close editor" type="button" onClick={onClose} />
      <aside className="admin-edit-drawer" role="dialog" aria-modal="true" aria-labelledby="admin-editor-title">
        <header className="admin-drawer-header">
          <div>
            <span>AC {record.id} · {record.district}</span>
            <h2 id="admin-editor-title">Edit {record.name}</h2>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close editor">×</button>
        </header>

        <nav className="admin-editor-tabs" aria-label="Editor sections">
          {[
            ['profile', 'Profile'], ['bio', 'Biography'], ['contact', 'Contact'],
            ['source', 'Source'], ['people', 'Important people'], ['danger', 'Remove'],
          ].map(([id, label]) => (
            <button className={section === id ? 'active' : ''} type="button" key={id} onClick={() => setSection(id)}>{label}</button>
          ))}
        </nav>

        <form className="admin-editor-form" onSubmit={submit}>
          {section === 'profile' && (
            <div className="admin-editor-grid">
              <label className="span-2"><span>Constituency name</span><input value={form.name} onChange={(event) => update('name', event.target.value)} required /></label>
              <label className="span-2"><span>Official member name</span><input value={form.official_member_name} onChange={(event) => update('official_member_name', event.target.value)} disabled={form.seat_status === 'Vacant'} /></label>
              <label><span>Party</span><input value={form.party} onChange={(event) => update('party', event.target.value)} disabled={form.seat_status === 'Vacant'} /></label>
              <label><span>Seat status</span><select value={form.seat_status} onChange={(event) => update('seat_status', event.target.value)}><option>Serving</option><option>Vacant</option></select></label>
              <label><span>Reservation</span><select value={form.reservation} onChange={(event) => update('reservation', event.target.value)}><option>General</option><option>SC</option><option>ST</option></select></label>
              <label className="span-2"><span>Portrait URL</span><input type="url" value={form.photo_url} onChange={(event) => update('photo_url', event.target.value)} placeholder="https://…" /></label>
            </div>
          )}

          {section === 'bio' && (
            <div className="admin-editor-grid">
              <label><span>Date of birth</span><input value={form.dob} onChange={(event) => update('dob', event.target.value)} placeholder="DD Month YYYY" /></label>
              <label><span>Occupation</span><input value={form.occupation} onChange={(event) => update('occupation', event.target.value)} /></label>
              <label className="span-2"><span>Education</span><textarea rows="3" value={form.education} onChange={(event) => update('education', event.target.value)} /></label>
              <label className="span-2"><span>Ministry / portfolio</span><textarea rows="3" value={form.ministry} onChange={(event) => update('ministry', event.target.value)} /></label>
              <label className="span-2"><span>Biography</span><textarea rows="7" value={form.bio} onChange={(event) => update('bio', event.target.value)} /></label>
            </div>
          )}

          {section === 'contact' && (
            <div className="admin-editor-grid">
              <label><span>Official phone</span><input value={form.verified_office_phone} onChange={(event) => update('verified_office_phone', event.target.value)} /></label>
              <label><span>Official email</span><input type="email" value={form.official_email} onChange={(event) => update('official_email', event.target.value)} /></label>
              <label className="span-2"><span>Published address</span><textarea rows="4" value={form.verified_office_address} onChange={(event) => update('verified_office_address', event.target.value)} /></label>
              <label className="span-2"><span>Official profile URL</span><input type="url" value={form.official_profile_url} onChange={(event) => update('official_profile_url', event.target.value)} /></label>
            </div>
          )}

          {section === 'source' && (
            <div className="admin-editor-grid">
              <label className="span-2"><span>Verification source</span><input value={form.verified_source} onChange={(event) => update('verified_source', event.target.value)} /></label>
              <label className="span-2"><span>Source URL</span><input type="url" value={form.verified_source_url} onChange={(event) => update('verified_source_url', event.target.value)} /></label>
              <label><span>Verified as of</span><input value={form.verified_as_of} onChange={(event) => update('verified_as_of', event.target.value)} placeholder="YYYY-MM-DD" /></label>
              <label className="span-2"><span>Status note</span><textarea rows="5" value={form.status_note} onChange={(event) => update('status_note', event.target.value)} /></label>
              <div className="admin-source-warning span-2"><span>◇</span><p><b>Private source metadata</b><small>This information is available in the admin workspace and supports the public record.</small></p></div>
            </div>
          )}

          {section === 'people' && (
            <div className="admin-people-editor">
              <div className="admin-people-heading"><p>Publish up to four useful contacts under this MLA profile.</p><button type="button" onClick={addPerson} disabled={people.length >= 4}>+ Add contact</button></div>
              {!people.length && <div className="admin-empty-state small"><span>＋</span><p>No important contacts are published.</p></div>}
              {people.map((person, index) => (
                <div className="admin-person-editor" key={`person-${index}`}>
                  <div className="admin-person-number">{String(index + 1).padStart(2, '0')}</div>
                  <div className="admin-editor-grid">
                    <label><span>Name</span><input value={person.name} onChange={(event) => updatePerson(index, 'name', event.target.value)} required /></label>
                    <label><span>Role</span><input value={person.role} onChange={(event) => updatePerson(index, 'role', event.target.value)} /></label>
                    <label><span>Phone</span><input value={person.phone} onChange={(event) => updatePerson(index, 'phone', event.target.value)} /></label>
                    <label><span>Email</span><input type="email" value={person.email} onChange={(event) => updatePerson(index, 'email', event.target.value)} /></label>
                    <label className="span-2"><span>Useful information</span><textarea rows="2" value={person.info} onChange={(event) => updatePerson(index, 'info', event.target.value)} /></label>
                  </div>
                  <button className="admin-person-remove" type="button" onClick={() => setPeople((current) => current.filter((_, i) => i !== index))} aria-label={`Remove contact ${index + 1}`}>×</button>
                </div>
              ))}
            </div>
          )}

          {section === 'danger' && (
            <div className="admin-danger-zone">
              <span className="admin-danger-icon">!</span>
              <div>
                <span>Destructive control</span>
                <h3>Remove this record from the public portal</h3>
                <p>The record will disappear from visitor searches and direct profile links. Its audit snapshot stays protected, so you can restore it later.</p>
                <button type="button" onClick={() => onRemove(record)} disabled={saving}>Remove AC {record.id}</button>
              </div>
            </div>
          )}

          <footer className="admin-drawer-actions">
            <div><span className="admin-publish-dot" /> Changes become public after saving</div>
            <button className="admin-cancel-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="admin-save-button" type="submit" disabled={saving}>{saving ? <><i /> Publishing…</> : <>Save & publish <span>→</span></>}</button>
          </footer>
        </form>
      </aside>
    </div>
  );
}

function CreateRecordDialog({ open, saving, onClose, onCreate }) {
  const [form, setForm] = useState({
    id: '', name: '', district: '', reservation: 'General', seat_status: 'Serving',
    official_member_name: '', party: '',
  });

  useEffect(() => {
    if (open) setForm({
      id: '', name: '', district: '', reservation: 'General', seat_status: 'Serving',
      official_member_name: '', party: '',
    });
  }, [open]);

  if (!open) return null;
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const submit = (event) => {
    event.preventDefault();
    onCreate({
      ...form,
      id: Number(form.id),
      name: form.name.trim(),
      district: form.district.trim(),
      mla_name: form.official_member_name.trim(),
      official_member_name: form.official_member_name.trim(),
      party: form.party.trim(),
    });
  };

  return (
    <div className="admin-drawer-layer admin-modal-layer" role="presentation">
      <button className="admin-drawer-scrim" type="button" aria-label="Close record creator" onClick={onClose} />
      <aside className="admin-create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-record-title">
        <header className="admin-drawer-header"><div><span>New public content</span><h2 id="create-record-title">Create constituency record</h2></div><button type="button" onClick={onClose} disabled={saving}>×</button></header>
        <form onSubmit={submit}>
          <div className="admin-editor-grid">
            <label><span>AC number</span><input type="number" min="1" max="9999" value={form.id} onChange={(event) => update('id', event.target.value)} required /></label>
            <label><span>District</span><input value={form.district} onChange={(event) => update('district', event.target.value)} required /></label>
            <label className="span-2"><span>Constituency name</span><input value={form.name} onChange={(event) => update('name', event.target.value)} required /></label>
            <label><span>Seat status</span><select value={form.seat_status} onChange={(event) => update('seat_status', event.target.value)}><option>Serving</option><option>Vacant</option></select></label>
            <label><span>Reservation</span><select value={form.reservation} onChange={(event) => update('reservation', event.target.value)}><option>General</option><option>SC</option><option>ST</option></select></label>
            <label><span>Official member</span><input value={form.official_member_name} onChange={(event) => update('official_member_name', event.target.value)} disabled={form.seat_status === 'Vacant'} /></label>
            <label><span>Party</span><input value={form.party} onChange={(event) => update('party', event.target.value)} disabled={form.seat_status === 'Vacant'} /></label>
          </div>
          <footer className="admin-drawer-actions"><div><span className="admin-publish-dot" /> The record becomes public immediately</div><button className="admin-cancel-button" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="admin-save-button" type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create & publish →'}</button></footer>
        </form>
      </aside>
    </div>
  );
}

function RemoveRecordDialog({ record, saving, onClose, onConfirm }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  useEffect(() => { setPassword(''); setConfirmation(''); }, [record]);
  if (!record) return null;
  const expected = `REMOVE ${record.id}`;
  return (
    <div className="admin-drawer-layer admin-modal-layer" role="presentation">
      <button className="admin-drawer-scrim" type="button" aria-label="Cancel record removal" onClick={onClose} />
      <section className="admin-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="remove-record-title">
        <span className="admin-danger-icon">!</span>
        <span>Protected removal</span>
        <h2 id="remove-record-title">Remove {record.name}?</h2>
        <p>Visitors will no longer see AC {record.id}. The protected snapshot and audit event remain available for restoration.</p>
        <label><span>Current admin password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></label>
        <label><span>Type <b>{expected}</b> to confirm</span><input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" /></label>
        <div><button className="admin-cancel-button" type="button" onClick={onClose} disabled={saving}>Keep record</button><button className="admin-danger-button" type="button" disabled={saving || !password || confirmation.trim().toUpperCase() !== expected} onClick={() => onConfirm({ current_password: password, confirmation })}>{saving ? 'Removing…' : 'Remove from portal'}</button></div>
      </section>
    </div>
  );
}

function AdminSettingsPanel({ admin, saving, onProfileSave, onPasswordSave }) {
  const [profile, setProfile] = useState({ display_name: '', email: '', current_password: '' });
  const [password, setPassword] = useState({ current_password: '', new_password: '', confirm_password: '' });
  useEffect(() => {
    setProfile({ display_name: admin?.name || '', email: admin?.email || '', current_password: '' });
  }, [admin]);
  const updateProfile = (field, value) => setProfile((current) => ({ ...current, [field]: value }));
  const updatePassword = (field, value) => setPassword((current) => ({ ...current, [field]: value }));

  async function submitProfile(event) {
    event.preventDefault();
    if (await onProfileSave(profile)) setProfile((current) => ({ ...current, current_password: '' }));
  }
  async function submitPassword(event) {
    event.preventDefault();
    if (await onPasswordSave(password)) setPassword({ current_password: '', new_password: '', confirm_password: '' });
  }

  return (
    <div className="admin-settings-layout admin-section-enter">
      <section className="admin-settings-hero"><span>Owner controls</span><h2>Your administrator account</h2><p>Change the identity used in the console or rotate the password. Saving either change signs out older sessions automatically.</p><div><b>{(admin?.name || 'A').slice(0, 2).toUpperCase()}</b><span><strong>{admin?.name}</strong><small>{admin?.email}</small></span></div></section>
      <section className="admin-settings-grid">
        <form className="admin-panel admin-settings-card" onSubmit={submitProfile}>
          <header><span>Identity</span><h3>Admin name & email</h3><p>This name appears inside your private workspace.</p></header>
          <label><span>Administrator name</span><input value={profile.display_name} onChange={(event) => updateProfile('display_name', event.target.value)} required /></label>
          <label><span>Login email</span><input type="email" value={profile.email} onChange={(event) => updateProfile('email', event.target.value)} required /></label>
          <label><span>Current password to approve</span><input type="password" value={profile.current_password} onChange={(event) => updateProfile('current_password', event.target.value)} autoComplete="current-password" required /></label>
          <button className="admin-save-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save identity →'}</button>
        </form>
        <form className="admin-panel admin-settings-card" onSubmit={submitPassword}>
          <header><span>Security</span><h3>Change password</h3><p>Use 10+ characters with uppercase, lowercase, a number and a symbol.</p></header>
          <label><span>Current password</span><input type="password" value={password.current_password} onChange={(event) => updatePassword('current_password', event.target.value)} autoComplete="current-password" required /></label>
          <label><span>New password</span><input type="password" minLength="10" value={password.new_password} onChange={(event) => updatePassword('new_password', event.target.value)} autoComplete="new-password" required /></label>
          <label><span>Confirm new password</span><input type="password" minLength="10" value={password.confirm_password} onChange={(event) => updatePassword('confirm_password', event.target.value)} autoComplete="new-password" required /></label>
          <p className="admin-settings-save-note"><span>✓</span>Your new password is saved to the database immediately. This browser stays signed in and older sessions are closed.</p>
          <button className="admin-save-button" type="submit" disabled={saving}>{saving ? 'Saving securely…' : 'Save new password →'}</button>
        </form>
      </section>
    </div>
  );
}

function SourceInspector({ detail, loading, error, onClose, onPage, onRetry }) {
  if (!detail && !loading && !error) return null;
  const canBack = detail?.offset > 0;
  const canNext = detail && detail.offset + detail.records.length < detail.total;
  return (
    <div className="admin-drawer-layer" role="presentation">
      <button className="admin-drawer-scrim" aria-label="Close source inspector" type="button" onClick={onClose} />
      <aside className="admin-source-drawer" role="dialog" aria-modal="true" aria-label="Source inspector">
        <header className="admin-drawer-header">
          <div><span>Protected source viewer</span><h2>{detail?.label || (error ? 'Source unavailable' : 'Loading source…')}</h2></div>
          <button type="button" onClick={onClose} aria-label="Close source inspector">×</button>
        </header>
        {loading ? (
          <div className="admin-panel-loader"><i /><span>Reading source records…</span></div>
        ) : error ? (
          <div className="admin-empty-state">
            <span>⚠</span>
            <p>{error}</p>
            {onRetry && <button type="button" className="admin-source-retry" onClick={onRetry}>Try again</button>}
          </div>
        ) : (
          <>
            <div className="admin-source-inspector-meta"><span>{detail.file_name}</span><span>{detail.total.toLocaleString('en-IN')} records</span></div>
            <div className="admin-json-records">
              {detail.records.map((record, index) => (
                <article key={`${detail.offset}-${index}`}>
                  <span>Record {detail.offset + index + 1}</span>
                  <pre>{JSON.stringify(record, null, 2)}</pre>
                </article>
              ))}
            </div>
            <footer className="admin-source-pagination">
              <span>Showing {detail.offset + 1}–{detail.offset + detail.records.length} of {detail.total}</span>
              <div><button type="button" disabled={!canBack} onClick={() => onPage(Math.max(0, detail.offset - detail.limit))}>← Previous</button><button type="button" disabled={!canNext} onClick={() => onPage(detail.offset + detail.limit)}>Next →</button></div>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}

export default function AdminDashboard({ notes }) {
  const { token, admin, updateSession, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [active, setActive] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [mlas, setMlas] = useState([]);
  const [sources, setSources] = useState([]);
  const [updates, setUpdates] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [selectedMla, setSelectedMla] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sourceDetail, setSourceDetail] = useState(null);
  const [sourceLoading, setSourceLoading] = useState(false);
  const [sourceError, setSourceError] = useState('');
  const [sourceKey, setSourceKey] = useState(null);
  const [toast, setToast] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);

  useEffect(() => {
    let activeRequest = true;
    setLoading(true);
    setError('');
    const workspaceRequests = [
      api.getAdminOverview(token),
      api.getAdminMlas(token),
      api.getAdminSources(token),
      api.getAdminUpdates(token),
      api.getAdminRemoved(token),
    ];
    const workspaceLabels = ['Overview', 'MLA records', 'Data sources', 'Update activity', 'Removed items'];

    Promise.allSettled(workspaceRequests)
      .then((results) => {
        if (!activeRequest) return;
        const unauthorized = results.some((result) => result.status === 'rejected' && result.reason?.status === 401);
        if (unauthorized) {
          logout();
          navigate('/admin/login', { replace: true });
          return;
        }

        const failedSections = results
          .map((result, index) => (result.status === 'rejected' ? workspaceLabels[index] : null))
          .filter(Boolean);
        if (failedSections.length === results.length) {
          setError('The admin services could not be reached. Check that the backend is running, then retry.');
          return;
        }

        const valueAt = (index, fallback) => (
          results[index].status === 'fulfilled' ? results[index].value : fallback
        );
        const mlaData = valueAt(1, []);
        const sourceData = valueAt(2, []);
        const updateData = valueAt(3, []);
        const removedData = valueAt(4, []);
        const servingMembers = mlaData.filter((record) => record.seat_status?.toLocaleLowerCase() !== 'vacant').length;
        const overviewData = valueAt(0, {
          total_constituencies: mlaData.length,
          serving_members: servingMembers,
          vacant_seats: Math.max(mlaData.length - servingMembers, 0),
          contact_ready: mlaData.filter((record) => record.has_phone || record.has_email).length,
          source_files: sourceData.length,
          recorded_updates: updateData.length,
          last_update_at: updateData[0]?.created_at || null,
          removed_records: removedData.length,
        });

        setOverview(overviewData);
        setMlas(mlaData);
        setSources(sourceData);
        setUpdates(updateData);
        setRemoved(removedData);
        setNotice(failedSections.length
          ? `${failedSections.join(', ')} could not refresh. The other admin tools remain available.`
          : '');
      })
      .finally(() => { if (activeRequest) setLoading(false); });
    return () => { activeRequest = false; };
  }, [token, logout, navigate]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(''), 3600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const filteredMlas = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return mlas;
    return mlas.filter((record) => (
      `${record.id} ${record.name} ${record.mla_name || ''} ${record.party || ''} ${record.district || ''}`
        .toLocaleLowerCase()
        .includes(query)
    ));
  }, [mlas, search]);

  const contactPercent = overview?.total_constituencies
    ? Math.round((overview.contact_ready / overview.total_constituencies) * 100)
    : 0;
  const noteCount = Object.keys(notes?.entries || {}).length;

  function chooseSection(id) {
    setActive(id);
    setSidebarOpen(false);
  }

  function signOut() {
    logout();
    navigate('/admin/login', { replace: true });
  }

  async function openMla(id) {
    setDrawerLoading(true);
    setError('');
    try {
      const record = await api.getAdminMla(token, id);
      setSelectedMla(record);
    } catch (requestError) {
      setToast(requestError.message || 'Unable to open this record.');
    } finally {
      setDrawerLoading(false);
    }
  }

  async function saveMla(profile, people) {
    if (!selectedMla) return;
    setSaving(true);
    try {
      let response = await api.updateAdminMla(token, selectedMla.id, profile);
      const originalPeople = (selectedMla.important_people || []).map(({ name, role, phone, email, info }) => ({
        name: name || '', role: role || '', phone: phone || '', email: email || '', info: info || '',
      }));
      if (JSON.stringify(originalPeople) !== JSON.stringify(people)) {
        response = await api.updateAdminImportantPeople(token, selectedMla.id, people);
      }
      setSelectedMla(null);
      setToast(response.message || 'The update is now public.');
      const [overviewData, mlaData, updateData, removedData] = await Promise.all([
        api.getAdminOverview(token), api.getAdminMlas(token), api.getAdminUpdates(token), api.getAdminRemoved(token),
      ]);
      setOverview(overviewData);
      setMlas(mlaData);
      setUpdates(updateData);
      setRemoved(removedData);
    } catch (requestError) {
      setToast(requestError.message || 'The record could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function createMla(payload) {
    setSaving(true);
    try {
      const response = await api.createAdminMla(token, payload);
      setCreateOpen(false);
      setToast(response.message || 'The new record is now public.');
      const [overviewData, mlaData, updateData] = await Promise.all([
        api.getAdminOverview(token), api.getAdminMlas(token), api.getAdminUpdates(token),
      ]);
      setOverview(overviewData); setMlas(mlaData); setUpdates(updateData);
    } catch (requestError) {
      setToast(requestError.message || 'The record could not be created.');
    } finally {
      setSaving(false);
    }
  }

  async function removeMla(payload) {
    if (!removeTarget) return;
    setSaving(true);
    try {
      const response = await api.removeAdminMla(token, removeTarget.id, payload);
      setRemoveTarget(null);
      setSelectedMla(null);
      setToast(response.message || 'Record removed.');
      const [overviewData, mlaData, updateData, removedData] = await Promise.all([
        api.getAdminOverview(token), api.getAdminMlas(token), api.getAdminUpdates(token), api.getAdminRemoved(token),
      ]);
      setOverview(overviewData); setMlas(mlaData); setUpdates(updateData); setRemoved(removedData);
    } catch (requestError) {
      setToast(requestError.message || 'The record could not be removed.');
    } finally {
      setSaving(false);
    }
  }

  async function restoreMla(id) {
    setSaving(true);
    try {
      const response = await api.restoreAdminMla(token, id);
      setToast(response.message || 'Record restored.');
      const [overviewData, mlaData, updateData, removedData] = await Promise.all([
        api.getAdminOverview(token), api.getAdminMlas(token), api.getAdminUpdates(token), api.getAdminRemoved(token),
      ]);
      setOverview(overviewData); setMlas(mlaData); setUpdates(updateData); setRemoved(removedData);
    } catch (requestError) {
      setToast(requestError.message || 'The record could not be restored.');
    } finally {
      setSaving(false);
    }
  }

  async function saveAdminProfile(payload) {
    setSaving(true);
    try {
      const response = await api.updateAdminProfile(token, payload);
      updateSession(response);
      setToast(response.message || 'Administrator details updated.');
      return true;
    } catch (requestError) {
      setToast(requestError.message || 'Administrator details could not be updated.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveAdminPassword(payload) {
    setSaving(true);
    try {
      const response = await api.updateAdminPassword(token, payload);
      updateSession(response);
      setToast(response.message || 'Password changed.');
      return true;
    } catch (requestError) {
      setToast(requestError.message || 'Password could not be changed.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function openSource(key, offset = 0) {
    setSourceKey(key);
    setSourceLoading(true);
    setSourceError('');
    if (offset === 0) setSourceDetail(null);
    try {
      const detail = await api.getAdminSource(token, key, offset);
      setSourceDetail(detail);
    } catch (requestError) {
      setSourceError(requestError.message || 'Unable to inspect this source. The source file may be missing or unreadable on the server.');
      if (offset === 0) setSourceDetail(null);
    } finally {
      setSourceLoading(false);
    }
  }

  function closeSourceInspector() {
    setSourceDetail(null);
    setSourceLoading(false);
    setSourceError('');
    setSourceKey(null);
  }

  const sectionTitle = NAV_ITEMS.find((item) => item.id === active)?.label || 'Overview';

  return (
    <div className="admin-console">
      <aside className={`admin-sidebar${sidebarOpen ? ' is-open' : ''}`}>
        <div className="admin-sidebar-brand"><span>TN</span><div><b>MLA Portal</b><small>Control room</small></div></div>
        <div className="admin-environment"><i /> Live content workspace</div>
        <nav aria-label="Admin navigation">
          <span className="admin-nav-label">Workspace</span>
          {NAV_ITEMS.map((item) => (
            <button className={active === item.id ? 'active' : ''} type="button" key={item.id} onClick={() => chooseSection(item.id)}>
              <span aria-hidden="true">{item.icon}</span>{item.label}{item.id === 'notes' && noteCount > 0 && <b>{noteCount}</b>}{item.id === 'activity' && updates.length > 0 && <b>{updates.length}</b>}{item.id === 'removed' && removed.length > 0 && <b>{removed.length}</b>}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link to="/"><span>↗</span><div><b>Public portal</b><small>Open visitor view</small></div></Link>
          <button type="button" onClick={signOut}><span>⇥</span><div><b>Sign out</b><small>{admin?.email}</small></div></button>
        </div>
      </aside>
      {sidebarOpen && <button className="admin-mobile-scrim" type="button" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}

      <div className="admin-console-main">
        <header className="admin-console-header">
          <button className="admin-mobile-menu" type="button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">☰</button>
          <div><span>Administration / {sectionTitle}</span><h1>{sectionTitle}</h1></div>
          <div className="admin-header-actions">
            <button className="admin-view-site" type="button" onClick={() => navigate('/')}>View public site ↗</button>
            <div className="admin-profile-chip"><span>{(admin?.name || 'AD').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><div><b>{admin?.name || 'Administrator'}</b><small>Owner access</small></div></div>
          </div>
        </header>

        <main className="admin-workspace">
          {loading && <div className="admin-panel-loader full"><i /><span>Preparing your content workspace…</span></div>}
          {!loading && error && <div className="admin-workspace-error"><span>!</span><div><b>Workspace unavailable</b><p>{error}</p></div><button type="button" onClick={() => window.location.reload()}>Retry</button></div>}
          {!loading && !error && notice && (
            <div className="admin-workspace-notice" role="status">
              <span aria-hidden="true">i</span>
              <p>{notice}</p>
              <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice">×</button>
            </div>
          )}

          {!loading && !error && active === 'overview' && (
            <div className="admin-section-enter">
              <section className="admin-welcome-panel">
                <div><span className="admin-kicker">Portal operations</span><h2>Good to see you, {admin?.name?.split(' ')[0] || 'Admin'}.<br />Your directory is <em>under control.</em></h2><p>Review publishing health, inspect source coverage, and move directly into the records that need attention.</p></div>
                <div className="admin-welcome-status"><span><i /> Public portal online</span><strong>{overview?.total_constituencies || 0}</strong><small>constituency records monitored</small></div>
              </section>

              <section className="admin-metric-grid">
                <MetricCard icon="◎" tone="gold" label="Constituencies" value={overview?.total_constituencies} detail="Complete state directory" />
                <MetricCard icon="●" tone="green" label="Serving members" value={overview?.serving_members} detail={`${overview?.vacant_seats || 0} seats currently vacant`} />
                <MetricCard icon="◇" tone="blue" label="Protected sources" value={overview?.source_files} detail="Available only to admin" />
                <MetricCard icon="↺" tone="clay" label="Published updates" value={overview?.recorded_updates} detail={overview?.last_update_at ? `Last ${formatDate(overview.last_update_at)}` : 'No updates yet'} />
              </section>

              <section className="admin-overview-grid">
                <article className="admin-panel admin-health-panel">
                  <div className="admin-panel-heading"><div><span>Publishing health</span><h3>Directory readiness</h3></div><button type="button" onClick={() => chooseSection('records')}>Review records →</button></div>
                  <div className="admin-health-ring" style={{ '--health': `${contactPercent * 3.6}deg` }}><div><strong>{contactPercent}%</strong><span>contact ready</span></div></div>
                  <div className="admin-health-details">
                    <div><span><i className="green" />Public records</span><b>{overview?.total_constituencies}</b></div>
                    <div><span><i className="gold" />Phone or email</span><b>{overview?.contact_ready}</b></div>
                    <div><span><i className="clay" />Vacant seats</span><b>{overview?.vacant_seats}</b></div>
                    <div className="admin-health-progress"><span style={{ width: `${contactPercent}%` }} /></div>
                  </div>
                </article>

                <article className="admin-panel admin-quick-panel">
                  <div className="admin-panel-heading"><div><span>Quick actions</span><h3>Continue your work</h3></div></div>
                  <button type="button" onClick={() => chooseSection('records')}><span>◎</span><div><b>Edit an MLA record</b><small>Update profile, contact and source fields</small></div><i>→</i></button>
                  <button type="button" onClick={() => setCreateOpen(true)}><span>＋</span><div><b>Create a new record</b><small>Add and publish a constituency profile</small></div><i>→</i></button>
                  <button type="button" onClick={() => chooseSection('notes')}><span>✎</span><div><b>Open private notes</b><small>Review administrator-only constituency notes</small></div><i>→</i></button>
                  <button type="button" onClick={() => chooseSection('sources')}><span>◇</span><div><b>Inspect source files</b><small>View protected structured datasets</small></div><i>→</i></button>
                  <button type="button" onClick={() => chooseSection('settings')}><span>⚙</span><div><b>Account settings</b><small>Change admin identity or password</small></div><i>→</i></button>
                </article>

                <article className="admin-panel admin-recent-panel">
                  <div className="admin-panel-heading"><div><span>Audit trail</span><h3>Recent activity</h3></div><button type="button" onClick={() => chooseSection('activity')}>View all →</button></div>
                  <ActivityList updates={updates.slice(0, 5)} compact />
                </article>
              </section>
            </div>
          )}

          {!loading && !error && active === 'records' && (
            <section className="admin-panel admin-records-panel admin-section-enter">
              <div className="admin-records-heading">
                <div><span>Public content</span><h2>MLA & constituency records</h2><p>Edits saved here are published to the visitor-facing profile.</p></div>
                <div className="admin-record-heading-actions"><button className="admin-add-record" type="button" onClick={() => setCreateOpen(true)}>+ Add record</button><div className="admin-record-count"><strong>{filteredMlas.length}</strong><span>records shown</span></div></div>
              </div>
              <div className="admin-record-toolbar">
                <label><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by MLA, constituency, district or party…" /></label>
                <div><span><i className="green" /> Serving</span><span><i className="clay" /> Vacant</span></div>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-record-table">
                  <thead><tr><th>AC</th><th>Constituency</th><th>Current member</th><th>Party</th><th>Contact</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {filteredMlas.map((record) => (
                      <tr key={record.id}>
                        <td><span className="admin-ac-number">{String(record.id).padStart(3, '0')}</span></td>
                        <td><strong>{record.name}</strong><small>{record.district}</small></td>
                        <td>{record.mla_name || <em>Seat vacant</em>}</td>
                        <td><span className="admin-party-pill">{record.party || '—'}</span></td>
                        <td><span className={`admin-contact-status${record.has_phone || record.has_email ? ' ready' : ''}`}><i />{record.has_phone && record.has_email ? 'Phone & email' : record.has_phone ? 'Phone only' : record.has_email ? 'Email only' : 'Not published'}</span></td>
                        <td><span className={`admin-seat-pill ${record.seat_status?.toLocaleLowerCase() === 'vacant' ? 'vacant' : 'serving'}`}>{record.seat_status || 'Serving'}</span></td>
                        <td><button className="admin-row-edit" type="button" onClick={() => openMla(record.id)} disabled={drawerLoading}>Edit <span>→</span></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!filteredMlas.length && <div className="admin-empty-state"><span>⌕</span><p>No records match “{search}”.</p></div>}
            </section>
          )}

          {!loading && !error && active === 'notes' && notes && (
            <Notes notes={notes} embedded />
          )}

          {!loading && !error && active === 'removed' && (
            <section className="admin-panel admin-removed-panel admin-section-enter">
              <div className="admin-records-heading"><div><span>Reversible controls</span><h2>Removed items</h2><p>These records are hidden from visitors but retained for safe restoration and audit.</p></div><div className="admin-record-count"><strong>{removed.length}</strong><span>removed records</span></div></div>
              {removed.length ? <div className="admin-removed-list">{removed.map((item) => (
                <article key={item.id}><span className="admin-ac-number">AC {item.target_id}</span><div><h3>{item.snapshot?.name || item.target_label}</h3><p>{item.snapshot?.district || 'District unavailable'} · Removed {formatDate(item.removed_at, true)}</p><small>Removed by {item.removed_by}</small></div><button type="button" onClick={() => restoreMla(item.target_id)} disabled={saving}>Restore to public portal ↺</button></article>
              ))}</div> : <div className="admin-empty-state"><span>✓</span><p>No records are removed. All active records remain visible to visitors.</p></div>}
            </section>
          )}

          {!loading && !error && active === 'sources' && (
            <div className="admin-section-enter">
              <section className="admin-source-intro"><div><span>Protected evidence layer</span><h2>Source registry</h2><p>These structured files power the portal and remain visible only inside the authenticated admin workspace.</p></div><span className="admin-source-shield">◇<small>Admin only</small></span></section>
              <section className="admin-source-grid">
                {sources.map((source, index) => (
                  <button className="admin-source-card" type="button" key={source.key} onClick={() => openSource(source.key)}>
                    <div className="admin-source-card-top"><span>{String(index + 1).padStart(2, '0')}</span><i className={source.status} /></div>
                    <div className="admin-source-file-icon">{source.file_name.endsWith('.json') ? '{ }' : '▤'}</div>
                    <h3>{source.label}</h3><p>{source.description}</p>
                    <footer><span>{source.file_name}</span><b>Inspect source →</b></footer>
                  </button>
                ))}
              </section>
            </div>
          )}

          {!loading && !error && active === 'activity' && (
            <section className="admin-panel admin-activity-panel admin-section-enter">
              <div className="admin-records-heading"><div><span>Private audit log</span><h2>Update activity</h2><p>Every change published through the admin workspace is recorded here.</p></div><div className="admin-record-count"><strong>{updates.length}</strong><span>recent actions</span></div></div>
              <ActivityList updates={updates} />
            </section>
          )}

          {!loading && !error && active === 'settings' && (
            <AdminSettingsPanel admin={admin} saving={saving} onProfileSave={saveAdminProfile} onPasswordSave={saveAdminPassword} />
          )}
        </main>
      </div>

      {drawerLoading && <div className="admin-floating-loader"><i /> Opening record…</div>}
      <AdminEditDrawer record={selectedMla} saving={saving} onClose={() => !saving && setSelectedMla(null)} onSave={saveMla} onRemove={(record) => setRemoveTarget(record)} />
      <CreateRecordDialog open={createOpen} saving={saving} onClose={() => !saving && setCreateOpen(false)} onCreate={createMla} />
      <RemoveRecordDialog record={removeTarget} saving={saving} onClose={() => !saving && setRemoveTarget(null)} onConfirm={removeMla} />
      <SourceInspector detail={sourceDetail} loading={sourceLoading} error={sourceError} onClose={closeSourceInspector} onPage={(offset) => openSource(sourceKey, offset)} onRetry={() => openSource(sourceKey, 0)} />
      {toast && <div className="admin-toast" role="status"><span>✓</span>{toast}<button type="button" onClick={() => setToast('')} aria-label="Dismiss">×</button></div>}
    </div>
  );
}
