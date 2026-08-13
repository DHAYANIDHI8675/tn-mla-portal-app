import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import IndiaTnMap from '../components/IndiaTnMap.jsx';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

export default function Home({ allMlas }) {
  const { t } = useLanguage();
  const [collectors, setCollectors] = useState([]);
  const seated = allMlas ? allMlas.filter((c) => c.mla_name).length : null;
  const vacant = allMlas ? allMlas.length - seated : null;

  useEffect(() => {
    api.getCollectors().then(setCollectors).catch(() => setCollectors([]));
  }, []);

  return (
    <>
      <section className="hero hero-compact">
        <div className="hero-inner hero-home-layout wrap">
          <div className="hero-home-content">
            <h1 className="hero-title-line">{t('home.titleBefore')} <span className="brass-text">{t('home.titleHighlight')}</span></h1>
            <div className="stat-row">
              <Link to="/mlas" className="stat">
                <b>234</b><span>{t('home.constituencies')}</span>
                <span className="stat-go" aria-hidden="true">→</span>
              </Link>
              <Link to="/mlas" className="stat">
                <b>{seated ?? '—'}</b><span>{t('home.seatedMlas')}</span>
                <span className="stat-go" aria-hidden="true">→</span>
              </Link>
              <Link to="/mlas" className="stat">
                <b>{vacant ?? '—'}</b><span>{t('home.vacantPending')}</span>
                <span className="stat-go" aria-hidden="true">→</span>
              </Link>
              <Link to="/collectors" className="stat">
                <b>38</b><span>{t('home.districts')}</span>
                <span className="stat-go" aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <figure className="home-election-logo">
            <div className="home-election-logo-art">
              <img
                src="/images/election-strategy-analytics-logo-sharp.png"
                alt="Election Strategy and Analytics"
              />
            </div>
            <figcaption className="home-election-logo-copy">
              <p className="home-election-process" aria-label="Plan, Organize, Engage, Analyze, Win">
                <span>Plan</span><i>·</i><span>Organize</span><i>·</i><span>Engage</span><i>·</i><span>Analyze</span><i>·</i><span>Win</span>
              </p>
              <p className="home-election-motto">
                <span>Smart Strategy</span><i>·</i><span>Strong Team</span><i>·</i><span>Better Tomorrow</span>
              </p>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="section wrap">
        <IndiaTnMap mlas={allMlas || []} collectors={collectors} />
      </section>
    </>
  );
}
