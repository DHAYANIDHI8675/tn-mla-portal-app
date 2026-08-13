import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import MlaCard from '../components/MlaCard.jsx';
import SearchableSelect from '../components/SearchableSelect.jsx';
import { useNotes } from '../hooks/useNotes.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName, partyDisplayName } from '../utils/memberDisplay.js';
import { useAdminAuth } from '../auth/AdminAuthContext.jsx';

export default function AllMlas() {
  const { districtName, t } = useLanguage();
  const [all, setAll] = useState(null);
  const [districts, setDistricts] = useState([]);
  const [constituencyId, setConstituencyId] = useState('');
  const [mlaId, setMlaId] = useState('');
  const [district, setDistrict] = useState('');
  const [party, setParty] = useState('');
  const notes = useNotes();
  const { isAuthenticated } = useAdminAuth();

  useEffect(() => {
    api.getMlas().then(setAll).catch(() => setAll([]));
    api.getDistricts().then((d) => setDistricts(d.map((x) => x.name))).catch(() => setDistricts([]));
  }, []);

  const parties = useMemo(() => {
    if (!all) return [];
    return [...new Set(all.filter((c) => c.party).map((c) => c.party))]
      .sort()
      .map((partyCode) => ({
        value: partyCode,
        label: partyDisplayName({ party: partyCode }),
        keywords: `${partyCode} ${partyDisplayName({ party: partyCode })}`,
      }));
  }, [all]);

  const filtered = useMemo(() => {
    if (!all) return [];
    let list = all;
    if (district) list = list.filter((c) => c.district === district);
    if (party) list = list.filter((c) => c.party === party);
    if (constituencyId) list = list.filter((c) => String(c.id) === String(constituencyId));
    if (mlaId) list = list.filter((c) => String(c.id) === String(mlaId));
    return list;
  }, [all, constituencyId, district, mlaId, party]);

  const districtOptions = useMemo(() => districts.map((name) => ({
    value: name,
    label: districtName(name),
    keywords: name,
  })), [districtName, districts]);
  const constituencyOptions = useMemo(() => (all || []).map((c) => ({
    value: String(c.id),
    label: c.name,
    meta: `${memberDisplayName(c) || t('common.vacant')} · ${districtName(c.district)}`,
    keywords: `${memberDisplayName(c)} ${c.mla_name || ''} ${c.district} ${c.party || ''} ${partyDisplayName(c)}`,
  })), [all, districtName, t]);
  const mlaOptions = useMemo(() => (all || []).filter(memberDisplayName).map((c) => ({
    value: String(c.id),
    label: memberDisplayName(c),
    meta: `${c.name} · ${districtName(c.district)}${partyDisplayName(c) ? ` · ${partyDisplayName(c)}` : ''}`,
    keywords: `${c.name} ${c.district} ${c.mla_name || ''} ${c.party || ''} ${partyDisplayName(c)}`,
  })), [all, districtName]);

  const contactCoverage = useMemo(() => {
    if (!all) return { phones: 0, emails: 0, addresses: 0 };
    return all.reduce((counts, c) => ({
      phones: counts.phones + Number(Boolean(c.official_phone || c.verified_office_phone)),
      emails: counts.emails + Number(Boolean(c.official_email || c.verified_office_email)),
      addresses: counts.addresses + Number(Boolean(c.official_contact_address || c.verified_office_address)),
    }), { phones: 0, emails: 0, addresses: 0 });
  }, [all]);

  if (!all) return <div className="wrap section"><p className="meta">{t('common.loading')}</p></div>;

  const seated = all.filter((c) => c.mla_name).length;
  const vacant = all.length - seated;

  return (
    <>
      <section className="collectors-hero">
        <div className="wrap collectors-hero-inner">
          <div>
            <p className="eyebrow">{t('home.assembly')}</p>
            <h1>{t('all.title')}</h1>
            <p>{t('all.summary', { seated, vacant })}</p>
          </div>
          <div className="collectors-count"><strong>234</strong><span>{t('home.constituencies')}</span></div>
        </div>
      </section>

      <section className="wrap section collectors-section">
        <div className="mla-coverage-strip">
          <span className="coverage-pulse" aria-hidden="true" />
          <p>{t('all.contactCoverage', contactCoverage)}</p>
          <small>{t('all.contactCoverageNote')}</small>
        </div>
        <div className="mla-toolbar">
          <SearchableSelect
            id="mla-name-filter"
            value={mlaId}
            onChange={(value) => {
              setMlaId(value);
              if (value) setConstituencyId('');
            }}
            options={mlaOptions}
            placeholder={t('all.selectMla')}
            emptyOptionLabel={t('all.allMlas')}
          />
          <SearchableSelect
            id="constituency-name-filter"
            value={constituencyId}
            onChange={(value) => {
              setConstituencyId(value);
              if (value) setMlaId('');
            }}
            options={constituencyOptions}
            placeholder={t('all.selectConstituency')}
            emptyOptionLabel={t('all.allConstituencies')}
          />
          <SearchableSelect
            id="district-name-filter"
            value={district}
            onChange={(value) => {
              setDistrict(value);
              setConstituencyId('');
              setMlaId('');
            }}
            options={districtOptions}
            placeholder={t('directory.selectDistrict')}
            emptyOptionLabel={t('all.allDistricts')}
          />
          <SearchableSelect
            id="party-filter"
            value={party}
            onChange={setParty}
            options={parties}
            placeholder={t('all.allParties')}
            emptyOptionLabel={t('all.allParties')}
          />
          <p>{t('all.showing', { count: filtered.length })}</p>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">{t('all.noMatch')}</div>
        ) : (
          <div className="mla-directory-grid">
            {filtered.map((c, index) => (
              <MlaCard c={c} hasNotes={isAuthenticated && !!notes.getEntry(c.id)} animationIndex={index} key={c.id} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
