# Consultation sheet writer setup

This Apps Script accepts writes only when the secret matches the one held by the Vercel API route. It runs as the sheet owner; the sheet itself stays private.

The project is deployed in the Google account that owns the sheet. The `CONSULTATION_SPREADSHEET_ID` and `CONSULTATION_WEBHOOK_SECRET` script properties are set, and the matching webhook secret plus `GOOGLE_APPS_SCRIPT_URL` are configured as encrypted production environment variables in Vercel.

The writer keeps `Target Retirement Age` after `Investment Horizon`, a dedicated `Total Existing Investments (PKR)` column after `Existing Assets`, plus `Session Length & Fee` and `Suggested Date & Time (PKT)` columns after `Session Wish`. Retirement age is collected only for the Retirement goal; the years-until-needed question remains separate. The preferred date and time is a suggestion; the final appointment is confirmed on WhatsApp. It also keeps a hidden `Submission ID` column for safe retry handling; a repeated request ID is acknowledged without appending a duplicate row. The writer creates these columns when needed while preserving existing records.

The Apps Script Web App executes as the sheet owner and is accessible to anyone so the Vercel API can call it. It appends only when the shared secret matches. The endpoint is:

`https://script.google.com/macros/s/AKfycbxFdlFMweDualNA70YRkfZuABlHtwtUkiZ7VSkImggYTnkfRvnKP_8TfTRwm09CwdtQIg/exec`

The site uses `/api/consultation`, which accepts same-origin POSTs from `https://financo-gram.vercel.app`, forwards the snapshot to Apps Script, and reports success only after the row is written. WhatsApp submissions remain a manual alternative and do not create a sheet row. The Apps Script project is available at `https://script.google.com/home/projects/1Y9IR9FmcHSJzkpUHgRcQU_UjcbdrY2OaBMOxIhPkEyHtzmDxsYH3BEVc/edit`.
