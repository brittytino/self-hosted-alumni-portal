import { seed } from "./seed";
import { sqlite } from "./sqlite";
import { Store } from "./store";

const file = process.env.DATABASE_PATH ?? "./data/portal.db";
const store = new Store(sqlite(file));
if (store.all("users").length) {
  console.error(`${file} already has members. Point DATABASE_PATH at a new file to load sample data.`);
  process.exit(1);
}
await seed(store);
console.log(`Sample data written to ${file}.\nSign in as admin@example.org, mod@example.org or member@example.org with the password "demo-password".\nThis is for trying things out. Never run a real portal on it.`);
