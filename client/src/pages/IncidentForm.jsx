import { Link, useNavigate, useParams } from 'react-router-dom';
import { SEVERITIES, useLoad, useSave } from '../api.js';

export default function IncidentForm() {
  const { id } = useParams();
  const { data, error } = useLoad(id ? `/${id}` : null);

  if (error) return <p role="alert">{error}</p>;
  if (id && !data) return <p role="status">Loading…</p>;
  return <Fields incident={data} />;
}

// Separate component so the inputs start with the loaded values.
function Fields({ incident }) {
  const navigate = useNavigate();
  const { save, saving, error } = useSave();

  async function submit(event) {
    event.preventDefault();
    // Send only what changed, so an old form does not undo other people's edits.
    const changes = Object.fromEntries(
      [...new FormData(event.target)].filter(([name, value]) => value !== incident?.[name]),
    );
    const saved = incident
      ? await save(`/${incident._id}`, { method: 'PATCH', body: changes })
      : await save('', { method: 'POST', body: changes });
    if (saved) navigate(`/incidents/${saved._id}`);
  }

  return (
    <>
      <h1>{incident ? 'Edit incident' : 'New incident'}</h1>
      <form onSubmit={submit}>
        <label>
          Title
          <input name="title" required maxLength={120} defaultValue={incident?.title} />
        </label>
        <label>
          Service
          <input name="service" required maxLength={80} defaultValue={incident?.service} />
        </label>
        <label>
          Severity
          <select name="severity" required defaultValue={incident?.severity ?? ''}>
            <option value="" disabled>Choose one</option>
            {SEVERITIES.map((severity) => (
              <option key={severity}>{severity}</option>
            ))}
          </select>
        </label>
        <label>
          Description (optional)
          <textarea name="description" rows={4} maxLength={2000} defaultValue={incident?.description} />
        </label>
        <label>
          Assignee (optional)
          <input name="assignee" maxLength={80} defaultValue={incident?.assignee} />
        </label>
        {incident && (
          <label>
            Root cause
            <textarea
              name="rootCause"
              rows={4}
              maxLength={2000}
              required={incident.status === 'Resolved'}
              defaultValue={incident.rootCause}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        <Link to={incident ? `/incidents/${incident._id}` : '/incidents'}>Cancel</Link>
      </form>
    </>
  );
}
