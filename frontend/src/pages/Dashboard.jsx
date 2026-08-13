import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BarChart from '../components/BarChart.jsx';
import MlaCard from '../components/MlaCard.jsx';
import { api } from '../api/client.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { memberDisplayName } from '../utils/memberDisplay.js';

const MAJORITY_THRESHOLD = 118;

function sortedEntries(obj) {
  return Object.entries(obj || {}).sort((a, b) => b[1] - a[1]);
}

function featuredRepresentatives(rows) {
  const serving = rows.filter(memberDisplayName);
  const featured = [];
  const parties = new Set();
  serving.forEach((member) => {
    if (featured.length >= 3 || parties.has(member.party)) return;
    featured.push(member);
    parties.add(member.party);
  });
  serving.forEach((member) => {
    if (featured.length < 3 && !featured.some((item) => item.id === member.id)) featured.push(member);
  });
  return featured;
}

export default function Dashboard() {
  const { districtName, reservationName, t } = useLanguage();
  const [stats, setStats] = useState(null);
  const [featuredMlas, setFeaturedMlas] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getDashboard().then(setStats).catch(() => setError(t('dashboard.loadError')));
    api.getMlas().then((rows) => setFeaturedMlas(featuredRepresentatives(rows))).catch(() => setFeaturedMlas([]));
  }, [t]);

  if (error) return <div className="wrap section"><div className="empty-state">{error}</div></div>;
  if (!stats) return <div className="wrap section"><p className="meta">{t('common.loading')}</p></div>;

  const partyCounts = sortedEntries(stats.party_counts);
  const reservationCounts = sortedEntries(stats.reservation_counts);
  const districtCounts = sortedEntries(stats.district_counts);
  const leader = partyCounts[0];
  const hasMajority = leader && leader[1] >= MAJORITY_THRESHOLD;

  return (
    <div className="wrap section">
      <p className="section-eyebrow">{t('dashboard.analysis')}</p>
      <h1 className="font-display dashboard-page-title">{t('nav.dashboard')}</h1>
      <p className="meta dashboard-page-description">
        {t('dashboard.description')}
      </p>

      <div className="majority-strip">
        <div>{leader ? t('dashboard.holds', { party: leader[0], count: leader[1], total: stats.total_seats }) : t('dashboard.noPartyData')}</div>
        <div className="dashboard-majority-note">
          {leader ? (hasMajority
            ? t('dashboard.overMajority', { count: leader[1] - MAJORITY_THRESHOLD, threshold: MAJORITY_THRESHOLD })
            : t('dashboard.majorityNeeds', { threshold: MAJORITY_THRESHOLD })) : ''}
        </div>
      </div>

      {featuredMlas.length > 0 && (
        <section className="dashboard-representatives" aria-labelledby="dashboard-featured-title">
          <div className="dashboard-section-heading">
            <div>
              <p className="section-eyebrow">{t('dashboard.featuredEyebrow')}</p>
              <h2 id="dashboard-featured-title">{t('dashboard.featuredTitle')}</h2>
              <p>{t('dashboard.featuredDescription')}</p>
            </div>
            <Link to="/mlas">{t('dashboard.viewDirectory')} <span aria-hidden="true">→</span></Link>
          </div>
          <div className="mla-directory-grid dashboard-mla-grid">
            {featuredMlas.map((member, index) => (
              <MlaCard c={member} animationIndex={index} key={member.id} />
            ))}
          </div>
        </section>
      )}

      <div className="dash-grid">
        <div className="dash-card">
          <h3>{t('dashboard.seatsByParty')}</h3>
          <BarChart items={partyCounts.map(([p, n]) => ({ label: p, value: n }))} />
        </div>
        <div className="dash-card">
          <h3>{t('dashboard.seatsByReservation')}</h3>
          <BarChart items={reservationCounts.map(([r, n]) => ({ label: reservationName(r), value: n }))} />
          <h3 style={{ marginTop: '1.5rem' }}>{t('dashboard.seatedVsVacant')}</h3>
          <BarChart items={[
            { label: t('common.seated'), value: stats.seated },
            { label: t('common.vacant'), value: stats.vacant },
          ]} />
        </div>
      </div>

      <div className="dash-card" style={{ marginTop: '1.5rem' }}>
        <h3>{t('dashboard.seatsByDistrict')}</h3>
        <BarChart items={districtCounts.slice(0, 15).map(([d, n]) => ({ label: districtName(d), value: n }))} />
      </div>
    </div>
  );
}
