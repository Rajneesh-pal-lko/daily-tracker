/* Talks to the Apps Script behind the user's Google Sheet. */
const sheetUrlOk = u => /^https:\/\/script\.google\.com\/(a\/)?macros\/[\w./-]+\/exec$/.test(u);

async function sheetCall(conn, fn, ops) {
  let res;
  try {
    /* A plain-text body avoids a CORS preflight, which Apps Script cannot answer. The key stays out of the URL. */
    res = await fetch(conn.url, { method: 'POST', body: JSON.stringify({ key: conn.key, fn, ops }) });
  } catch (e) {
    throw new Error(navigator.onLine ? 'Could not reach the sheet. Check the link, and that "Who has access" is set to Anyone.' : 'You are offline.');
  }
  let out;
  try { out = JSON.parse(await res.text()); } catch (e) { throw new Error('That link did not answer like the tracker script. Deploy it again and copy the new link.'); }
  if (out.error) throw new Error(out.error);
  return out;
}
