import { useEffect, useState } from 'react';
import MlaCard from '../components/MlaCard.jsx';
import SearchPanel from '../components/SearchPanel.jsx';
import SearchableSelect from '../components/SearchableSelect.jsx';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName, partyDisplayName } from '../utils/memberDisplay.js';

export default function Directory() {
  const { districtName, t } = useLanguage();
  const [districts, setDistricts] = useState([]);
  const [district, setDistrict] = useState('');
  const [constituencies, setConstituencies] = useState([]);
  const [constituencyId, setConstituencyId] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.getDistricts()
      .then((districtRows) => setDistricts(districtRows.map((item) => item.name)))
      .catch(() => setDistricts([]));
  }, []);

  useEffect(() => {
    setConstituencyId('');
    setResult(null);
    if (!district) {
      setConstituencies([]);
      return;
    }
    api.getConstituenciesInDistrict(district).then(setConstituencies).catch(() => setConstituencies([]));
  }, [district]);

  useEffect(() => {
    if (!constituencyId) {
      setResult(null);
      return;
    }
    const found = constituencies.find((c) => String(c.id) === String(constituencyId));
    setResult(found || null);
  }, [constituencyId, constituencies]);

  return (
    <div className="wrap section">
      <p className="section-eyebrow">{t('directory.eyebrow')}</p>
      <h1 className="font-display directory-page-title">{t('directory.title')}</h1>

      <div className="grid-2 directory-picker">
        <div className="field">
          <label>{t('directory.chooseDistrict')}</label>
          <SearchableSelect
            id="directory-district"
            value={district}
            onChange={setDistrict}
            options={districts.map((name) => ({ value: name, label: districtName(name), keywords: name }))}
            placeholder={t('directory.selectDistrict')}
            emptyOptionLabel={t('all.allDistricts')}
          />
        </div>
        <div className="field">
          <label>{t('directory.chooseConstituency')}</label>
          <SearchableSelect
            id="directory-constituency"
            value={constituencyId}
            onChange={setConstituencyId}
            options={constituencies.map((c) => ({
              value: String(c.id),
              label: c.name,
              meta: `${memberDisplayName(c) || t('common.vacant')} ${partyDisplayName(c) ? `· ${partyDisplayName(c)}` : ''}`,
              keywords: `${memberDisplayName(c)} ${c.mla_name || ''} ${c.party || ''} ${partyDisplayName(c)}`,
            }))}
            placeholder={district ? t('directory.selectConstituency') : t('directory.pickDistrict')}
            disabled={!district}
          />
        </div>
      </div>

      <div className="directory-result">
        {result && <MlaCard c={result} animationIndex={0} />}
      </div>

      <h2 className="directory-direct-title">{t('directory.searchDirectly')}</h2>
      <SearchPanel uid="dir" />
    </div>
  );
}
