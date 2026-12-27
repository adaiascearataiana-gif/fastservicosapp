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

## Risco de concorrência identificado

O proxy atual faz uma renovação independente por requisição. Duas abas ou duas requisições serverless podem ler o mesmo `fast_refresh` antes de qualquer resposta atualizar o cookie. Isso cria uma corrida de rotação:

1. Requisições A e B enviam o refresh token R0 quase ao mesmo tempo.
2. O Auth pode aceitar uma renovação e emitir R1; o tratamento da segunda chamada depende da política de reutilização configurada no projeto.
3. Respostas podem chegar ao navegador fora de ordem. Uma resposta atrasada pode gravar um conjunto de cookies mais antigo sobre um conjunto mais novo.
4. Um refresh token perdido/invalidado pode provocar novo login ou encerrar uma sessão que parecia válida.

Não foi demonstrado que essa corrida ocorre em todas as configurações do Supabase; é um risco técnico que precisa ser reproduzido em homologação. Um mutex em memória não é correção suficiente, pois requisições Vercel podem executar em instâncias diferentes.

## Estratégia de correção a validar

- Reproduzir concorrência com duas chamadas simultâneas usando o mesmo refresh token em um projeto Supabase isolado e registrar status, rotação e ordem das respostas sem expor tokens nos logs.
- Avaliar coordenação compartilhada e atômica por sessão, com armazenamento durável/compartilhado e expiração de lock, ou um broker de sessão server-side que serializa renovações. A escolha depende da configuração real e não deve armazenar tokens em texto aberto em logs.
- Garantir que uma resposta antiga não sobrescreva uma rotação mais recente; definir comportamento de retry e recuperação quando a resposta de Auth se perde após a rotação.
- Cobrir com testes de integração duas abas, duas instâncias, resposta fora de ordem, timeout após rotação, refresh revogado e logout concorrente.
- Não implementar lock local como se resolvesse concorrência distribuída, nem alterar configuração de produção para contornar o teste.

## Validação necessária antes da publicação

- Confirmar no projeto Supabase de homologação o comportamento de rotação, reutilização e expiração de refresh tokens.
- Testar duas abas simultâneas e duas requisições concorrentes perto da expiração.
- Testar refresh inválido, Auth indisponível, logout, sessão revogada e troca de senha.
- Confirmar que todas as páginas protegidas e futuras rotas de API passam pela mesma política de sessão.

A implementação ainda não foi validada end-to-end em uma prévia Vercel ou em um projeto Supabase isolado. Não considerar a renovação homologada em produção.
