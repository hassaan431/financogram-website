function doPost(e) {
  try {
    const properties = PropertiesService.getScriptProperties();
    const expectedSecret = properties.getProperty("CONSULTATION_WEBHOOK_SECRET");
    const spreadsheetId = properties.getProperty("CONSULTATION_SPREADSHEET_ID");
    if (!expectedSecret || !spreadsheetId) {
      return json_({ ok: false, error: "Script properties are not configured." });
    }

    const request = JSON.parse((e.postData && e.postData.contents) || "{}");
    if (!constantTimeEquals_(String(request.secret || ""), expectedSecret)) {
      return json_({ ok: false, error: "Unauthorized." });
    }

    const data = request.payload;
    if (!data || typeof data !== "object" || Array.isArray(data) || !data["Client Name"] || !data.WhatsApp) {
      return json_({ ok: false, error: "Required fields are missing." });
    }

    const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName("Consultation Records");
    if (!sheet) return json_({ ok: false, error: "Consultation Records tab was not found." });

    const row = [
      new Date(),
      safeCell_(data["Client Name"]),
      safeCell_(data.WhatsApp),
      safeCell_(data["Age Range"]),
      safeCell_(data["Primary Goal"]),
      safeCell_(data["Investment Horizon"]),
      safeCell_(data["Target Amount"]),
      safeCell_(data["Income Source"]),
      safeCell_(data.Dependents),
      safeCell_(data["Monthly Investable"]),
      safeCell_(data["Emergency Buffer"]),
      safeCell_(data.Insurance),
      safeCell_(data.Debts),
      safeCell_(data["Existing Assets"]),
      safeCell_(data["Reaction to Drop"]),
      safeCell_(data["Shariah Compliant"]),
      safeCell_(data["Tax Filer"]),
      safeCell_(data.Experience),
      safeCell_(data["Session Wish"]),
      "New",
      "",
      ""
    ];

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      sheet.appendRow(row);
    } finally {
      lock.releaseLock();
    }

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: "Could not save the consultation." });
  }
}

function safeCell_(value) {
  if (value === undefined || value === null) return "";
  let text = String(value).slice(0, 5000);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return text;
}

function constantTimeEquals_(a, b) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
