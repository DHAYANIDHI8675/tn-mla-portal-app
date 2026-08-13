import { useEffect, useMemo, useState } from 'react';
import MlaCard from './MlaCard.jsx';
import SearchableSelect from './SearchableSelect.jsx';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName, partyDisplayName } from '../utils/memberDisplay.js';

export default function SearchPanel({ uid }) {
  const { districtName, t } = useLanguage();
  const [tab, setTab] = useState('constituency');

  const [allMlas, setAllMlas] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cDist, setCDist] = useState('');
  const [cConstituencyId, setCConstituencyId] = useState('');
  const [cMlaId, setCMlaId] = useState('');
  const [cResults, setCResults] = useState(null);
  const [cError, setCError] = useState('');

  const [wNum, setWNum] = useState('');
  const [wBody, setWBody] = useState('');
  const [wDist, setWDist] = useState('');
  const [wResult, setWResult] = useState(null);
  const [wError, setWError] = useState('');

  useEffect(() => {
    Promise.all([api.getMlas(), api.getDistricts()])
      .then(([mlaRows, districtRows]) => {
        setAllMlas(mlaRows);
        setDistricts(districtRows.map((item) => item.name));
      })
      .catch(() => {
        setAllMlas([]);
        setDistricts([]);
      });
  }, []);

  const districtOptions = useMemo(() => districts.map((name) => ({
    value: name,
    label: districtName(name),
    keywords: name,
  })), [districtName, districts]);

  const scopedMlas = useMemo(
    () => (cDist ? allMlas.filter((item) => item.district === cDist) : allMlas),
    [allMlas, cDist],
  );
  const constituencyOptions = useMemo(() => scopedMlas.map((item) => {
    const officialName = memberDisplayName(item);
    const displayParty = partyDisplayName(item);
    return {
      value: String(item.id),
      label: item.name,
      meta: `${officialName || t('common.vacant')} · ${districtName(item.district)}${displayParty ? ` · ${displayParty}` : ''}`,
      keywords: `${officialName} ${item.mla_name || ''} ${item.party || ''} ${displayParty}`,
    };
  }), [districtName, scopedMlas, t]);
  const mlaOptions = useMemo(() => scopedMlas.filter(memberDisplayName).map((item) => ({
    value: String(item.id),
    label: memberDisplayName(item),
    meta: `${item.name} · ${districtName(item.district)}${partyDisplayName(item) ? ` · ${partyDisplayName(item)}` : ''}`,
    keywords: `${item.name} ${item.mla_name || ''} ${item.party || ''} ${partyDisplayName(item)}`,
  })), [districtName, scopedMlas]);

  function doConstituencySearch(e) {
    e.preventDefault();
    setCError('');
    setWResult(null);
    const selectedId = cMlaId || cConstituencyId;
    const matches = selectedId
      ? allMlas.filter((item) => String(item.id) === String(selectedId))
      : scopedMlas;
    if (!selectedId && !cDist) {
      setCResults([]);
      setCError(t('search.chooseOne'));
      return;
    }
    if (!matches.length) {
      setCResults([]);
      setCError(t('all.noMatch'));
      return;
    }
    setCResults(matches);
  }

  async function doWardSearch(e) {
    e.preventDefault();
    if (!wNum.trim()) return;
    setWError('');
    setWResult(null);
    try {
      const match = await api.searchWard({ wardNumber: wNum.trim(), localBody: wBody.trim(), district: wDist.trim() });
      setWResult(match);
    } catch {
      setWError(t('search.noWard'));
    }
  }

  return (
    <div className="panel-dark">
      <div className="tabs">
        <button
          className={`tab-btn${tab === 'constituency' ? ' active' : ''}`}
          onClick={() => setTab('constituency')}
          type="button"
        >
          {t('search.byConstituency')}
        </button>
        <button
          className={`tab-btn${tab === 'ward' ? ' active' : ''}`}
          onClick={() => setTab('ward')}
          type="button"
        >
          {t('search.byWard')}
        </button>
      </div>

      {tab === 'constituency' && (
        <div>
          <form className="dark-form cols-4 mla-search-form" onSubmit={doConstituencySearch}>
            <SearchableSelect
              id={`${uid}-district-search`}
              value={cDist}
              onChange={(value) => {
                setCDist(value);
                setCConstituencyId('');
                setCMlaId('');
                setCResults(null);
              }}
              options={districtOptions}
              placeholder={t('directory.selectDistrict')}
              emptyOptionLabel={t('all.allDistricts')}
              dark
            />
            <SearchableSelect
              id={`${uid}-constituency-search`}
              value={cConstituencyId}
              onChange={(value) => {
                setCConstituencyId(value);
                if (value) setCMlaId('');
                setCResults(null);
              }}
              options={constituencyOptions}
              placeholder={t('directory.selectConstituency')}
              dark
            />
            <SearchableSelect
              id={`${uid}-mla-search`}
              value={cMlaId}
              onChange={(value) => {
                setCMlaId(value);
                if (value) setCConstituencyId('');
                setCResults(null);
              }}
              options={mlaOptions}
              placeholder={t('search.selectMla')}
              dark
            />
            <button className="btn-brass" type="submit">{t('common.search')}</button>
          </form>
          <div style={{ marginTop: '1.5rem' }}>
            {cError && <p className="hint-text" style={{ marginTop: 0 }}>{cError}</p>}
            {cResults && cResults.length > 0 && (
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {cResults.map((c, index) => <MlaCard key={c.id} c={c} animationIndex={index} />)}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'ward' && (
        <div>
          <form className="dark-form cols-4" onSubmit={doWardSearch}>
            <input placeholder={t('search.wardPlaceholder')} value={wNum} onChange={(e) => setWNum(e.target.value)} />
            <input placeholder={t('search.bodyPlaceholder')} value={wBody} onChange={(e) => setWBody(e.target.value)} />
            <SearchableSelect
              id={`${uid}-ward-district-search`}
              value={wDist}
              onChange={setWDist}
              options={districtOptions}
              placeholder={t('search.districtOptionalShort')}
              emptyOptionLabel={t('all.allDistricts')}
              dark
            />
            <button className="btn-brass" type="submit">{t('common.search')}</button>
          </form>
          <p className="hint-text">
            {t('search.wardHelp')}
          </p>
          <div style={{ marginTop: '1rem' }}>
            {wError && <p className="hint-text" style={{ marginTop: 0 }}>{wError}</p>}
            {wResult && (
              <div className="card">
                <div className="avatar"><span>{(wResult.councillor_name || '?').charAt(0).toUpperCase()}</span></div>
                <div className="card-body">
                  <h3>{t('search.ward', { number: wResult.ward_number, name: wResult.name ? ` — ${wResult.name}` : '' })}</h3>
                  <p className="meta">{wResult.local_body} · {districtName(wResult.district)}</p>
                  <p className="party" style={{ marginTop: 6 }}>{wResult.councillor_name}</p>
                  <p className="meta">{wResult.councillor_party || t('common.independent')}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
