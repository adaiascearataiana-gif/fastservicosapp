# FAST Log 4.0 — revisão estática dos rascunhos SQL

**Data:** 30/12/2026  
**Branch revisada:** `fast-log-4/migration-foundation`  
**Escopo:** leitura estática dos rascunhos de identidade/permissões, multiempresa e hardening de RPC.  
**Execução no banco:** nenhuma. Não houve conexão de escrita, aplicação de SQL ou alteração de dados.

## Resultado

Os três arquivos permanecem identificados como rascunhos. A estrutura geral adota negação por padrão para novas tabelas e mantém separadas as RPCs públicas que sustentam rastreamento e suporte. Isso é uma base útil, mas ainda não equivale a isolamento multiempresa completo nem a uma migração pronta.

## Achados que precisam de tratamento

### 1. A matriz de permissões pode sobrescrever customizações ao ser reaplicada

Em `fastlog4-security-foundation.draft.sql`, o seed de `fast_role_permissions` usa:

```sql
on conflict (legacy_role, module, action) do update
set allowed = excluded.allowed;
```

A segunda execução redefine os valores existentes para os valores do seed, inclusive eventuais ajustes administrativos feitos após a primeira instalação. Antes de converter em migration versionada, decidir se o seed deve ser estritamente inicial (`DO NOTHING`), versionado por mudança explícita ou administrado por uma rotina própria. Não usar um seed repetível que silenciosamente reverta customizações.

### 2. A fundação de identidade ainda não tem provisionamento completo

O primeiro `owner` precisa ser provisionado por fluxo confiável, como já indicado nos comentários. Não há ainda procedimento implementado para:
- criar o primeiro tenant e sua membership de owner atomicamente;
- vincular Auth user a funcionário/motorista/cliente sem colisões;
- tratar convites, revogação, transferência de titularidade e recuperação;
- impedir que um cadastro público escolha seu próprio papel.

Não liberar a função de provisionamento até definir e testar essas regras no backend.

### 3. A RLS do tenant cobre somente as tabelas novas

As policies de `tenants`, `tenant_memberships` e `driver_profiles` não adicionam `tenant_id` nem policies às tabelas operacionais legadas. Portanto, ainda não há isolamento comprovado de rotas, despesas, clientes, destinos, fotos, documentos, eventos e sincronização. Não habilitar SaaS multiempresa com base apenas nesses três objetos.

### 4. O rascunho de hardening de RPC requer teste específico de trigger

O script revoga EXECUTE direto de `fast_registrar_apagado()` para `authenticated` e concede a `service_role`. A função é chamada por triggers legados. A execução interna de trigger não deve ser presumida como validada apenas por inspeção estática: testar DELETE permitido e negado, gravação do tombstone, limpeza por retenção e comportamento de replicação em homologação. A função e os triggers não foram alterados.

### 5. Falta validar a instalação SQL em PostgreSQL/Supabase isolado

A revisão foi textual. Não houve parser PostgreSQL, execução de migration, teste de RLS com papéis reais, nem validação de ACLs efetivas. Em particular, verificar:
- existência e permissões de `gen_random_uuid()` no ambiente alvo;
- FKs e tipos de colunas contra o schema real de cada ambiente;
- comportamento de `SECURITY DEFINER`, owner da função, RLS e grants;
- grants padrão e privilégios herdados de `PUBLIC`;
- atomicidade e concorrência do provisionamento de tenant/owner.

## Decisões de segurança preservadas

- Não alterar policies, grants, funções, triggers, buckets ou tabelas em produção.
- Não executar `correcao-rls-supabase.sql` como substituto de isolamento por tenant.
- Não adicionar `tenant_id` a registros legados sem reconciliação de titularidade e órfãos.
- Não habilitar escrita direta pelo navegador nas tabelas de identidade e permissões.
- Preservar as RPCs públicas de rastreamento e suporte até que haja substituição testada.

## Correção aplicada somente ao rascunho

Após a revisão, o seed de `fast_role_permissions` foi alterado para `ON CONFLICT ... DO NOTHING`, evitando que uma reaplicação redefina overrides administrativos existentes. Isso reduz o risco de sobrescrita, mas ainda exige teste de instalação e uma estratégia explícita para futuras mudanças da matriz padrão. A alteração está apenas no arquivo draft, não foi aplicada ao banco.

Commit da correção: `974b3a3dc6054bb2d016ae9dcf62b77bcc541de2`.

## Estado de homologação e PR

A branch Supabase não pôde ser criada porque o plano atual não oferece Branching; nenhum custo de branch foi iniciado. A PR #17 permanece em rascunho e não deve ser mesclada enquanto os conflitos/divergência com `main`, a integração do login QR e os bloqueios de segurança não forem resolvidos.

**Conclusão:** revisão estática concluída; nenhum SQL certificado para execução. Próxima etapa técnica: ambiente isolado PostgreSQL/Supabase, correção do seed de permissões e testes automatizados de instalação, RLS e triggers.
