# FAST Log 4.0 — contrato canônico multiempresa

**Status:** proposta técnica para homologação; não aplicada.  
**Branch:** `fast-log-4/migration-foundation`  
**Objetivo:** permitir várias empresas isoladas na mesma plataforma SaaS sem atribuir dados legados a uma empresa por suposição.

## Decisões de modelo

### Empresa — `public.tenants`

- Identificador UUID gerado no banco; é a chave estável usada pelo contexto.
- `name` é o nome de exibição; `slug` é identificador legível e único, normalizado em minúsculas.
- Estados aceitos: `active`, `suspended`, `closed`. Somente `active` permite contexto operacional.
- `created_by` referencia `auth.users.id`; não substitui a membership do proprietário.
- Datas de criação/atualização são mantidas no banco.

### Associação — `public.tenant_memberships`

- Chave primária composta `(tenant_id, user_id)`; uma pessoa pode pertencer a várias empresas, mas só existe uma associação por empresa.
- `user_id` referencia exclusivamente `auth.users.id`; nunca usar ID de funcionário, motorista, cliente, e-mail ou login legado como identidade Auth.
- Estados: `invited`, `active`, `suspended`, `removed`. Apenas `active` autoriza acesso operacional.
- Papéis: `owner`, `admin`, `manager`, `operator`, `viewer`. O papel identifica responsabilidade; não concede automaticamente permissões de módulo.
- Convites e mudanças de papel/estado são operações administrativas server-side. Não há escrita direta pelo navegador.

### Permissões

O contrato TypeScript já separa papel de autorização: módulos `fast`, `rotas`, `despesas`, `clientes`, `motoristas`, `equipe`, `relatorios`, `configuracoes`; ações `view`, `create`, `update`, `delete`, `manage`.

A tabela de grants por empresa/usuário será uma etapa própria, com FK composta para membership, chave única por módulo/ação e negação por padrão. Não foi incluída nesta primeira migration porque o adaptador atual só consulta empresa e associação; antes de codificar grants é necessário fechar o fluxo de gestão de permissões e auditoria. O papel sozinho não autoriza mutações.

## RLS proposto no draft SQL

- Usuário autenticado pode ler somente a própria linha de membership.
- Usuário autenticado pode ler tenant somente se existir membership `active` vinculada ao seu `auth.uid()` e o tenant também estiver `active`.
- O usuário pode consultar a própria linha de membership mesmo quando o vínculo está `invited`, `suspended` ou `removed`, mas isso não libera leitura do tenant nem contexto operacional.
- Não há INSERT/UPDATE/DELETE para `anon` ou `authenticated`.
- Provisionamento de empresa, criação da membership inicial de owner, convites e alterações de estado ficam em backend confiável com credenciais protegidas.
- O primeiro owner nunca é escolhido por autoinscrição pública.
- O adaptador PostgREST usa token Auth do usuário, sem `service_role`; filtros enviados pelo cliente não substituem RLS.

## Arquivo SQL

`nextapp/sql/fastlog4-tenant-schema.draft.sql` é um rascunho aditivo para projeto Supabase isolado. Ele não foi executado. A política `tenants_select_member` consulta a associação sob RLS; `tenant_memberships_select_self` restringe a leitura à identidade autenticada.

## Estratégia de dados legados — sem backfill neste momento

Não adicionar `tenant_id` às tabelas operacionais até responder e validar:

1. Qual pessoa/entidade será o titular legal e operacional inicial da conta FAST Log?
2. Todos os registros existentes pertencem a uma única empresa, ou existem dados de clientes/terceiros que exigem separação?
3. Como tratar dados compartilhados, rotas antigas, despesas, arquivos do Drive, fotos, tombstones em `fast_apagados`, e referências sem FK formal?
4. Como reconciliar órfãos e duplicidades sem alterar IDs ou histórico?
5. Qual snapshot/backup verificável, janela de manutenção e procedimento de rollback serão usados?

O plano futuro é aditivo: adicionar coluna inicialmente nullable, mapear e reconciliar cada linha, comparar contagens e relações, validar com usuários de teste, e só então discutir NOT NULL, índices e policies por tabela. Nenhum registro pode receber um tenant presumido.

## Matriz mínima de homologação

| Cenário | Resultado esperado |
|---|---|
| Usuário A1 membro ativo da empresa A | Lê A e sua própria membership |
| Usuário A2 membro ativo da empresa A | Lê A e sua própria membership |
| Usuário B1 membro ativo da empresa B | Lê B, não A |
| Usuário sem membership | Não lê nenhum tenant |
| Membership invited/suspended/removed | Contexto operacional negado |
| Tenant suspended/closed | Contexto operacional negado |
| Cliente tenta trocar tenant_id/user_id no PostgREST | RLS continua limitando linhas |
| Navegador tenta INSERT/UPDATE/DELETE | Negado por grants/RLS |
| Banco/rede/JSON indisponível | Serviço falha fechado |

Além desses casos, executar testes negativos de IDOR, isolamento de arquivos, RPCs e endpoints. RLS nas duas tabelas de cadastro não isola por si só as tabelas de negócio.

## Critérios para integrar em uma rota piloto

1. Draft aplicado apenas em projeto isolado, após revisão.
2. Matriz RLS acima aprovada com usuários Auth sintéticos.
3. Provisionamento transacional de tenant + owner demonstrado e auditado.
4. Repositório executado contra Supabase de homologação com tokens reais de usuários de teste.
5. Teste de tentativa de acesso cruzado comprovadamente negado.
6. Sessão Auth validada no servidor antes de chamar o repositório.
7. Rota piloto sem leitura/escrita de tabelas legadas ou com escopo tenant validado de ponta a ponta.
8. Plano de rollback documentado.

## Limites atuais

- Nenhuma tabela foi criada no Supabase.
- Nenhum dado legado recebeu tenant_id.
- Nenhuma página ou consulta operacional foi conectada ao contexto multiempresa.
- Nenhum papel/grant está ativo em produção.
- Sem merge, deploy ou alteração de produção.
