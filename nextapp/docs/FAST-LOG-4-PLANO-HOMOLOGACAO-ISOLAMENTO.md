# FAST Log 4.0 — plano de homologação de isolamento multiempresa

**Status:** especificação de testes; ainda não é evidência de homologação real.  
**Escopo:** projeto Supabase isolado, nunca produção.  
**Regra:** nenhum teste deve usar tokens, dados ou buckets reais de clientes.

## 1. Pré-condições para executar testes reais

- Projeto Supabase de homologação independente de desenvolvimento e produção.
- Schema de tenants/memberships revisado e provisionado somente nesse projeto.
- Duas empresas sintéticas (A e B), com owner, operador, viewer e usuário sem membership.
- Dados sintéticos identificáveis por prefixo de teste e sem dados pessoais reais.
- Buckets privados de teste e credenciais OAuth fictícias/isoladas.
- Evidência de backup/restauração do ambiente de homologação antes de testes destrutivos.
- Limpeza limitada exclusivamente aos IDs e objetos criados pela própria suíte.

## 2. Matriz mínima por camada

| Camada | Cenário permitido | Cenário que deve ser negado | Evidência exigida |
|---|---|---|---|
| Auth | usuário A valida sua própria sessão | token ausente, expirado ou inválido | resposta HTTP e logs sem token |
| Tenant/membership | A possui membership ativa em A | A solicita B, membership suspensa/removida, tenant inativo | 403/401 conforme contrato |
| Grants | grant explícito libera módulo/ação concedidos | papel isolado ou grant de outro módulo/ação | teste positivo e negativo |
| SELECT | A lê registros pertencentes a A | A consulta IDs de B ou registros sem titularidade resolvida | resultado vazio/negação RLS |
| INSERT | criação deriva tenant/autor da sessão e vínculo validado | payload tenta informar tenant/user/autor de B | registro criado somente em A ou 403 |
| UPDATE | A altera somente registro de A com grant | A altera registro B, tenant_id, proprietário ou estado não permitido | nenhuma alteração cruzada |
| DELETE | exclusão lógica/tombstone permitida por grant específico | exclusão cruzada ou sem permissão | tombstone no escopo correto; trilha auditável |
| RPC | função valida auth.uid(), tenant e ação | chamada direta sem vínculo ou com IDs de B | retorno negado e grants EXECUTE revisados |
| Storage | upload/download em caminho de A após autorização da entidade | acesso por path/ID de B, bucket público ou URL expirada | bucket privado e URL assinada curta |
| Realtime | assinatura limitada a linhas autorizadas de A | canal/alteração de B | nenhum evento de B recebido por A |
| Paginação/totais | contagens e agregações consideram somente A | total, filtro ou exportação inclui B | comparação de linhas e agregados |
| Offline/sync | fila, retry e tombstone preservam tenant da entidade | replay de operação em outro tenant | teste de reconciliação e idempotência |

## 3. Testes específicos das páginas Next.js

As páginas `/relatorio`, `/pendentes`, `/despesas` e `/clientes` permanecem bloqueadas para lançamento SaaS até que cada leitura:
1. obtenha token da sessão no servidor;
2. valide identidade no Auth;
3. resolva tenant e membership ativos;
4. exija grant explícito para módulo/ação;
5. aplique escopo de titularidade na consulta do servidor/repositório;
6. negue acesso em falha, ambiguidade ou ausência de vínculo;
7. tenha testes HTTP com A e B e verificação RLS real.

Não é suficiente filtrar no componente, esconder links no menu ou aceitar tenantId/userId do navegador como autoridade.

## 4. Cobertura automatizada atualmente existente na branch

- Contratos puros de contexto e grants: membership ausente/inativa, tenant inativo, papel sem grant, módulo/ação diferentes.
- Serviço: falhas do repositório negam acesso, identidade autenticada é usada para buscar membership.
- Handler HTTP: sessão ausente, tenantId inválido, Auth inválido/indisponível, membership cruzada, resposta mínima sem cache.
- Repositório PostgREST: filtros por ID, par user_id + tenant_id, token de usuário, chave publicável, resultados ambíguos, status/papel inválidos, falhas HTTP/JSON e membership cruzada.
- Fixtures são sintéticas e executam sem conectar ao Supabase.

**Não coberto ainda:** RLS efetiva em PostgreSQL, políticas de Storage, RPC SECURITY DEFINER, Realtime, autenticação real com refresh concorrente, endpoints operacionais e dados históricos/backfill. Testes unitários/estáticos não substituem essas evidências.

## 5. Critério de aprovação por tabela

Uma tabela só pode ser liberada quando houver:
- proprietário/tenant definido para registros novos e antigos;
- chaves e relações documentadas, incluindo órfãos e duplicidades;
- políticas RLS testadas com usuários A/B para SELECT/INSERT/UPDATE/DELETE;
- grants de RPC e funções SECURITY DEFINER revisados;
- cobertura de APIs, relatórios, exportação, Storage e sincronização;
- evidência de que usuário sem membership, membership suspensa e tenant suspenso falham fechado;
- plano de rollback e restauração testado.

## 6. Bloqueios que permanecem

- Projeto Supabase de homologação e variáveis por ambiente ainda não confirmados.
- Schema draft de tenants ainda não homologado.
- Titularidade de parte dos dados legados não resolvida; registros órfãos ficam em quarentena.
- As quatro páginas operacionais ainda não aplicam tenant/membership/grants no caminho de leitura.
- Policies permissivas legadas precisam de plano de substituição, não de simples adição de policies restritivas (policies permissivas combinam por OR).
- Nenhum backfill, migration, alteração de RLS, Storage, segredo, merge ou deploy de produção foi autorizado ou executado.

## 7. Sequência técnica recomendada

1. Criar/provisionar homologação isolada e validar restauração.
2. Provisionar schema draft revisado no projeto isolado.
3. Criar fixtures A/B e executar testes de contexto/membership/grants.
4. Implementar policies RLS por tabela com testes negativos.
5. Testar Storage/RPC/Realtime.
6. Implementar repositórios tenant-aware para leitura, começando por um módulo.
7. Migrar uma página de leitura por vez e executar testes HTTP ponta a ponta.
8. Só depois planejar escrita/CRUD, backfill e rollout gradual.

