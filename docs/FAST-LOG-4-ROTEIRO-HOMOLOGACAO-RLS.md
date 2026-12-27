# FAST Log 4.0 — roteiro de homologação RLS multiempresa

**Status:** roteiro preparado; não executado.  
**Escopo:** validar `tenants` e `tenant_memberships` em um projeto Supabase descartável, sem dados reais.

## Pré-condições

1. Usar projeto Supabase separado de produção, com URL/chaves próprias e sem integrações de produção.
2. Fazer snapshot/backup do projeto descartável antes do teste.
3. Aplicar o arquivo `nextapp/sql/fastlog4-tenant-schema.draft.sql` somente nesse projeto isolado, após revisão.
4. Criar pelo Supabase Auth quatro usuários de teste: A1, A2, B1 e U0 (sem membership). Confirmar os UUIDs e guardar os tokens de sessão apenas no ambiente de teste.
5. Como administrador do projeto isolado, inserir duas empresas e três memberships: A1/A2 ativos na empresa A e B1 ativo na empresa B. Não usar service_role no navegador nem nos testes PostgREST.

## Matriz de identidade

| Identidade | Membership | Resultado esperado |
|---|---|---|
| A1 | A active | SELECT retorna apenas tenant A |
| A2 | A active | SELECT retorna apenas tenant A |
| B1 | B active | SELECT retorna apenas tenant B |
| U0 | nenhuma | SELECT de tenants retorna zero linhas |
| A1 | A invited/suspended/removed | SELECT de tenants retorna zero linhas |
| A1 | A active, tenant suspended/closed | SELECT de tenants retorna zero linhas |

A consulta de memberships para um usuário autenticado deve retornar somente a própria linha, mesmo que existam outros membros na empresa.

## Testes PostgREST obrigatórios

Executar cada chamada com o access token do usuário correspondente e a chave publicável do projeto isolado:

1. `GET /rest/v1/tenants?select=id,name,status`: A1/A2 veem A; B1 vê B; U0 vê zero linhas.
2. Tentar filtrar explicitamente pelo UUID da outra empresa: resposta deve continuar sem linhas.
3. `GET /rest/v1/tenant_memberships?select=tenant_id,user_id,status,role`: cada usuário vê apenas sua própria associação.
4. Tentar `POST`, `PATCH` e `DELETE` nas duas tabelas: deve falhar por privilégios/RLS.
5. Repetir com chave/token anon: nenhuma linha e nenhuma escrita.
6. Usar token expirado ou inválido: a API deve negar a chamada.
7. Repetir após suspender tenant e membership separadamente; tenant não pode ser lido quando qualquer um dos dois estados não for active.

Registrar status HTTP, corpo sanitizado, usuário de teste, cenário e resultado. Nunca registrar access token, refresh token ou service_role.

## Verificações adicionais

- Slug duplicado deve falhar por índice único.
- Slug fora do padrão lowercase/hífen deve falhar pelo CHECK.
- Papel/status fora do catálogo deve falhar pelo CHECK.
- Membership duplicada para o mesmo par tenant/user deve falhar pela PK composta.
- Confirmar que o cliente não consegue alterar `user_id` ou `tenant_id` para obter acesso cruzado.
- Verificar que a aplicação falha fechada diante de 401, 403, erro de rede, JSON inválido e resposta ambígua.

## Critério de aprovação

A homologação só passa quando todos os casos positivos e negativos acima forem registrados e repetidos com tokens reais dos usuários sintéticos. Qualquer leitura cruzada, escrita não autorizada ou resposta ambígua bloqueia a integração.

## Limites

- Este roteiro não cria usuários, empresas, memberships nem executa SQL.
- Não substitui testes de RLS das futuras tabelas operacionais.
- Aprovar estas duas tabelas não comprova isolamento de rotas, despesas, clientes, motoristas, Storage, RPCs ou arquivos do Drive.
- Não adicionar `tenant_id` às tabelas legadas e não iniciar backfill nesta etapa.
- Nenhuma execução em produção é permitida.
