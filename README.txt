AMPFIRE LEADLOGGER — SETUP GUIDE
=================================

STEP 1 — Set up your Google Sheet
-----------------------------------
Your sheet needs these columns:
  B = Name
  F = Instagram URL
  G = Email

STEP 2 — Add the Apps Script
------------------------------
1. Open your Google Sheet
2. Click Extensions → Apps Script
3. Delete everything and paste this:

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var lastRow = sheet.getLastRow();
    var targetRow = lastRow + 1;
    for (var i = 2; i <= lastRow; i++) {
      if (sheet.getRange(i, 2).getValue() === '') { targetRow = i; break; }
    }
    sheet.getRange(targetRow, 2).setValue(data.name);
    sheet.getRange(targetRow, 6).setValue(data.url);
    sheet.getRange(targetRow, 7).setValue(data.email);
    return ContentService
      .createTextOutput(JSON.stringify({ success: true, row: targetRow }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

4. Click Save → name the project anything
5. Click Deploy → New Deployment
6. Type = Web App, Execute as = Me, Who has access = Anyone
7. Click Deploy → Authorize → copy the Web App URL

STEP 3 — Install the extension
--------------------------------
1. Go to chrome://extensions
2. Turn on Developer Mode (top right)
3. Click Load Unpacked → select the ampfire-extension folder

STEP 4 — Use it
-----------------
1. Open Instagram → go to your Saved Collection post
2. Click the Ampfire icon in Chrome toolbar
3. Paste your Web App URL → Save & Continue
4. Type how many leads → click Start — done!

Notes:
- Follow step is disabled in this version (scrape only)
- Keep sessions under 50 leads to stay safe
- Click "Change sheet URL" to update your sheet anytime
