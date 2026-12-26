import { useEffect, useState } from 'react';

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const STATUSES = ['Open', 'Investigating', 'Resolved'];

export async function request(path, { method = 'GET', body } = {}) {
  let response;
  let data;
  try {
    response = await fetch(`/api/incidents${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    data = await response.json();
  } catch {
    // Network failure, or a reply that is not JSON (the proxy's reply when the server is down).
    throw new Error('Could not reach the server');
  }
  if (!response.ok) throw new Error(data.error);
  return data;
}

// Loads data for a screen. A null path means there is nothing to load.
export function useLoad(path) {
  const [state, setState] = useState({});

  useEffect(() => {
    if (path === null) return;
    // A slow reply for an old path must not replace a newer one.
    let ignore = false;
    setState({});
    request(path).then(
      (data) => ignore || setState({ data }),
      (error) => ignore || setState({ error: error.message }),
    );
    return () => {
      ignore = true;
    };
  }, [path]);

  return { ...state, setData: (data) => setState({ data }) };
}

// Sends a change and tracks it, so buttons can be disabled and errors shown.
export function useSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(path, options) {
    setSaving(true);
    setError('');
    try {
      return await request(path, options);
    } catch (failure) {
      setError(failure.message);
      return null;
    } finally {
      setSaving(false);
    }
  }

  return { save, saving, error };
}
