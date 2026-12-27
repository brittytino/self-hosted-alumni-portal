import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Persistence } from "./store";

export function sqlite(file: string): Persistence & { close(): void } {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS docs (collection TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (collection, id)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS blobs (id TEXT PRIMARY KEY, type TEXT NOT NULL, owner TEXT NOT NULL, data BLOB NOT NULL);
  `);
  const save = db.prepare("INSERT INTO docs VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET json = excluded.json");
  const remove = db.prepare("DELETE FROM docs WHERE collection = ? AND id = ?");
  const saveBlob = db.prepare("INSERT OR REPLACE INTO blobs VALUES (?, ?, ?, ?)");
  const loadBlob = db.prepare("SELECT type, owner, data FROM blobs WHERE id = ?");
  const removeBlob = db.prepare("DELETE FROM blobs WHERE id = ?");
  return {
    load: () => db.prepare("SELECT collection, id, json FROM docs").all() as { collection: string; id: string; json: string }[],
    save: (c, id, json) => void save.run(c, id, json),
    remove: (c, id) => void remove.run(c, id),
    saveBlob: (id, b) => void saveBlob.run(id, b.type, b.ownerId, b.data),
    loadBlob: (id) => {
      const r = loadBlob.get(id) as { type: string; owner: string; data: Uint8Array } | undefined;
      return r && { type: r.type, ownerId: r.owner, data: r.data };
    },
    removeBlob: (id) => void removeBlob.run(id),
    close: () => db.close(),
  };
}
