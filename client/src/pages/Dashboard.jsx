import { Link } from 'react-router-dom';
import { SEVERITIES, useLoad } from '../api.js';

function formatDuration(ms) {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return 'Less than a minute';
  const parts = [
    [Math.floor(minutes / 1440), 'd'],
    [Math.floor(minutes / 60) % 24, 'h'],
    [minutes % 60, 'min'],
  ];
  return parts.filter(([amount]) => amount > 0).map((part) => part.join(' ')).join(' ');
}

export default function Dashboard() {
  const { data, error } = useLoad('/stats');

  return (
    <>
      <h1>Dashboard</h1>
      <Link className="button" to="/incidents/new">Create incident</Link>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading…</p>}
      {data && (
        <>
          <h2>Unresolved incidents by severity</h2>
          {SEVERITIES.every((severity) => data.openBySeverity[severity] === 0) && <p>Nothing is unresolved.</p>}
          <dl className="stats">
            {SEVERITIES.map((severity) => (
              <div key={severity}>
                <dt>{severity}</dt>
                <dd>{data.openBySeverity[severity]}</dd>
              </div>
            ))}
          </dl>
          <h2>Average time to resolve</h2>
          <p>
            {data.averageResolveMs === null ? 'No incidents resolved yet.' : formatDuration(data.averageResolveMs)}
          </p>
        </>
      )}
    </>
  );
}
