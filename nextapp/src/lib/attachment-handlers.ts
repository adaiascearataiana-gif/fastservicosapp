type Session = { token: string; email?: string } | null;
type Dependencies = {
  getSession: () => Promise<Session>;
  fetcher: typeof fetch;
  root: string;
  key: string;
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const denied = () => json({ erro: "Sessão ausente, inválida ou sem autorização administrativa." }, 401);

export function storageObjectName(value: unknown, root: string): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.origin !== new URL(root).origin) return null;
    const prefixes = ["/storage/v1/object/sign/documentos/", "/storage/v1/object/public/documentos/"];
    const prefix = prefixes.find((item) => url.pathname.startsWith(item));
    if (!prefix) return null;
    const raw = url.pathname.slice(prefix.length);
    if (!raw || raw.includes("/")) return null;
    const name = decodeURIComponent(raw);
    return /^[a-zA-Z0-9_-]{1,24}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png|webp)$/i.test(name) ? name : null;
  } catch { return null; }
}

export function createAttachmentDeleteHandler(deps: Dependencies) {
  return async (req: Request): Promise<Response> => {
    let session: Session;
    try { session = await deps.getSession(); }
    catch { return json({ erro: "Não foi possível validar a sessão administrativa." }, 503); }
    if (!session) return denied();
    let body: { url?: unknown };
    try { body = await req.json() as { url?: unknown }; }
    catch { return json({ erro: "Corpo JSON inválido." }, 400); }
    const name = storageObjectName(body.url, deps.root);
    if (!name) return json({ erro: "Anexo inválido ou fora do bucket permitido." }, 400);
    try {
      const response = await deps.fetcher(`${deps.root}/storage/v1/object/documentos/${encodeURIComponent(name)}`, {
        method: "DELETE", headers: { apikey: deps.key, Authorization: `Bearer ${session.token}` }, cache: "no-store",
      });
      if (response.status === 404) return json({ ok: true, jaAusente: true });
      if (!response.ok) return json({ erro: "Storage não confirmou a exclusão do anexo." }, response.status === 401 || response.status === 403 ? 403 : 502);
      return json({ ok: true });
    } catch { return json({ erro: "Falha de comunicação com Storage; exclusão não confirmada." }, 502); }
  };
}

export function createDownloadRenewHandler(deps: Dependencies) {
  return async (req: Request): Promise<Response> => {
    let session: Session;
    try { session = await deps.getSession(); }
    catch { return json({ erro: "Não foi possível validar a sessão administrativa." }, 503); }
    if (!session) return denied();
    try {
      const requested = new URL(req.url).searchParams.get("url");
      if (!requested) return json({ erro: "URL do arquivo obrigatória." }, 400);
      const original = new URL(requested);
      if (original.origin !== new URL(deps.root).origin) return json({ erro: "Origem do arquivo não permitida." }, 400);
      const prefixes = ["/storage/v1/object/sign/documentos/", "/storage/v1/object/public/documentos/"];
      const prefix = prefixes.find((item) => original.pathname.startsWith(item));
      if (!prefix) return json({ erro: "Caminho de arquivo não permitido." }, 400);
      const path = decodeURIComponent(original.pathname.slice(prefix.length));
      if (!path || path.includes("..") || path.includes(String.fromCharCode(92)) || path.startsWith("/")) return json({ erro: "Caminho de arquivo inválido." }, 400);
      const signed = await deps.fetcher(`${deps.root}/storage/v1/object/sign/documentos/${path.split("/").map(encodeURIComponent).join("/")}`, {
        method: "POST", headers: { apikey: deps.key, Authorization: `Bearer ${session.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ expiresIn: 3600 }), cache: "no-store",
      });
      if (!signed.ok) return json({ erro: "Não foi possível renovar o acesso ao arquivo." }, signed.status === 401 || signed.status === 403 ? 403 : 502);
      const payload = await signed.json() as { signedURL?: string };
      if (!payload.signedURL) return json({ erro: "Storage não retornou um link assinado." }, 502);
      const rawDestination = payload.signedURL.startsWith("http")
        ? payload.signedURL
        : deps.root + "/storage/v1" + (payload.signedURL.startsWith("/") ? "" : "/") + payload.signedURL;
      const destination = new URL(rawDestination);
      if (destination.origin !== new URL(deps.root).origin || !destination.pathname.startsWith("/storage/v1/object/sign/documentos/")) {
        return json({ erro: "Storage retornou um link assinado fora do bucket permitido." }, 502);
      }
      return new Response(null, { status: 302, headers: { Location: destination.toString() } });
    } catch { return json({ erro: "URL de arquivo inválida." }, 400); }
  };
}
