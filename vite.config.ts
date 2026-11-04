import { defineConfig } from "vitest/config";
import type { Connect, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { handleImport } from "./src/importarServidor.ts";
// /api/importar em npm run dev e npm run preview. Na publicação, o mesmo
// tratamento roda em api/importar.ts, função da Vercel.
const importMiddleware: Connect.NextHandleFunction = async (req, res) => {
  const response = await handleImport(
    new Request(
      new URL(req.originalUrl ?? req.url ?? "/", "http://localhost"),
      {
        method: req.method,
      },
    ),
  );
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(Buffer.from(await response.arrayBuffer()));
};
const importApi: Plugin = {
  name: "importar",
  configureServer: (server) => {
    server.middlewares.use("/api/importar", importMiddleware);
  },
  configurePreviewServer: (server) => {
    server.middlewares.use("/api/importar", importMiddleware);
  },
};
export default defineConfig({
  plugins: [react(), tailwindcss(), importApi],
  test: { include: ["src/**/*.test.ts"] },
});
