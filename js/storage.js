/**
 * Live Storage Adapter: Google Sheets (via Apps Script) with clean localStorage fallback
 */
(function () {
  const CFG = window.SCRAPBOOK_CONFIG || {};
  const STORAGE_KEY = 'porishee_farewell_live_v1';
  const UPVOTED_KEY = 'porishee_farewell_upvoted_ids_v1';

  function isRemoteEnabled() {
    return Boolean(CFG.APPS_SCRIPT_URL && CFG.APPS_SCRIPT_URL.trim().length > 0);
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveLocal(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function getUpvotedIds() {
    try {
      const raw = localStorage.getItem(UPVOTED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function setUpvotedIds(ids) {
    localStorage.setItem(UPVOTED_KEY, JSON.stringify(ids));
  }

  function hasUpvoted(id) {
    return getUpvotedIds().includes(id);
  }

  async function fetchMemories() {
    if (!isRemoteEnabled()) {
      return { ok: true, mode: 'local', memories: loadLocal() };
    }

    const url = `${CFG.APPS_SCRIPT_URL}?t=${Date.now()}`;
    const res = await fetch(url, { method: 'GET' });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'Failed to load memories from Google Sheet.');
    }
    return { ok: true, mode: 'sheets', memories: data.memories || [] };
  }

  async function submitMemory(payload) {
    if (!isRemoteEnabled()) {
      const list = loadLocal();
      const newMem = {
        id: 'mem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        name: payload.name.trim(),
        crew: (payload.crew || '').trim(),
        message: payload.message.trim(),
        cardStyle: payload.cardStyle || 'polaroid',
        upvotes: 0
      };
      list.unshift(newMem);
      saveLocal(list);
      return { ok: true, mode: 'local', memory: newMem };
    }

    const res = await fetch(CFG.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'submit', ...payload })
    });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'Could not save memory to Google Sheet.');
    }
    return { ok: true, mode: 'sheets', memory: data.memory };
  }

  async function toggleUpvote(id) {
    const upvoted = getUpvotedIds();
    const already = upvoted.includes(id);
    const delta = already ? -1 : 1;

    if (!isRemoteEnabled()) {
      const list = loadLocal();
      const item = list.find(m => m.id === id);
      if (!item) throw new Error('Memory not found.');
      item.upvotes = Math.max(0, (Number(item.upvotes) || 0) + delta);
      saveLocal(list);
      const nextIds = already ? upvoted.filter(x => x !== id) : [...upvoted, id];
      setUpvotedIds(nextIds);
      return { ok: true, id, upvotes: item.upvotes, upvoted: !already };
    }

    const res = await fetch(CFG.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'upvote', id, delta })
    });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'Could not record upvote.');
    }
    const nextIds = already ? upvoted.filter(x => x !== id) : [...upvoted, id];
    setUpvotedIds(nextIds);
    return { ok: true, id, upvotes: data.upvotes, upvoted: !already };
  }

  window.ScrapbookStorage = {
    isRemoteEnabled,
    fetchMemories,
    submitMemory,
    toggleUpvote,
    hasUpvoted
  };
})();
