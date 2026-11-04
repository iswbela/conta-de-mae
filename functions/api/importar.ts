// Cloudflare Pages Functions: atende /api/importar na publicação.
import { handleImport } from "../../src/importarServidor";
export const onRequest = ({ request }: { request: Request }) =>
  handleImport(request);
