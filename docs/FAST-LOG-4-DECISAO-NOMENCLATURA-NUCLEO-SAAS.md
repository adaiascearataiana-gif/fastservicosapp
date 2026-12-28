# FAST Log 4.0 — decisão de nomenclatura do núcleo SaaS

**Estado:** decisão arquitetural proposta para revisão; não cria nem altera objetos no banco.  
**Motivo:** os documentos iniciais usaram nomes conceituais diferentes (`tenants`/`tenant_memberships` e `saas_tenants`/`saas_memberships`). A implementação não deve avançar com dois vocabulários concorrentes.

## Decisão proposta

Adotar o prefixo `saas_` para as entidades exclusivas da plataforma, evitando colisão com tabelas operacionais legadas e deixando explícito o domínio comercial:

| Nome canônico proposto | Responsabilidade |
|---|---|
| `saas_tenants` | Empresas clientes e tenant interno FAST |
| `saas_memberships` | Vínculo Auth user ↔ empresa, status e papel-base |
| `saas_invitations` | Convites com hash de token, validade e revogação |
| `saas_roles` | Papéis definidos para cada empresa, se necessário |
| `saas_permissions` | Grants explícitos por membership/papel, módulo e ação |
| `saas_plans` | Catálogo versionado de planos |
| `saas_plan_features` | Entitlements e limites por plano |
| `saas_subscriptions` | Ciclo de assinatura por tenant |
| `saas_invoices` | Referências e estados de cobrança |
| `saas_usage` | Consumo agregado por tenant/período |
| `saas_webhook_events` | Idempotência e trilha de eventos de provedores |
| `saas_audit_logs` | Auditoria administrativa e de segurança |
| `saas_support_tickets` | Suporte da plataforma, com tenant de origem quando aplicável |

O modelo de motorista permanece uma entidade operacional distinta (por exemplo, perfil de motorista por tenant), não uma membership nem uma identidade Auth.

## Regras de identidade e cardinalidade

- `saas_tenants.id`: UUID.
- `saas_memberships.tenant_id`: FK para `saas_tenants.id`.
- `saas_memberships.user_id`: FK para `auth.users.id`.
- Unicidade de membership em `(tenant_id, user_id)`.
- Uma identidade Auth pode ter memberships em várias empresas.
- Estado ativo do tenant e da membership é obrigatório em toda autorização.
- O slug é identificador de navegação, nunca prova de autorização.
- Preferência de tenant ativo, caso exista, é apenas conveniência de interface; sempre revalidada no servidor.

Os tipos e constraints acima são proposta de domínio, não schema já confirmado ou aplicado.

## Regras de autorização

1. A identidade vem da sessão Auth validada no servidor.
2. O tenant solicitado é resolvido por ID/slug e precisa estar ativo.
3. A membership é consultada por `user_id AND tenant_id`.
4. A permissão exige grant explícito para módulo e ação.
5. A consulta/alteração de dados deve restringir o registro ao tenant validado.
6. RLS repete o isolamento no Postgres.
7. Falhas de sessão, membership, RPC ou banco negam acesso.
8. Papéis de plataforma e suporte não implicam acesso irrestrito aos dados operacionais dos clientes.

## Relação com o legado

Não renomear tabelas antigas nem reaproveitar entidades com semântica diferente. O tenant FAST interno será criado por processo controlado e o backfill de dados legados será documentado por tabela, com contagens, IDs, exceções e rollback.

Antes de atribuir tenant_id a qualquer tabela operacional, classificar sua propriedade como:
- `tenant_owned`: pertence a uma empresa;
- `platform_global`: configuração compartilhada da plataforma;
- `external_customer`: cadastro de usuário/cliente externo do portal;
- `join_or_event`: relação, evento ou tombstone cujo tenant deve ser derivado sem ambiguidade;
- `unresolved`: ownership ainda não comprovado; não migrar.

## Pendências antes do SQL

- Revisar este vocabulário com todos os documentos e contratos já existentes.
- Confirmar se há objetos `saas_*` ou nomes equivalentes fora do inventário público consultado.
- Definir o modelo de permissões sem conflito com os papéis FAST internos atuais.
- Definir bootstrap seguro do tenant interno e primeiro proprietário da plataforma.
- Validar em staging com duas empresas sintéticas.
- Especificar RLS e testes negativos para cada tabela/endpoint/bucket.

## Limites

Este registro resolve a divergência documental de nomenclatura como proposta para a próxima etapa. Não cria tabelas, não executa migrations, não altera dados, Auth, RLS, Storage ou produção.
