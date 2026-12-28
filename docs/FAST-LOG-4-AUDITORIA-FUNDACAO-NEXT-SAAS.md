# FAST Log 4.0 — auditoria da fundação Next.js para multiempresa

**Branch auditada:** fast-log-4/migration-foundation  
**Escopo:** leitura do código Next.js, sem alterações em runtime, Auth, banco ou produção.

## 1. Fluxo de autenticação atual

O login em nextapp/src/app/login/page.tsx:

1. Envia e-mail e senha ao Supabase Auth por entrarSupabase.
2. Confere o RPC fast_autorizado.
3. Grava access token e refresh token em cookies HttpOnly.
4. Redireciona para /relatorio.

As páginas protegidas leem fast_token e chamam validarAcessoSupabase, que valida o usuário Auth e chama novamente fast_autorizado. O proxy renova refresh token e aplica cookies, mas não é a barreira de autorização de dados.

## 2. Achados importantes

### A. Autorização é global FAST, não por empresa

fast_autorizado retorna um booleano de autorização interna. Não existe resolução de tenant, membership, papel empresarial ou empresa ativa nesse fluxo. Portanto, não serve para liberar clientes SaaS de empresas distintas.

### B. Helper de permissão existe, mas não está integrado às páginas

validarPermissaoSupabase(token, modulo, acao) chama fast_has_permission, mas as páginas de Clientes, Despesas e Relatório importam e usam validarAcessoSupabase, não o helper de permissão. O helper ainda é preparação, não uma barreira efetiva.

### C. Páginas acessam tabelas diretamente

As páginas atuais chamam listarClientes, listarDespesas, listarRotas e totais. Essas funções consultam REST do Supabase diretamente do servidor Next.js usando token de usuário e chave publishable. Isso é adequado apenas se as políticas do banco fizerem a autorização real. No estado auditado, policies públicas permissivas identificadas no inventário tornam esse modelo inadequado para SaaS.

### D. Proxy não substitui autorização

O proxy renova sessão e protege a experiência de navegação, mas o código das páginas também precisa validar usuário, tenant e permissão. APIs, Server Actions, RPCs, Storage e jobs precisam da mesma regra.

### E. Escopo atual da interface

As páginas Clientes, Despesas e Relatório são explicitamente somente leitura. O menu contém Visão geral, Pendentes, Despesas e Clientes. Não existe ainda o fluxo completo dos cinco módulos operacionais, nem cadastro de empresas, convites, onboarding ou cobrança.

## 3. Arquitetura de transição recomendada

Não alterar a validação FAST existente para aceitar qualquer usuário Auth. Criar um caminho SaaS separado, com contratos explícitos:

- resolveUsuarioAutenticado(): valida Auth no servidor.
- resolveTenantAutorizado(tenantId): confirma membership ativo no tenant.
- exigePermissao(tenantId, modulo, acao): verifica entitlement do plano e permissão individual.
- criaContextoTenant(): entrega um contexto validado aos serviços de dados.
- serviços de domínio recebem contexto validado, nunca tenant_id arbitrário do cliente.
- RLS no banco repete o isolamento como segunda barreira.

A sessão FAST interna deve continuar funcionando durante a transição. O modo interno e o modo SaaS precisam ser distinguidos sem fallback permissivo.

## 4. Ordem de implementação em código

1. Criar tipos de domínio para Tenant, Membership, Role, Permission e TenantContext, sem consultas ou alterações de banco.
2. Implementar funções puras de validação e testes unitários para estados ativos/inativos, usuário sem vínculo, múltiplos tenants e tenant solicitado não permitido.
3. Criar serviço server-only para obter Auth e membership com uma interface de repositório testável.
4. Não ligar esse serviço ao banco real até existir schema e ambiente de homologação.
5. Integrar uma rota experimental isolada com fixtures sintéticas; nunca adicionar fallback ao FAST global.
6. Só então preparar migrations/RLS e executar testes de isolamento A/B em staging.
7. Migrar módulos gradualmente, um de cada vez, com comparação de resultados e rollback.

## 5. Testes mínimos antes de qualquer lançamento SaaS

- Usuário autenticado sem membership não vê dados.
- Membership suspenso/removido perde acesso.
- Tenant adulterado na URL/cookie/body não concede acesso.
- Usuário de tenant A não lê, altera ou exclui registros do tenant B.
- Permissão de módulo/ação é aplicada em página, API, Server Action e RPC.
- Falha de Auth, membership ou serviço resulta em negação segura.
- Sessões legadas FAST continuam a acessar apenas a experiência interna autorizada.
- Nenhuma chave service-role aparece no bundle do navegador.
- Testes de integração cobrem RLS, Storage, Realtime, exportação e sincronização offline.

## 6. Limites desta auditoria

Nenhum arquivo de aplicação foi alterado. Nenhum SQL foi executado para modificar o banco. Nenhuma policy foi modificada. Esta auditoria identifica o que falta e define o contrato de implementação; não certifica a aplicação como SaaS pronta.
