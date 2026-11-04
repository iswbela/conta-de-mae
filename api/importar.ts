// Função da Vercel: atende /api/importar na publicação.
import { handleImport } from "../src/importarServidor.ts";
export const config = { runtime: "edge" };
export default (request: Request) => handleImport(request);
