# Sessão FAST Log 4.0 — renovação segura

## Fluxo implementado

1. O login chama Supabase Auth no servidor.
2. A aplicação grava access token, refresh token e expiração em cookies separados, todos `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
3. O proxy Next.js verifica as páginas protegidas. Com menos de 60 segundos restantes, envia o refresh token ao endpoint oficial do Supabase Auth.
4. A resposta deve conter um novo access token, um novo refresh token e uma expiração válida. Os três cookies são atualizados na mesma resposta.
5. Refresh revogado/inválido encerra os cookies locais. Falhas temporárias de rede ou serviço não limpam os cookies.
6. Logout tenta revogar a sessão remota e sempre remove os três cookies locais.

## Cookies

| Cookie | Conteúdo | Finalidade |
|---|---|---|
| `fast_token` | Access token | Consultas server-side |
| `fast_refresh` | Refresh token rotacionável | Renovação server-side |
| `fast_expira_em` | Timestamp de expiração | Evitar refresh em toda navegação |

Nenhum token é colocado em `localStorage`, HTML, query string ou resposta visível ao cliente.

## Compatibilidade

Sessões antigas que possuem somente `fast_token` continuam funcionando até o token expirar. Como não existe refresh token disponível para essas sessões, o usuário precisará entrar novamente uma vez após a atualização.

## Validação necessária antes da publicação

- Confirmar no projeto Supabase de homologação o comportamento de rotação, reutilização e expiração de refresh tokens.
- Testar duas abas simultâneas e duas requisições concorrentes perto da expiração. O Supabase pode detectar reutilização de refresh token se duas renovações concorrentes forem feitas com o mesmo token; a estratégia deve ser validada com a configuração real.
- Testar refresh inválido, Auth indisponível, logout, sessão revogada e troca de senha.
- Confirmar que todas as páginas protegidas e futuras rotas de API passam pela mesma política de sessão.

A implementação ainda não foi validada end-to-end em uma prévia Vercel ou em um projeto Supabase isolado. Não considerar a renovação homologada em produção.
