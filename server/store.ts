import type { Collections } from "../shared/types";

export type Name = keyof Collections;
export interface Blob { type: string; data: Uint8Array; ownerId: string }

/**
 * Where records are written. The store reads from memory and writes through to this,
 * so SQLite on a server and localStorage in the demo share every line above it.
 */
export interface Persistence {
  load(): Iterable<{ collection: string; id: string; json: string }>;
  save(collection: string, id: string, json: string): void;
  remove(collection: string, id: string): void;
  saveBlob(id: string, blob: Blob): void;
  loadBlob(id: string): Blob | undefined;
  removeBlob(id: string): void;
}

export class Store {
  private data = new Map<string, Map<string, unknown>>();
  private blobs = new Map<string, Blob>();

  constructor(private disk?: Persistence) {
    for (const row of disk?.load() ?? []) this.bucket(row.collection as Name).set(row.id, JSON.parse(row.json));
  }

  private bucket<K extends Name>(name: K): Map<string, Collections[K]> {
    let b = this.data.get(name);
    if (!b) this.data.set(name, (b = new Map()));
    return b as Map<string, Collections[K]>;
  }

  all<K extends Name>(name: K): Collections[K][] {
    return [...this.bucket(name).values()];
  }
  get<K extends Name>(name: K, id: string): Collections[K] | undefined {
    return this.bucket(name).get(id);
  }
  put<K extends Name>(name: K, doc: Collections[K]): Collections[K] {
    this.disk?.save(name, doc.id, JSON.stringify(doc));
    this.bucket(name).set(doc.id, doc);
    return doc;
  }
  /** Create a record, filling in its id and timestamp. */
  add<K extends Name>(name: K, doc: Omit<Collections[K], "id" | "createdAt"> & { id?: string; createdAt?: string }): Collections[K] {
    return this.put(name, { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...doc } as Collections[K]);
  }
  del<K extends Name>(name: K, id: string): void {
    this.disk?.remove(name, id);
    this.bucket(name).delete(id);
  }

  putBlob(id: string, blob: Blob) {
    if (this.disk) this.disk.saveBlob(id, blob);
    else this.blobs.set(id, blob);
  }
  getBlob(id: string): Blob | undefined {
    return this.disk ? this.disk.loadBlob(id) : this.blobs.get(id);
  }
  delBlob(id: string | null) {
    if (!id) return;
    this.disk?.removeBlob(id);
    this.blobs.delete(id);
  }
}
