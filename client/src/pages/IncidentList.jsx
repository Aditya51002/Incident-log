import { Link, useSearchParams } from 'react-router-dom';
import { SEVERITIES, STATUSES, useLoad } from '../api.js';

export default function IncidentList() {
  // Filters live in the URL, so reload and the back button keep them.
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const { data, error } = useLoad(query ? `?${query}` : '');

  function setFilter(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  }

  return (
    <>
      <h1>Incidents</h1>
      <div className="filters">
        {[['status', 'Status', STATUSES], ['severity', 'Severity', SEVERITIES]].map(([name, label, options]) => (
          <label key={name}>
            {label}
            <select value={params.get(name) ?? ''} onChange={(event) => setFilter(name, event.target.value)}>
              <option value="">All</option>
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading…</p>}
      {data?.length === 0 && <p>No incidents found.</p>}
      <ul className="cards">
        {data?.map((incident) => (
          <li key={incident._id}>
            <Link to={`/incidents/${incident._id}`}>{incident.title}</Link>
            <p>
              Service: {incident.service} · Severity: {incident.severity} · Status: {incident.status}
            </p>
            <p>Created {new Date(incident.createdAt).toLocaleString()}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
