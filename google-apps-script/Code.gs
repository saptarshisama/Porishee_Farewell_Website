/**
 * Porishee's Farewell Sheet — Google Apps Script Backend
 * -------------------------------------------------------------------
 * Zero-database backend powered by Google Sheets.
 *
 * Tabs used:
 *   "Memories" — one row per memory (id, timestamp, name, crew, message, cardStyle, upvotes, voterKey)
 *   "Upvotes"  — one row per (memoryId, voterId) pair, so every vote is attributable
 *                and a person can only upvote a given memory once.
 *
 * Identity model
 * --------------
 * Names are NOT identity. Two classmates can both be "Ananya" and they are
 * different people, so:
 *   - every memory gets its own unique `id`, independent of the name
 *   - every memory also stores the `voterKey` of whoever wrote it
 *   - duplicate display names are disambiguated for readers by `nameSuffix`
 *     (computed at read time, e.g. "Ananya" and "Ananya (2)")
 *
 * Upvote model
 * ------------
 * Upvotes persist in the "Upvotes" tab keyed by voterId, so they survive
 * clearing browser storage and follow the voter across devices (same voterId).
 * One vote per person per memory, enforced server-side.
 */

const SHEET_NAME = 'Memories';
const VOTES_SHEET_NAME = 'Upvotes';

const HEADERS = [
  'id',
  'timestamp',
  'name',
  'crew',
  'message',
  'cardStyle',
  'upvotes',
  'voterKey'
];

const VOTE_HEADERS = ['memoryId', 'voterId', 'timestamp'];

// Column positions (1-based) for direct range access.
const COL_ID = 1;
const COL_UPVOTES = 7;
const COL_VOTER_KEY = 8;

/* ------------------------------------------------------------------ */
/* Sheet helpers                                                       */
/* ------------------------------------------------------------------ */

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return sheet;
  }

  // Migrate older sheets that predate the voterKey column.
  const width = sheet.getLastColumn();
  if (width < HEADERS.length) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function getOrCreateVotesSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(VOTES_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(VOTES_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(VOTE_HEADERS);
    sheet.getRange(1, 1, 1, VOTE_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Collision-resistant id. Date.now() alone collides when two people submit
 * in the same millisecond, which would merge two different classmates'
 * memories onto one upvote counter.
 */
function makeId_(prefix) {
  return prefix + '_' + Date.now() + '_' + Utilities.getUuid().slice(0, 8);
}

function rowToMemory_(row) {
  return {
    id: String(row[0] || ''),
    timestamp: String(row[1] || ''),
    name: String(row[2] || ''),
    crew: String(row[3] || ''),
    message: String(row[4] || ''),
    cardStyle: String(row[5] || 'polaroid'),
    upvotes: Number(row[6]) || 0,
    voterKey: String(row[7] || '')
  };
}

function findRowIndexById_(sheet, targetId) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  const ids = sheet.getRange(2, COL_ID, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === targetId) {
      return i + 2;
    }
  }
  return -1;
}

/**
 * Classmates are asked for their full name, which is what normally keeps two
 * same-first-name people apart ("Ananya Sharma" vs "Ananya Roy").
 *
 * This remains as a safety net for the case where two people submit the exact
 * same full name: the first stays as typed, the next becomes "Ananya (2)".
 * Ordering follows original submission order so a person's label is stable.
 */
function addNameSuffixes_(memoriesOldestFirst) {
  const seen = {};
  memoriesOldestFirst.forEach(function (m) {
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
  });

  // A name is only "duplicated" if it appears more than once overall.
  const totals = {};
  memoriesOldestFirst.forEach(function (m) {
    const key = String(m.name || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (key) totals[key] = (totals[key] || 0) + 1;
  });
  memoriesOldestFirst.forEach(function (m) {
    const key = String(m.name || '').trim().replace(/\s+/g, ' ').toLowerCase();
    m.nameIsDuplicate = Boolean(key && totals[key] > 1);
  });

  return memoriesOldestFirst;
}

/** Memory ids this voter has already upvoted. */
function getVotesByVoter_(votesSheet, voterId) {
  const lastRow = votesSheet.getLastRow();
  if (lastRow <= 1 || !voterId) return [];
  const values = votesSheet.getRange(2, 1, lastRow - 1, 2).getValues();
  const out = [];
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][1]) === voterId) {
      out.push(String(values[i][0]));
    }
  }
  return out;
}

function findVoteRow_(votesSheet, memoryId, voterId) {
  const lastRow = votesSheet.getLastRow();
  if (lastRow <= 1) return -1;
  const values = votesSheet.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]) === memoryId && String(values[i][1]) === voterId) {
      return i + 2;
    }
  }
  return -1;
}

/** Authoritative count straight from the Upvotes tab. */
function countVotesForMemory_(votesSheet, memoryId) {
  const lastRow = votesSheet.getLastRow();
  if (lastRow <= 1) return 0;
  const values = votesSheet.getRange(2, 1, lastRow - 1, 1).getValues();
  let n = 0;
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]) === memoryId) n++;
  }
  return n;
}

/* ------------------------------------------------------------------ */
/* Read                                                                */
/* ------------------------------------------------------------------ */

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const voterId = String(params.voterId || '').trim().slice(0, 64);

    const sheet = getOrCreateSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse_({ ok: true, memories: [], myVotes: [] });
    }

    const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    const oldestFirst = values.filter(function (r) { return r[0]; }).map(rowToMemory_);

    addNameSuffixes_(oldestFirst);

    // Newest first for display.
    const memories = oldestFirst.slice().reverse();

    const votesSheet = getOrCreateVotesSheet_();
    const myVotes = getVotesByVoter_(votesSheet, voterId);

    return jsonResponse_({ ok: true, memories: memories, myVotes: myVotes });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/* ------------------------------------------------------------------ */
/* Write                                                               */
/* ------------------------------------------------------------------ */

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    return jsonResponse_({ ok: false, error: 'Server busy, please try again.' });
  }

  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action || 'submit';
    const sheet = getOrCreateSheet_();

    if (action === 'submit') {
      const name = String(body.name || '').trim().slice(0, 80);
      const crew = String(body.crew || '').trim().slice(0, 80);
      const message = String(body.message || '').trim().slice(0, 2000);
      const cardStyle = String(body.cardStyle || 'polaroid').slice(0, 30);
      const voterKey = String(body.voterId || '').trim().slice(0, 64);

      if (!name || !message) {
        return jsonResponse_({ ok: false, error: 'Name and message are required.' });
      }

      const id = makeId_('mem');
      const timestamp = new Date().toISOString();

      sheet.appendRow([id, timestamp, name, crew, message, cardStyle, 0, voterKey]);

      return jsonResponse_({
        ok: true,
        memory: {
          id: id,
          timestamp: timestamp,
          name: name,
          crew: crew,
          message: message,
          cardStyle: cardStyle,
          upvotes: 0,
          voterKey: voterKey
        }
      });
    }

    if (action === 'upvote') {
      const targetId = String(body.id || '').trim();
      const voterId = String(body.voterId || '').trim().slice(0, 64);

      if (!targetId) {
        return jsonResponse_({ ok: false, error: 'Missing memory id.' });
      }
      if (!voterId) {
        return jsonResponse_({ ok: false, error: 'Missing voter id.' });
      }

      const rowIndex = findRowIndexById_(sheet, targetId);
      if (rowIndex === -1) {
        return jsonResponse_({ ok: false, error: 'Memory not found.' });
      }

      const votesSheet = getOrCreateVotesSheet_();
      const existingVoteRow = findVoteRow_(votesSheet, targetId, voterId);
      const wantsRemove = body.remove === true;

      if (existingVoteRow !== -1 && wantsRemove) {
        votesSheet.deleteRow(existingVoteRow);
      } else if (existingVoteRow === -1 && !wantsRemove) {
        votesSheet.appendRow([targetId, voterId, new Date().toISOString()]);
      }
      // Otherwise the request matches current state; treat as idempotent.

      const nextCount = countVotesForMemory_(votesSheet, targetId);
      sheet.getRange(rowIndex, COL_UPVOTES).setValue(nextCount);

      const stillUpvoted = findVoteRow_(votesSheet, targetId, voterId) !== -1;

      return jsonResponse_({
        ok: true,
        id: targetId,
        upvotes: nextCount,
        upvoted: stillUpvoted
      });
    }

    return jsonResponse_({ ok: false, error: 'Unknown action.' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/* Maintenance                                                         */
/* ------------------------------------------------------------------ */

/**
 * Run once from the Apps Script editor if upvote totals in the Memories tab
 * ever drift from the Upvotes tab (the Upvotes tab is the source of truth).
 */
function recountAllUpvotes() {
  const sheet = getOrCreateSheet_();
  const votesSheet = getOrCreateVotesSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;

  const ids = sheet.getRange(2, COL_ID, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    const id = String(ids[i][0] || '');
    if (!id) continue;
    sheet.getRange(i + 2, COL_UPVOTES).setValue(countVotesForMemory_(votesSheet, id));
  }
}
