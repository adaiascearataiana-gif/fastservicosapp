import { getFastSession } from "@/lib/fast-session";
import { KEY, RAIZ } from "@/lib/supabase";
import { createDownloadRenewHandler } from "@/lib/attachment-handlers";

// Renova links privados usando sessão administrativa; dependências injetáveis permitem testes sem Storage real.
export const GET = createDownloadRenewHandler({
  getSession: getFastSession,
  fetcher: fetch,
  root: RAIZ,
  key: KEY,
});
