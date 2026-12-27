# FAST Log 4.0 — adaptador Supabase para tenant/membership

**Status:** implementação de adaptador e testes sintéticos na branch de migração. Não aplicado em produção.  
**Data:** 27/12/2026.

## O que foi implementado

- Adaptador PostgREST server-side que consulta `tenants` por ID e `tenant_memberships` pelo par exato `user_id + tenant_id`.
- O adaptador usa a chave publicável e o access token do usuário, portanto a RLS do banco continua sendo a autoridade; não utiliza `service_role`.
- Respostas HTTP não-2xx, JSON inválido, resultado ambíguo, status desconhecido e papel desconhecido causam erro, que o serviço de tenant converte em negação fechada.
- Um wrapper `server-only` obtém URL/chave apenas de variáveis de ambiente e recebe o access token como argumento. O token deve vir de cookie HttpOnly e de sessão Auth validada no servidor.
- Testes usam fetch simulado; não fazem chamadas de rede nem acessam Supabase.

## Contrato de banco esperado — ainda não existente/confirmado

O adaptador pressupõe estas tabelas e colunas:

- `public.tenants(id uuid, status text)`
- `public.tenant_memberships(tenant_id uuid, user_id uuid, status text, role text)`

O inventário anterior não encontrou essas tabelas canônicas no schema atual. Logo, o adaptador ainda não deve ser ligado às páginas nem considerado operacional até que o schema seja fechado, criado em projeto isolado e validado com RLS.

## Limites de segurança

- Não aceita `user_id` de body, query string ou localStorage como identidade.
- Filtra membership por ambos os identificadores, sem confiar no papel para conceder permissões.
- Não inclui chave `service_role`, escrita, RPC administrativa ou fallback público.
- Não executa SQL, migration, backfill, alteração de policy ou chamada ao Supabase real.
- O filtro de tenant nas tabelas de negócio permanece pendente; este adaptador sozinho não isola rotas, despesas, clientes, arquivos ou demais módulos.

## Próxima validação necessária

1. Fechar o schema canônico de tenant e membership e a semântica de estados.
2. Criar as tabelas somente em projeto de homologação isolado.
3. Escrever policies RLS que permitam ao usuário ler apenas tenants e memberships próprios.
4. Testar usuários sintéticos em duas empresas, incluindo adulteração de tenant_id e falhas HTTP.
5. Só então integrar o serviço a uma rota piloto sem alterar o fluxo legado de produção.


## Atualização — schema draft (27/12/2026)

Foi adicionado `nextapp/sql/fastlog4-tenant-schema.draft.sql`, com tabelas `tenants` e `tenant_memberships`, constraints de estados/papéis, índices e políticas SELECT limitadas por `auth.uid()`. Escrita direta pelo navegador é revogada; criação de tenant, membership e convites ficam para backend confiável.

O contrato detalhado está em `docs/FAST-LOG-4-CONTRATO-MULTIEMPRESA.md`. O draft não foi aplicado. A validação de RLS requer um projeto isolado e usuários sintéticos em duas empresas. A integração do adaptador com páginas e qualquer backfill continuam bloqueados até essa homologação.
