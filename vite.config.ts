import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": at("./src"), "@shared": at("./shared") } },
  server: { port: 5173, proxy: { "/api": "http://localhost:3000" } },
  // Inlined fonts would need a weaker content security policy.
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  test: { include: ["tests/**/*.test.ts"] },
});
