# Porishee's Farewell Sheet 🎹🪷🎬

A clean, minimal farewell scrapbook website with Piano, Indian Classical Dance, and Filmmaking sticker themes, live memory wall upvotes, and a **zero-database Google Sheets backend**.

---

## Connect Your Google Sheet (Live Data)

1. Go to [Google Sheets](https://sheets.google.com) and create a new blank spreadsheet (e.g., **Porishee Farewell Sheet**).
2. Click **Extensions → Apps Script**.
3. Delete any starter code in `Code.gs` and paste the entire contents of [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
4. Click **Deploy → New deployment**:
   - Click the gear icon next to *Select type* → **Web app**
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Click **Deploy** and authorize permissions. *(If Google warns "Google hasn't verified this app", click **Advanced → Go to ... (unsafe) → Allow**.)*
6. Copy the **Web app URL** (ends in `/exec`).
7. Open [`js/config.js`](js/config.js) and paste it into `APPS_SCRIPT_URL`:
   ```js
   window.SCRAPBOOK_CONFIG = {
     APPS_SCRIPT_URL: 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec'
   };
   ```

Every memory submitted by Porishee's classmates and every upvote (`▲`) will now be recorded live in your Google Sheet!

### Sheet tabs

The script creates and manages two tabs automatically — you don't need to make them by hand:

| Tab | Purpose |
| --- | --- |
| **Memories** | One row per memory: `id`, `timestamp`, `name`, `crew`, `message`, `cardStyle`, `upvotes`, `voterKey` |
| **Upvotes** | One row per vote: `memoryId`, `voterId`, `timestamp` — this is the source of truth for upvote counts |

### How identity works

Names are **not** identity. Two classmates can both be named "Ananya" and they are
different people, so:

- Every memory gets a unique `id` (timestamp + UUID fragment), independent of the name
- **Classmates are asked for their full name**, which is what normally keeps two
  same-first-name people apart ("Ananya Sharma" vs "Ananya Roy"). The form nudges
  once if only one word is entered, but does not block it — some people genuinely
  go by a single name.
- As a safety net, two identical full names still render as `Ananya Sharma` and
  `Ananya Sharma (2)`
- Each browser gets a persistent random `voterId`, used for upvote attribution

### How upvotes persist

Votes live in the **Upvotes** tab against the `voterId`, so:

- An upvote survives a page reload (restored from the server, not browser storage)
- One person can upvote a given memory only once — enforced server-side
- Clicking again removes your vote (toggle)

If the `upvotes` numbers in **Memories** ever drift from the **Upvotes** tab, open the
Apps Script editor and run the `recountAllUpvotes` function once to rebuild them.

> **Updating the script later:** editing `Code.gs` is not enough — you must publish a
> **new deployment version** (*Deploy → Manage deployments → ✏️ edit → Version: New version → Deploy*).
> Keeping the same deployment means the web app URL in `js/config.js` stays valid.

---

## Deploy on Render (Static Site)

1. Push `Porishee_Farewell_Website` to GitHub.
2. In Render, create a **New → Static Site** and connect your repo.
3. Leave **Build Command** empty and set **Publish Directory** to `.` (or `Porishee_Farewell_Website` if nested in a larger repository).
