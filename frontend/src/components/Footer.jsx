import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { useAdminAuth } from '../auth/AdminAuthContext.jsx';

export default function Footer() {
  const { t } = useLanguage();
  const { isAuthenticated } = useAdminAuth();
  return (
    <footer className="footer">
      <div className="wrap">
        <span>{t('footer.description')}</span>
        <span>
          {t('footer.current')}
          {isAuthenticated && <> · <Link to="/notes">{t('footer.manageNotes')}</Link></>}
        </span>
      </div>
    </footer>
  );
}
