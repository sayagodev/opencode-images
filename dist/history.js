/**
 * Full-history read used so images beyond the transcript's initial page still
 * show up. Uses the documented `message.list` endpoint of the generated
 * OpenCode client; failures leave callers on the messages already loaded in
 * the TUI store.
 */

export async function fetchSessionHistory(client, sessionID, maxPages = 10, pageSize = 200) {
  const api = client;
  const list = api?.message?.list;
  if (typeof list !== "function") return [];
  const pages = [];
  let cursor;
  for (let page = 0; page < maxPages; page++) {
    // The cursor remembers the first request's filters and order; combining
    // it with `order` is rejected by the server.
    const response = await list.call(api, cursor ? {
      sessionID,
      cursor
    } : {
      sessionID,
      limit: pageSize,
      order: "desc"
    });
    const data = response?.data;
    if (!Array.isArray(data) || data.length === 0) break;
    pages.push(data);
    cursor = response?.cursor?.next ?? undefined;
    if (!cursor) break;
  }
  // API pages arrive newest-first; flip the whole set to chronological order.
  return pages.flat().reverse();
}