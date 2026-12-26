# FAST Log 4.0 — inventário somente leitura do Supabase

**Projeto consultado:** `fastservicos` (`yhxuplhohhetzloxvgku`)  
**Região:** `us-east-2`  
**PostgreSQL:** 17.6.1.165  
**Estado observado:** `ACTIVE_HEALTHY`  
**Método:** listagem de schema e contagens; nenhuma linha foi alterada.

> As contagens são um retrato no momento da consulta, não uma garantia de que permaneçam iguais. Não foram extraídos dados pessoais.

## Tabelas operacionais confirmadas

| Tabela | Linhas observadas | Chave principal | Observações |
|---|---:|---|---|
| `rotas` | 1.517 | `id bigint` | Campos operacionais, pagamento, rastreio, fotos_refs e origem_importacao |
| `despesas` | 255 | `id bigint` | `forma_pgto` e `nome_cartao` também existem |
| `sequencias_itens` | 1.516 | `id bigint` | `fotos jsonb`, `extras jsonb`, motorista_id e metadados de conclusão |
| `clientes` | 201 | `id bigint` | `dados jsonb`; nome e telefone são colunas geradas |
| `destinos` | 691 | `id bigint` | endereço_obj, uso e local/nome |
| `motoristas` | 0 | `id bigint` | Coleção JSON em `dados` |
| `rh` | 0 | `id bigint` | Coleção JSON em `dados` |
| `despesas_empresa` | 0 | `id bigint` | Coleção JSON em `dados` |

Todas as tabelas acima estavam com RLS habilitado no momento da consulta.

## Identidade e permissões legadas

| Tabela | Linhas observadas | Estrutura confirmada |
|---|---:|---|
| `funcionarios` | 0 | `id uuid`, nome, email único, telefone, setor, matrícula única, cargo, status, biometria_ativa |
| `usuarios_permissoes` | 0 | `id uuid`, `funcionario_id uuid`, `modulo text`, `permissao text`, `ativo boolean` |
| `biometria` | 0 | vínculo `funcionario_id uuid` com funcionarios |

O banco confirmou a FK `usuarios_permissoes.funcionario_id -> funcionarios.id` e a FK correspondente de biometria. A tabela `funcionarios` é distinta da coleção de fichas `rh`.

### Efeito no modelo FAST Log 4.0

O rascunho `nextapp/sql/fastlog4-security-foundation.draft.sql` agora declara:
- `fast_profiles.employee_id -> funcionarios.id` (UUID);
- `fast_profiles.driver_id -> motoristas.id` (bigint);
- `fast_profiles.customer_id -> clientes.id` (bigint).

As três FKs usam `ON DELETE SET NULL`, para que a exclusão de um cadastro relacionado não apague o perfil de autenticação. Essas alterações continuam somente no arquivo SQL de rascunho; não foram aplicadas ao banco.

A tabela `usuarios_permissoes` estava vazia no snapshot. Por isso, ainda não é possível inferir os valores semânticos de `modulo` e `permissao` nem mapear usuários Auth para funcionários com base em registros existentes. O código legado precisa ser inspecionado antes de converter essa estrutura para `fast_permissions`.

## Alertas de segurança observados

O Supabase Security Advisor reportou no momento da consulta:

- 8 funções `SECURITY DEFINER` executáveis por `anon`;
- 11 funções `SECURITY DEFINER` executáveis por `authenticated`;
- 9 funções com `search_path` mutável;
- proteção contra senhas vazadas desativada.

Entre as funções listadas estão rotinas de suporte, rastreamento, atualização de dados do cliente, registro de exclusões e funções de autorização. A presença do alerta não prova exploração. Também não significa que todas devam ser bloqueadas: algumas podem ser parte do fluxo público de suporte, rastreamento e área do cliente.

**Ação segura:** inventariar cada função, chamadas no código e contrato de autenticação; testar em homologação; só então propor revogações/grants específicos. Nenhuma permissão foi revogada nesta consulta.

## Limites

- Consulta feita no projeto ativo `fastservicos`; nenhuma branch de desenvolvimento Supabase estava listada.
- Nenhum SQL foi executado para alterar schema, dados, políticas, buckets, funções ou Auth.
- A matriz de permissões ainda não está ativa.
- Contagens e alertas devem ser atualizados antes da homologação final.
