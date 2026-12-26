import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLoad, useSave } from '../api.js';

const formatDate = (date) => new Date(date).toLocaleString();

export default function IncidentDetail() {
  const { id } = useParams();
  const { data: incident, error, setData } = useLoad(`/${id}`);
  const status = useSave();
  const note = useSave();
  const [resolving, setResolving] = useState(false);

  if (error) return <p role="alert">{error}</p>;
  if (!incident) return <p role="status">Loading…</p>;

  async function changeStatus(body) {
    const updated = await status.save(`/${id}/status`, { method: 'PATCH', body });
    if (updated) setData(updated);
  }

  function resolve(event) {
    event.preventDefault();
    changeStatus({ status: 'Resolved', rootCause: new FormData(event.target).get('rootCause') });
  }

  async function addNote(event) {
    event.preventDefault();
    const form = event.target;
    const body = { text: new FormData(form).get('text') };
    const updated = await note.save(`/${id}/notes`, { method: 'POST', body });
    if (updated) {
      setData(updated);
      form.reset();
    }
  }

  const fields = [
    ['Status', incident.status],
    ['Severity', incident.severity],
    ['Service', incident.service],
    ['Assignee', incident.assignee || 'Nobody yet'],
    ['Description', incident.description || 'None'],
    ['Root cause', incident.rootCause || 'Not recorded yet'],
    ['Created', formatDate(incident.createdAt)],
    ['Last updated', formatDate(incident.updatedAt)],
    ['Resolved', incident.resolvedAt ? formatDate(incident.resolvedAt) : 'Not resolved'],
  ];

  return (
    <>
      <h1>{incident.title}</h1>
      <Link to={`/incidents/${id}/edit`}>Edit incident</Link>
      <dl className="details">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {incident.status === 'Open' && (
        <button disabled={status.saving} onClick={() => changeStatus({ status: 'Investigating' })}>
          Start investigating
        </button>
      )}
      {incident.status === 'Investigating' && !resolving && (
        <button onClick={() => setResolving(true)}>Resolve</button>
      )}
      {incident.status === 'Investigating' && resolving && (
        <form onSubmit={resolve}>
          <label>
            Root cause
            <textarea name="rootCause" rows={4} required maxLength={2000} autoFocus defaultValue={incident.rootCause} />
          </label>
          <button disabled={status.saving}>Mark as resolved</button>
          <button type="button" className="secondary" onClick={() => setResolving(false)}>Cancel</button>
        </form>
      )}
      {status.error && <p role="alert">{status.error}</p>}

      <h2>Timeline</h2>
      {incident.timeline.length === 0 && <p>No notes yet.</p>}
      <ol className="cards">
        {incident.timeline.map((entry) => (
          <li key={entry._id}>
            <p>{entry.text}</p>
            <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
          </li>
        ))}
      </ol>
      <form onSubmit={addNote}>
        <label>
          New note
          <textarea name="text" rows={3} required maxLength={2000} />
        </label>
        {note.error && <p role="alert">{note.error}</p>}
        <button disabled={note.saving}>Add note</button>
      </form>
    </>
  );
}
