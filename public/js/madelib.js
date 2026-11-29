// Finished videos kept on THIS computer until they're in the queue, so a refresh doesn't lose them.
const DB = "shq-made", STORE = "videos";
const WEEK = 7 * 864e5;

function db() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function run(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}

/** Save a finished video. Returns its key. Never throws (keeping a copy is a bonus, not required). */
export async function keepVideo(storyId, r) {
  const key = `${storyId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  try {
    await run("readwrite", (s) => s.put({ key, storyId, at: Date.now(), title: r.title, duration: r.duration, thumbnail: r.thumbnail, part: r.part, total: r.total, blob: r.blob }));
    return key;
  } catch { return null; }
}

/** Videos kept for this story (oldest first). Old ones (over a week) are cleaned up. */
export async function keptVideos(storyId) {
  try {
    const all = (await run("readonly", (s) => s.getAll())) || [];
    for (const v of all) if (Date.now() - v.at > WEEK) await forgetVideo(v.key);
    return all.filter((v) => v.storyId === storyId && Date.now() - v.at <= WEEK).sort((a, b) => a.at - b.at);
  } catch { return []; }
}

export async function forgetVideo(key) {
  if (!key) return;
  try { await run("readwrite", (s) => s.delete(key)); } catch { /* fine */ }
}
