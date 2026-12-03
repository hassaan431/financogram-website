const ALLOWED_ORIGIN = "https://financo-gram.vercel.app";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }

  const origin = req.headers.origin;
  if (origin !== ALLOWED_ORIGIN) {
    return res.status(403).json({ ok: false, error: "Origin not allowed." });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (typeof body.website === "string" && body.website.trim()) {
    // Quietly discard basic bot submissions caught by the hidden form field.
    return res.status(200).json({ ok: true });
  }

  const payload = body.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return res.status(400).json({ ok: false, error: "Invalid submission." });
  }

  const requestId = typeof body.requestId === "string" ? body.requestId : "";
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(requestId)) {
    return res.status(400).json({ ok: false, error: "Invalid submission ID." });
  }

  const serialized = JSON.stringify(payload);
  if (Buffer.byteLength(serialized, "utf8") > 20000) {
    return res.status(413).json({ ok: false, error: "Submission is too large." });
  }

  const scriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL;
  const secret = process.env.CONSULTATION_WEBHOOK_SECRET;
  if (!scriptUrl || !secret) {
    return res.status(503).json({ ok: false, error: "Consultation storage is not configured." });
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const upstream = await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, requestId, payload })
      });

      const responseText = await upstream.text();
      let result;
      try {
        result = JSON.parse(responseText);
      } catch {
        result = null;
      }

      if (upstream.ok && result?.ok === true) {
        return res.status(200).json({ ok: true });
      }
    } catch {
      // The Apps Script may have completed the write before the connection failed.
      // A retry with the same request ID lets it confirm the prior write safely.
    }
  }

  return res.status(502).json({ ok: false, error: "Could not confirm the consultation save." });
};
