# FAST Log 4.0 — identidade de motorista e vínculo multiempresa

Status: auditoria de esquema; nenhuma alteração foi aplicada ao Supabase.

## Evidências confirmadas no projeto legado

Consulta somente leitura ao catálogo `information_schema.columns` confirmou:

- `motoristas`: `id bigint`, `dados jsonb`, `updated_at timestamptz`. Não existe coluna `auth_user_id`, `tenant_id` ou `status` relacional nessa tabela.
- `motorista_acessos`: `id bigint`, `employee_id text`, `employee_name text`, `username text`, `salt text`, `hash text`, `motorista_id bigint`, `active boolean`, `created_at timestamptz`.
- `sequencias_itens`: `id bigint`, `rota_id bigint`, `motorista text`, `motorista_id bigint`, além de campos de entrega e comprovantes.
- `motorista_fotos`: `id bigint`, `motorista_id bigint`, `item_id bigint`, `foto text`, `tipo text`, `processado boolean` e metadados.
- `rotas`: `id bigint`.

Não foram encontradas FKs formais entre essas tabelas. Na consulta de contagem, `motoristas` e `motorista_fotos` estavam vazias; `motorista_acessos` não foi assumida como tabela de identidade Auth.

## Decisões de segurança

1. Não converter `motorista_acessos.username/salt/hash` em identidade Supabase Auth automaticamente.
2. Não assumir que `employee_id`, nome ou telefone identificam de forma única um motorista.
3. Não criar vínculo por aproximação de nomes entre `motoristas`, `sequencias_itens` e Auth.
4. O vínculo SaaS futuro deve ser explícito: tenant ativo + membership ativa + perfil de motorista associado a uma identidade Auth. Deve haver unicidade e trilha de auditoria.
5. O motorista só poderá consultar/alterar entregas atribuídas a ele dentro do mesmo tenant; upload/download de comprovantes revalidará esse vínculo no servidor.
6. A migração de contas legadas precisa de processo de convite/ativação e verificação do titular, com tratamento de duplicidades e contas órfãs.

## Estado do código Next.js

- `tenant-context.ts` e `tenant-service.ts` implementam contratos puros e negação por padrão; não consultam banco nem validam sessão por conta própria.
- `supabase.ts` já valida sessão Auth e autorização FAST legada, mas ainda não carrega tenant/membership.
- `proxy.ts` renova cookies de sessão; não é autorização multiempresa e não substitui validação nos handlers.
- Não há handlers de API do novo fluxo de arquivos/identidade no diretório atual do app.
- O projeto ainda não tem um repositório Supabase tenant-scoped implementado para esses contratos.

## Próxima implementação segura

Antes de endpoints ou policies, definir e revisar o modelo canônico `tenants`, `tenant_memberships`, `driver_profiles` e permissões por módulo/ação, incluindo FKs/índices/uniqueness. Em seguida criar um repositório server-only que obtenha `user.id` exclusivamente da sessão validada, filtre membership por `user_id + tenant_id`, e tenha testes negativos entre duas empresas. Só então ligar handlers e UI. A migration deve continuar draft até homologação isolada com backup e rollback.

## CI

O workflow #226 foi concluído com sucesso no commit `97809d9afc66bed01eca9dea167b8ad6bee52fa0`: Typecheck, Tests, Lint e Build concluídos com sucesso. Esse resultado pertence somente àquele SHA; commits posteriores precisam de execução própria.

## Auditoria complementar do login legado — 27/12/2026

Inspeção direta de `app-motorista/index.html` confirmou um fluxo distinto do cadastro por Supabase Auth descrito em partes do contrato:

- O login operacional consulta `motorista_acessos` via REST do Supabase e recebe `employee_id`, `username`, `salt`, `hash`, `active` e `motorista_id`.
- O navegador deriva PBKDF2 com SHA-256, 600.000 iterações e compara o resultado com o hash recebido pelo cliente.
- Após autenticar, grava em `localStorage` um objeto de sessão contendo identificador, username, nome, motorista_id e timestamp. A opção “lembrar” persiste esse objeto.
- A autorização de itens no cliente usa `motorista_id` e, como fallback, comparação de nome do motorista. Isso é filtro de interface e não constitui controle de acesso no servidor.
- As chamadas REST visíveis nesse fluxo usam a chave pública do projeto como bearer; portanto a senha derivada no navegador não cria uma sessão Auth nem prova identidade perante RLS.

### Consequências para a migração

1. O login legado não deve ser descrito como Supabase Auth/OTP para a sessão operacional. O cadastro/recuperação pode ter outro fluxo; separar os dois no inventário.
2. Não é seguro apenas trocar o armazenamento local ou esconder `salt/hash`: a tabela e as operações REST precisam deixar de expor credenciais e dados a clientes não confiáveis.
3. O destino deve autenticar com Supabase Auth, resolver o perfil de motorista no servidor e validar tenant, membership, aprovação e atribuição do item em cada operação.
4. Durante a transição, manter o app legado funcionando até existir fluxo de ativação de contas, reconciliação de motoristas e testes de duas empresas; não revogar policies nem apagar credenciais em produção nesta etapa.
5. A comparação por nome não pode ser critério de autorização no novo fluxo. IDs explícitos e vínculo validado no servidor são obrigatórios.

### Bloqueio de aceite adicional

O módulo Motorista não pode ser considerado migrado enquanto a autenticação operacional depender de `motorista_acessos.salt/hash`, sessão em `localStorage` e filtragem de atribuição no navegador. Exigir teste negativo com usuário adulterando `motorista_id` e `item_id`, além de acesso cruzado entre tenants, antes de qualquer cutover.

Esta atualização é documental, baseada no código da branch. Nenhuma tabela, credencial, policy, sessão ou dado foi alterado.

## Contrato canônico de identidade do Motorista — 27/12/2026

### Identidade e perfil

- `auth.users.id` é a única identidade de autenticação; e-mail/telefone são contatos, não chaves de autorização.
- Entidade futura `driver_profiles` (nome provisório): `id uuid`, `tenant_id uuid`, `user_id uuid`, referências legadas nullable `legacy_motorista_id bigint` e `legacy_access_id bigint`, `display_name`, status (`invited|active|suspended|removed`), campos de aprovação auditáveis e timestamps.
- Restrições propostas: unicidade de `(tenant_id,user_id)`; unicidade parcial de referências legadas dentro do tenant; índices por tenant/status e user_id. Desligamento é mudança de status, não exclusão física.
- Uma pessoa pode ter perfis separados em empresas distintas. Não associar automaticamente por nome, username, telefone ou employee_id.

### Convite e ativação

1. Administrador com grant explícito solicita convite.
2. Backend valida sessão, tenant, membership e autorização de gestão.
3. Convite Supabase Auth é enviado pelo servidor; cliente não escolhe user_id, tenant_id, papel ou status.
4. Perfil permanece convidado até confirmação e aprovação operacional.
5. Cada requisição revalida membership e perfil ativos; suspensão não depende de expiração do token.
6. Recuperação e troca de senha usam Supabase Auth; senha temporária nunca é registrada ou armazenada em texto claro.

### Autorização por requisição

Validar token no Auth; derivar user_id da resposta Auth; resolver tenant/membership; resolver perfil do motorista no mesmo tenant; validar grant explícito; validar atribuição do registro por IDs estáveis; executar com RLS real. Valores enviados pelo navegador (`tenant_id`, `user_id`, `motorista_id`, `item_id`) são seletores não confiáveis, nunca prova de autorização. Não usar comparação de nome como controle.

### Reconciliação legada

- `motorista_acessos` é fonte legada temporária, não identidade Auth.
- Nunca copiar `salt/hash` para perfis, metadata Auth ou logs.
- Reconciliar `motoristas.id`, `motorista_acessos.motorista_id`, `sequencias_itens.motorista_id` e texto `sequencias_itens.motorista` com relatório de duplicidades/órfãos e revisão manual.
- Preservar IDs e histórico na primeira migração; não reescrever dados históricos.
- Manter o login antigo até homologação e rollback aprovados.

### Critérios de aceite

- Testar sessão ausente/inválida/expirada, Auth indisponível, membership e perfil ausentes/inativos, tenant suspenso e tenant cruzado.
- Testar adulteração de tenant_id, user_id, motorista_id, item_id e IDs de fotos.
- Testar motoristas diferentes, nomes iguais em tenants diferentes, upload/download com bucket privado e RLS real.
- Homologar em Supabase isolado com duas empresas e ao menos quatro usuários.
- Regressão obrigatória: fila offline, sincronização, GPS, conclusão e comprovantes.

### Sequência

1. Revisar convite/aprovação.
2. Criar migration draft e testes RLS isolados.
3. Implementar repositório server-only de perfis e endpoint de sessão.
4. Migrar leitura, mutações e arquivos em etapas.
5. Executar dry-run de reconciliação e revisar órfãos/duplicidades.
6. Homologar regressões, rollback e grupo piloto.
7. Só então planejar desligamento do login antigo.

Esta definição é documental. Não cria usuários, não altera Supabase, policies, credenciais, dados operacionais ou deploy.
