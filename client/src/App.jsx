import { NavLink, Route, Routes } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import IncidentDetail from './pages/IncidentDetail.jsx';
import IncidentForm from './pages/IncidentForm.jsx';
import IncidentList from './pages/IncidentList.jsx';

export default function App() {
  return (
    <>
      <header>
        <strong>Incident Log</strong>
        <nav aria-label="Main">
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/incidents" end>Incidents</NavLink>
          <NavLink to="/incidents/new">New incident</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/incidents" element={<IncidentList />} />
          {/* The keys give each form a fresh state when switching between create and edit. */}
          <Route path="/incidents/new" element={<IncidentForm key="new" />} />
          <Route path="/incidents/:id/edit" element={<IncidentForm key="edit" />} />
          <Route path="/incidents/:id" element={<IncidentDetail />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </main>
    </>
  );
}
