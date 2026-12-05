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

    const requestId = String(request.requestId || ("legacy-" + Utilities.getUuid()));
    if (!/^[a-zA-Z0-9-]{16,80}$/.test(requestId)) {
      return json_({ ok: false, error: "Invalid submission ID." });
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
      safeCell_(data["Total Existing Investments (PKR)"] || "Not specified"),
      safeCell_(data["Reaction to Drop"]),
      safeCell_(data["Shariah Compliant"]),
      safeCell_(data["Tax Filer"]),
      safeCell_(data.Experience),
      safeCell_(data["Session Wish"]),
      safeCell_(data["Session Length & Fee"]),
      safeCell_(data["Suggested Date & Time (PKT)"]),
      "New",
      "",
      ""
    ];

    const totalInvestmentsColumn = 15;
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (sheet.getRange(1, totalInvestmentsColumn).getValue() !== "Total Existing Investments (PKR)") {
        sheet.insertColumnAfter(totalInvestmentsColumn - 1);
        sheet.getRange(1, totalInvestmentsColumn - 1).copyTo(
          sheet.getRange(1, totalInvestmentsColumn),
          { formatOnly: true }
        );
        sheet.getRange(1, totalInvestmentsColumn).setValue("Total Existing Investments (PKR)");
      }

      ensureHeaderAfter_(sheet, "Session Wish", "Session Length & Fee");
      ensureHeaderAfter_(sheet, "Session Length & Fee", "Suggested Date & Time (PKT)");

      let headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
      let idColumn = headers.indexOf("Submission ID") + 1;
      if (idColumn === 0) {
        idColumn = sheet.getLastColumn() + 1;
        sheet.getRange(1, idColumn).setValue("Submission ID");
        sheet.hideColumns(idColumn);
      }

      const lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        const existing = sheet.getRange(2, idColumn, lastRow - 1, 1)
          .createTextFinder(requestId)
          .matchEntireCell(true)
          .findNext();
        if (existing) return json_({ ok: true, duplicate: true });
      }

      sheet.appendRow(row.concat(requestId));
    } finally {
      lock.releaseLock();
    }

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: "Could not save the consultation." });
  }
}

function ensureHeaderAfter_(sheet, anchorHeader, newHeader) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  if (headers.includes(newHeader)) return;

  const anchorColumn = headers.indexOf(anchorHeader) + 1;
  if (anchorColumn === 0) throw new Error("Missing column: " + anchorHeader);

  sheet.insertColumnAfter(anchorColumn);
  sheet.getRange(1, anchorColumn + 1).setValue(newHeader);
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
