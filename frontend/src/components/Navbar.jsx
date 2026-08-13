import { useMemo, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName, partyDisplayName } from '../utils/memberDisplay.js';
import SearchableSelect from './SearchableSelect.jsx';
import { useAdminAuth } from '../auth/AdminAuthContext.jsx';

export default function Navbar({ allMlas }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { districtName, language, toggleLanguage, t } = useLanguage();
  const { isAuthenticated } = useAdminAuth();

  const searchOptions = useMemo(() => (allMlas || []).map((c) => {
    const officialName = memberDisplayName(c);
    const displayParty = partyDisplayName(c);
    return {
      value: String(c.id),
      label: c.name,
      meta: `${officialName || t('common.vacant')} · ${districtName(c.district)} ${t('common.district')}${displayParty ? ` · ${displayParty}` : ''}`,
      keywords: `${officialName} ${c.mla_name || ''} ${c.party || ''} ${displayParty} ${c.district}`,
    };
  }), [allMlas, districtName, t]);

  function goTo(id) {
    if (!id) return;
    navigate(`/mlas/${id}`);
  }

  return (
    <header className="nav">
      <div className="nav-inner wrap">
        <Link to="/" className="brand">TN MLA <span>{t('brand.portal')}</span></Link>
        <button className="nav-toggle-btn" onClick={() => setMenuOpen((v) => !v)} aria-label={t('nav.menuLabel')}>☰</button>
        <nav className={`nav-links${menuOpen ? ' open' : ''}`}>
          <NavLink end to="/" onClick={() => setMenuOpen(false)}>{t('nav.home')}</NavLink>
          <NavLink to="/dashboard" onClick={() => setMenuOpen(false)}>{t('nav.dashboard')}</NavLink>
          <NavLink to="/mlas" onClick={() => setMenuOpen(false)}>{t('nav.allMlas')}</NavLink>
          <NavLink to="/directory" onClick={() => setMenuOpen(false)}>{t('nav.directory')}</NavLink>
          <NavLink to="/collectors" onClick={() => setMenuOpen(false)}>{t('nav.collectors')}</NavLink>
          <NavLink to="/investments" onClick={() => setMenuOpen(false)}>{t('nav.investments')}</NavLink>
          {isAuthenticated && <NavLink to="/notes" onClick={() => setMenuOpen(false)}>{t('nav.notes')}</NavLink>}
        </nav>
        <div className="nav-search">
          <SearchableSelect
            id="nav-search-input"
            value=""
            options={searchOptions}
            onChange={goTo}
            placeholder={t('nav.searchPlaceholder')}
            ariaLabel={t('nav.searchLabel')}
            dark
          />
        </div>
        <div className="nav-tools">
          <Link className="admin-nav-access" to="/admin" aria-label="Open administrator access">
            <span aria-hidden="true">◇</span> Admin
          </Link>
          <button className="icon-btn" onClick={toggleLanguage} aria-label={t('nav.languageLabel')}>
            {language === 'en' ? 'தமிழ்' : 'English'}
          </button>
        </div>
      </div>
    </header>
  );
}
