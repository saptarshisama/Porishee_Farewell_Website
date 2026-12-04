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

Every memory submitted by Porishee's classmates and every upvote (`▲`) will now be recorded live in the **Memories** tab of your Google Sheet!

---

## Deploy on Render (Static Site)

1. Push `Porishee_Farewell_Website` to GitHub.
2. In Render, create a **New → Static Site** and connect your repo.
3. Leave **Build Command** empty and set **Publish Directory** to `.` (or `Porishee_Farewell_Website` if nested in a larger repository).
