# FAST Log 4.0 — testes de autorização das consultas

## Objetivo

Cobrir o comportamento de sessão e privilégio em cada função de leitura da fundação Next.js. Estes testes usam respostas HTTP simuladas; não acessam nem alteram o Supabase.

## Funções cobertas

- `listarRotas`
- `totais`
- `listarPendentes`
- `listarDespesas`
- `listarClientes`

## Contrato esperado

| Resposta Supabase | Resultado no servidor | Comportamento |
|---|---|---|
| HTTP 401 | `NaoAutorizado` | Sessão inválida/expirada; fluxo pode redirecionar para login |
| HTTP 403 | `FalhaValidacaoAcesso` | Preservar a sessão; indicar privilégio/política/configuração |
| HTTP 5xx/rede | Erro de serviço | Não declarar sessão revogada |

O arquivo `nextapp/tests/query-auth.test.mjs` verifica os dois primeiros casos para todas as cinco funções. A suíte existente também cobre autenticação geral, RPC de permissões, paginação, datas e o rascunho SQL.

## Limites

- São testes unitários com `fetch` simulado; não provam que as policies reais do Supabase estejam corretas.
- Não substituem testes de integração com usuários separados em homologação.
- As permissões por módulo continuam sem ligação às páginas até que o SQL seja validado em ambiente isolado.
- Nenhuma alteração de banco ou configuração de produção foi feita nesta etapa.
