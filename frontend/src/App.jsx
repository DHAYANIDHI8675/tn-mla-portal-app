import { useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import { useNotes } from './hooks/useNotes.js';
import { api } from './api/client.js';

import Home from './pages/Home.jsx';
import Dashboard from './pages/Dashboard.jsx';
import AllMlas from './pages/AllMlas.jsx';
import MlaDetail from './pages/MlaDetail.jsx';
import Directory from './pages/Directory.jsx';
import Notes from './pages/Notes.jsx';
import Collectors from './pages/Collectors.jsx';
import Investments from './pages/Investments.jsx';
import InvestmentDetail from './pages/InvestmentDetail.jsx';
import CareerGuide from './pages/CareerGuide.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminRoute from './auth/AdminRoute.jsx';

export default function App() {
  const notes = useNotes();
  const [allMlas, setAllMlas] = useState(null);
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isAdminWorkspace = isAdminRoute && location.pathname !== '/admin/login';

  // Fetched once for the navbar's instant search — the individual pages
  // still hit their own endpoints for filtered/paginated views.
  useEffect(() => {
    api.getMlas().then(setAllMlas).catch(() => setAllMlas([]));
  }, []);

  useEffect(() => {
    if (!isAdminWorkspace) window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [isAdminWorkspace, location.pathname]);

  return (
    <>
      {!isAdminWorkspace && <Navbar allMlas={allMlas} />}
      <main id="app" className={isAdminWorkspace ? 'admin-app-shell' : ''}>
        <div className={isAdminWorkspace ? undefined : 'route-transition'} key={isAdminWorkspace ? 'admin' : location.pathname}>
          <Routes location={location}>
            <Route path="/" element={<Home allMlas={allMlas} notesCount={Object.keys(notes.entries).length} />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/mlas" element={<AllMlas />} />
            <Route path="/mlas/:id" element={<MlaDetail notes={notes} />} />
            <Route path="/directory" element={<Directory />} />
            <Route path="/collectors" element={<Collectors />} />
            <Route path="/investments" element={<Investments />} />
            <Route path="/investments/:id" element={<InvestmentDetail />} />
            <Route path="/careers" element={<CareerGuide />} />
            <Route
              path="/notes"
              element={(
                <AdminRoute>
                  <Notes notes={notes} />
                </AdminRoute>
              )}
            />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route
              path="/admin"
              element={(
                <AdminRoute>
                  <AdminDashboard notes={notes} />
                </AdminRoute>
              )}
            />
          </Routes>
        </div>
      </main>
      {!isAdminWorkspace && <Footer />}
    </>
  );
}
