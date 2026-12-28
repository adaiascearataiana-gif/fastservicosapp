# FAST Log 4.0 — plano técnico de implementação multi-tenant

**Estado:** plano técnico derivado da inspeção do código e do inventário read-only; não aplicado em banco nem em produção.  
**Branch:** `fast-log-4/migration-foundation`  
**Objetivo:** transformar a fundação autenticada atual em uma aplicação SaaS multiempresa sem comprometer os dados e fluxos legados.

## 1. Diagnóstico confirmado da fundação atual

A aplicação Next.js existente ainda é um painel interno de leitura:

- O login chama Supabase Auth e exige o RPC `fast_autorizado`.
- As rotas protegidas usam cookies HttpOnly `fast_token`, `fast_refresh` e `fast_expira_em`.
- O relatório consulta diretamente a API REST do Supabase.
- O helper `validarPermissaoSupabase` existe, mas depende do RPC `fast_has_permission` e ainda não está integrado às páginas.
- A autorização atual é de usuário FAST interno; ainda não existe contexto de empresa/tenant ativo.
- A aplicação ainda não tem cadastro comercial, criação de empresa, convite de equipe, catálogo de planos ou cobrança.
- A base Next.js ainda não implementa os cinco módulos operacionais completos.

Consequência: não liberar cadastro público nem permitir que uma conta externa use as consultas atuais até existir uma autorização tenant-aware no servidor e no banco.

## 2. Arquitetura de identidade proposta

Separar três conceitos que hoje estão misturados:

1. **Identidade:** usuário autenticado pelo Supabase Auth.
2. **Membership:** vínculo ativo entre usuário e empresa, com papel e permissões.
3. **Tenant ativo:** empresa escolhida para a requisição atual, validada no servidor.

O tenant ativo nunca será aceito como autoridade apenas porque veio de query string, formulário, cookie editável ou estado do navegador. O servidor deve validar que o usuário autenticado possui membership ativo naquele tenant. O banco deve repetir essa verificação por RLS.

### Modelo conceitual inicial

| Entidade | Campos conceituais | Regras |
|---|---|---|
| `saas_tenants` | id, nome, slug, status, created_at | Slug único; estado controlado pelo servidor |
| `saas_memberships` | tenant_id, user_id, role, status | Unicidade por tenant/usuário; membership revogável |
| `saas_roles` | tenant_id ou catálogo global, chave, nome | Papéis com escopo definido |
| `saas_permissions` | role, módulo, ação | Negação por padrão |
| `saas_user_tenant_preferences` | user_id, tenant_id ativo | Preferência, nunca concessão de acesso |
| `saas_audit_logs` | tenant_id, actor, ação, recurso, data | Append-only e sem segredos |

Os nomes e tipos definitivos serão fechados após comparar o inventário completo de tabelas, funções e convenções já existentes no projeto. Não criar uma segunda tabela que duplique uma entidade legada sem necessidade.

## 3. Tenant interno e preservação do legado

A empresa FAST existente será o primeiro tenant, mas sua criação será uma migração controlada e separada.

Tabelas operacionais já identificadas no inventário incluem `rotas`, `despesas`, `clientes`, `lugares`, `sequencias_itens`, `motoristas`, `rastreamento`, `pagamentos_clientes`, `fast_eventos`, `funcionarios`, `usuarios_permissoes` e `rh`. A lista não deve ser considerada exaustiva até concluir a reconciliação do schema e dos consumidores no código.

Regras de migração:

- Preservar IDs, chaves, relacionamentos, timestamps, histórico e tombstones.
- Identificar tabelas globais, tabelas pertencentes a tenant e tabelas de relação antes de adicionar colunas.
- Fazer backup restaurável e registrar contagens/IDs de referência antes de qualquer backfill.
- Adicionar tenant_id de forma aditiva; não renumerar nem apagar registros.
- Preencher os registros existentes com o tenant FAST somente após validação de mapeamento e relatório de exceções.
- Verificar FKs, índices, unicidade e funções RPC que leem ou escrevem essas tabelas.
- Testar leitura e escrita em staging; só então planejar a ativação progressiva de RLS.
- Manter compatibilidade temporária dos clientes legados até provar equivalência funcional.

## 4. Contrato obrigatório de autorização

Toda operação protegida deverá seguir esta sequência:

1. Validar a sessão Auth no servidor.
2. Resolver o tenant solicitado.
3. Confirmar membership ativo do usuário nesse tenant.
4. Confirmar papel e permissão para módulo/ação.
5. Aplicar escopo de registro no tenant.
6. Executar a operação com RLS como segunda barreira.
7. Registrar ações sensíveis na auditoria.

Não usar `user_metadata` editável pelo usuário para decidir tenant, papel ou permissões. Não confiar em filtros de tenant enviados pelo navegador. Não expor service-role/secret ao cliente.

### Matriz mínima de testes de isolamento

- Usuário A, tenant A: acesso permitido aos próprios registros.
- Usuário A, tenant B sem membership: acesso negado.
- Usuário B, tenant B: acesso permitido aos próprios registros.
- Usuário removido/desativado: acesso negado imediatamente.
- Membership suspenso: acesso negado.
- Troca de tenant ativo: revalidação no servidor.
- ID de registro de outro tenant: leitura, atualização e exclusão negadas.
- RPC, Storage, Realtime, exportação, relatórios e jobs: mesmas regras.
- Cache e filas: chave sempre inclui tenant.
- Falha de autorização ou banco: negar por padrão, sem fallback para dados globais.

## 5. Storage e integrações

O inventário anterior encontrou buckets públicos e políticas permissivas em fotos e suporte, além da ausência do bucket de documentos de motorista no projeto consultado.

Antes de ativar multiempresa:

- Mapear cada consumidor de URL pública e cada fluxo offline/Drive.
- Definir caminho de objeto com tenant e entidade, sem mover os arquivos atuais em massa.
- Tornar novos documentos privados por padrão; usar URLs assinadas curtas.
- Não quebrar URLs legadas antes de migrar todos os consumidores.
- Separar credenciais, pastas do Drive, remetentes e configurações por empresa.
- Criar testes de leitura e escrita cruzadas entre tenants.
- Fazer a correção das policies apenas em staging, com plano de rollback.

## 6. Sequência de implementação

### Fase 1 — Contratos e inventário
Fechar schema, relações, funções RPC, autenticação, Storage, tabelas globais e fluxos públicos. Entrega: mapa de dados por tenant e matriz de autorização.

### Fase 2 — Núcleo SaaS isolado
Criar tipos, serviços server-side e testes de tenant/membership em ambiente isolado. Entrega: contexto tenant fail-closed, sem alterar as consultas legadas em produção.

### Fase 3 — Banco de homologação
Preparar migrations aditivas, RLS e fixtures sintéticas de duas empresas. Entrega: testes A/B aprovados em tabelas, RPCs e Storage.

### Fase 4 — Tenant FAST interno
Backfill controlado em homologação, mantendo IDs; reconciliar contagens, relacionamentos, arquivos e resultados operacionais. Entrega: operação FAST equivalente no ambiente de teste.

### Fase 5 — Primeiro módulo
Migrar um módulo de leitura e escrita de ponta a ponta, com autorização server-side e RLS. Escolher o módulo após confirmar dependências e risco; não migrar os cinco simultaneamente.

### Fase 6 — Cadastro e onboarding
Só depois do núcleo de isolamento: cadastro de empresa, verificação de e-mail, proprietário, convites, configuração inicial e importação validada.

### Fase 7 — Comercialização
Planos, entitlements, gateway, webhooks idempotentes, painel SaaS, suporte, termos, privacidade, monitoramento e piloto externo.

## 7. Critérios para avançar de fase

Nenhuma fase será considerada concluída por apenas compilar. Exigir:

- testes automatizados e revisão do diff;
- evidência de isolamento A/B;
- reconciliação de dados quando houver migração;
- testes de fluxos reais, inclusive offline e falhas de rede;
- backup restaurável e rollback documentado;
- confirmação de que a alteração não afeta a operação FAST existente.

## 8. Limites desta entrega documental

Este documento não cria tabelas, não executa SQL, não altera RLS, Auth, Storage, dados, usuários, billing ou produção. É o plano de implementação para orientar as próximas alterações pequenas, testáveis e reversíveis.
