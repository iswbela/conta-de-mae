// Função da Vercel: atende /api/importar na publicação. Roda em Node porque o
// Enjoei recusa (403) as chamadas que saem das funções Edge.
import { handleImport } from "../src/importarServidor.ts";
export const GET = (request: Request) => handleImport(request);
