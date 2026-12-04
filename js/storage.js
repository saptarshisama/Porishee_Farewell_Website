/**
 * Live Storage Adapter: Google Sheets (via Apps Script) with clean localStorage fallback
 *
 * Identity
 * --------
 * Each browser gets a stable random `voterId`. It is NOT derived from the
 * typed name, because names are not identity: two classmates called "Ananya"
 * are different people and must be able to vote independently.
 *
 * Upvotes
 * -------
 * Votes are recorded server-side in the Sheet's "Upvotes" tab against the
 * voterId, so a vote persists across reloads and is enforced as one-per-person
 * per memory. localStorage is only a cache of "what I voted for", used to paint
 * the UI instantly; the server remains the source of truth.
 */
(function () {
  const CFG = window.SCRAPBOOK_CONFIG || {};
  const STORAGE_KEY = 'porishee_farewell_live_v1';
  const UPVOTED_KEY = 'porishee_farewell_upvoted_ids_v1';
  const VOTER_ID_KEY = 'porishee_farewell_voter_id_v1';

  function isRemoteEnabled() {
    return Boolean(CFG.APPS_SCRIPT_URL && CFG.APPS_SCRIPT_URL.trim().length > 0);
  }

  /** Stable per-browser identity, created once and reused forever. */
  function getVoterId() {
    try {
      let id = localStorage.getItem(VOTER_ID_KEY);
      if (!id) {
        const rand =
          window.crypto && window.crypto.randomUUID
            ? window.crypto.randomUUID()
            : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        id = 'voter_' + String(rand).replace(/-/g, '').slice(0, 24);
        localStorage.setItem(VOTER_ID_KEY, id);
      }
      return id;
    } catch (e) {
      // Private mode with storage blocked: fall back to a per-session id.
      if (!window.__porisheeEphemeralVoterId) {
        window.__porisheeEphemeralVoterId =
          'voter_tmp_' + Math.random().toString(36).slice(2, 14);
      }
      return window.__porisheeEphemeralVoterId;
    }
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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      /* storage full or blocked — non-fatal */
    }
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
    try {
      localStorage.setItem(UPVOTED_KEY, JSON.stringify(ids));
    } catch (e) {
      /* non-fatal */
    }
  }

  function hasUpvoted(id) {
    return getUpvotedIds().indexOf(id) !== -1;
  }

  /** Replace the local cache with the authoritative server list. */
  function syncUpvotedIds(serverIds) {
    if (Array.isArray(serverIds)) {
      setUpvotedIds(serverIds);
    }
  }

  /**
   * Apps Script only reliably accepts simple cross-origin requests, so POSTs
   * use text/plain and the payload travels as a JSON string in the body.
   */
  async function postToScript(payload) {
    const res = await fetch(CFG.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      throw new Error('Network error (' + res.status + '). Please try again.');
    }
    return res.json();
  }

  async function fetchMemories() {
    if (!isRemoteEnabled()) {
      return { ok: true, mode: 'local', memories: decorateLocal(loadLocal()) };
    }

    const url =
      CFG.APPS_SCRIPT_URL +
      '?voterId=' + encodeURIComponent(getVoterId()) +
      '&t=' + Date.now();

    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) {
      throw new Error('Could not reach the Google Sheet (' + res.status + ').');
    }
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || 'Failed to load memories from Google Sheet.');
    }

    // Server tells us exactly what this voter has upvoted.
    syncUpvotedIds(data.myVotes);

    return { ok: true, mode: 'sheets', memories: data.memories || [] };
  }

  /** Local mode needs the same displayName/duplicate handling the server does. */
  function decorateLocal(list) {
    const oldestFirst = list.slice().reverse();
    const seen = {};
    const totals = {};

    oldestFirst.forEach(function (m) {
      const key = String(m.name || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (key) totals[key] = (totals[key] || 0) + 1;
    });

    oldestFirst.forEach(function (m) {
      const clean = String(m.name || '').trim().replace(/\s+/g, ' ');
      const key = clean.toLowerCase();
      if (!key) {
        m.displayName = 'Classmate';
        m.nameIsDuplicate = false;
        return;
      }
      seen[key] = (seen[key] || 0) + 1;
      m.duplicateIndex = seen[key];
      m.displayName = seen[key] === 1 ? clean : clean + ' (' + seen[key] + ')';
      m.nameIsDuplicate = totals[key] > 1;
    });

    return oldestFirst.reverse();
  }

  async function submitMemory(payload) {
    const voterId = getVoterId();

    if (!isRemoteEnabled()) {
      const list = loadLocal();
      const rand =
        window.crypto && window.crypto.randomUUID
          ? window.crypto.randomUUID().slice(0, 8)
          : Math.random().toString(36).slice(2, 10);
      const newMem = {
        id: 'mem_' + Date.now() + '_' + rand,
        timestamp: new Date().toISOString(),
        name: payload.name.trim(),
        crew: (payload.crew || '').trim(),
        message: payload.message.trim(),
        cardStyle: payload.cardStyle || 'polaroid',
        upvotes: 0,
        voterKey: voterId
      };
      list.unshift(newMem);
      saveLocal(list);
      return { ok: true, mode: 'local', memory: newMem };
    }

    const data = await postToScript({
      action: 'submit',
      name: payload.name,
      crew: payload.crew || '',
      message: payload.message,
      cardStyle: payload.cardStyle,
      voterId: voterId
    });

    if (!data.ok) {
      throw new Error(data.error || 'Could not save memory to Google Sheet.');
    }
    return { ok: true, mode: 'sheets', memory: data.memory };
  }

  async function toggleUpvote(id) {
    const upvoted = getUpvotedIds();
    const already = upvoted.indexOf(id) !== -1;

    if (!isRemoteEnabled()) {
      const list = loadLocal();
      const item = list.find(function (m) { return m.id === id; });
      if (!item) throw new Error('Memory not found.');
      item.upvotes = Math.max(0, (Number(item.upvotes) || 0) + (already ? -1 : 1));
      saveLocal(list);
      setUpvotedIds(
        already ? upvoted.filter(function (x) { return x !== id; }) : upvoted.concat([id])
      );
      return { ok: true, id: id, upvotes: item.upvotes, upvoted: !already };
    }

    const data = await postToScript({
      action: 'upvote',
      id: id,
      voterId: getVoterId(),
      remove: already
    });

    if (!data.ok) {
      throw new Error(data.error || 'Could not record upvote.');
    }

    // Trust the server's view of whether this voter now holds a vote.
    const nowUpvoted = Boolean(data.upvoted);
    setUpvotedIds(
      nowUpvoted
        ? (upvoted.indexOf(id) === -1 ? upvoted.concat([id]) : upvoted)
        : upvoted.filter(function (x) { return x !== id; })
    );

    return { ok: true, id: id, upvotes: data.upvotes, upvoted: nowUpvoted };
  }

  window.ScrapbookStorage = {
    isRemoteEnabled,
    getVoterId,
    fetchMemories,
    submitMemory,
    toggleUpvote,
    hasUpvoted
  };
})();
