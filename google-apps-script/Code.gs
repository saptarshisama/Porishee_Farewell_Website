/**
 * Porishee's Farewell Sheet — Google Apps Script Backend
 * -------------------------------------------------------------------
 * Zero-database backend powered by Google Sheets.
 * Every submitted memory and its upvote count live directly in the "Memories" tab.
 */

const SHEET_NAME = 'Memories';

const HEADERS = [
  'id',
  'timestamp',
  'name',
  'crew',
  'message',
  'cardStyle',
  'upvotes'
];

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
  }
  return sheet;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function rowToMemory_(row) {
  return {
    id: String(row[0] || ''),
    timestamp: String(row[1] || ''),
    name: String(row[2] || ''),
    crew: String(row[3] || ''),
    message: String(row[4] || ''),
    cardStyle: String(row[5] || 'polaroid'),
    upvotes: Number(row[6]) || 0
  };
}

function findRowIndexById_(sheet, targetId) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === targetId) {
      return i + 2;
    }
  }
  return -1;
}

function doGet() {
  try {
    const sheet = getOrCreateSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse_({ ok: true, memories: [] });
    }

    const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    const memories = values
      .filter(r => r[0])
      .map(rowToMemory_)
      .reverse();

    return jsonResponse_({ ok: true, memories });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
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

      if (!name || !message) {
        return jsonResponse_({ ok: false, error: 'Name and message are required.' });
      }

      const id = 'mem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const timestamp = new Date().toISOString();
      const upvotes = 0;

      sheet.appendRow([id, timestamp, name, crew, message, cardStyle, upvotes]);

      return jsonResponse_({
        ok: true,
        memory: { id, timestamp, name, crew, message, cardStyle, upvotes }
      });
    }

    if (action === 'upvote') {
      const targetId = String(body.id || '');
      const rowIndex = findRowIndexById_(sheet, targetId);
      if (rowIndex === -1) {
        return jsonResponse_({ ok: false, error: 'Memory not found.' });
      }

      const delta = body.delta === -1 ? -1 : 1;
      const current = Number(sheet.getRange(rowIndex, 7).getValue()) || 0;
      const nextCount = Math.max(0, current + delta);
      sheet.getRange(rowIndex, 7).setValue(nextCount);

      return jsonResponse_({ ok: true, id: targetId, upvotes: nextCount });
    }

    return jsonResponse_({ ok: false, error: 'Unknown action.' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
