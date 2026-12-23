// The avatar and the admin shortcut read the same signed-in session.
// Share only a pending read for this identity, never a completed response.
const pending = new Map();

export async function readHeaderSession(url, email, signal) {
  if (signal.aborted) return null;
  const key = JSON.stringify([url, email?.toLowerCase()]);
  let entry = pending.get(key);
  if (!entry) {
    const controller = new AbortController();
    const result = fetch(url, {
      cache: 'no-store',
      credentials: 'include',
      signal: controller.signal,
    }).then(async (response) =>
      response.ok ? (await response.json()).data : null,
    );
    entry = { controller, result, readers: 0 };
    pending.set(key, entry);
  }
  entry.readers++;
  const cancel = () => {
    if (--entry.readers === 0) {
      if (pending.get(key) === entry) pending.delete(key);
      entry.controller.abort();
    }
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const data = await entry.result;
    if (signal.aborted || !data?.signed_in || !data.account) return null;
    if (email && email.toLowerCase() !== data.account.email?.toLowerCase())
      return null;
    return data;
  } finally {
    signal.removeEventListener('abort', cancel);
    if (pending.get(key) === entry) pending.delete(key);
  }
}
