import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { sqlite } from "../server/sqlite";
import { Store } from "../server/store";

it("keeps records and images across a restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "portal-"));
  const file = join(dir, "a.db");
  try {
    let disk = sqlite(file);
    let s = new Store(disk);
    const kept = s.add("invites", { code: "A", label: "x", uses: 0, maxUses: 1, expiresAt: null });
    const gone = s.add("invites", { code: "B", label: "y", uses: 0, maxUses: 1, expiresAt: null });
    s.put("invites", { ...kept, uses: 1 });
    s.del("invites", gone.id);
    s.putBlob("img", { type: "image/png", ownerId: "u", data: new Uint8Array([1, 2, 3]) });
    disk.close();
    disk = sqlite(file);
    s = new Store(disk);
    expect(s.all("invites")).toEqual([{ ...kept, uses: 1 }]);
    expect([...s.getBlob("img")!.data]).toEqual([1, 2, 3]);
    s.delBlob("img");
    expect(s.getBlob("img")).toBeUndefined();
    disk.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
