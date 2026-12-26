# FAST Log 4.0 — inventário read-only do banco para SaaS

**Projeto consultado:** Supabase fastservicos (yhxuplhohhetzloxvgku), PostgreSQL 17.6.  
**Consulta:** catálogo de tabelas/colunas/FKs, contagens aproximadas e políticas pg_policies; leitura somente.  
**Não foi executado:** INSERT, UPDATE, DELETE, DDL, alteração de RLS, Storage, Auth ou configuração.

> As contagens são o retrato retornado pelo inventário, não um compromisso de contagem transacional. Devem ser repetidas em backup/homologação antes de qualquer migração.

## 1. Inventário operacional identificado

| Tabela | Linhas indicadas | Observação para tenant |
|---|---:|---|
| rotas | 1.530 | Principal entidade operacional; sem tenant_id; relação lógica em sequencias_itens |
| sequencias_itens | 1.241 | Itens de rota; sem tenant_id; rota_id sem FK declarada |
| despesas | 255 | Financeiro; sem tenant_id |
| clientes | 201 | Dados JSONB + colunas geradas; sem tenant_id |
| destinos | 694 | Cadastro reutilizável; sem tenant_id |
| motoristas | 0 | JSONB; sem tenant_id |
| rh | 0 | JSONB; sem tenant_id |
| despesas_empresa | 0 | JSONB; sem tenant_id |
| funcionarios | 0 | Cadastro de equipe; UUID |
| usuarios_permissoes | 0 | FK para funcionarios |
| biometria | 0 | FK para funcionarios; dados sensíveis |
| motorista_acessos | 0 | Credenciais próprias (salt/hash); SELECT público para anon e authenticated |
| motorista_fotos | 0 | Upload de motorista; exige escopo por empresa e motorista |
| rastreamento | 0 | SELECT/INSERT/UPDATE público nas policies consultadas |
| fast_eventos | 0 | Eventos e trilha operacional |
| fast_apagados | 1.515 | Tombstones; indispensável preservar para sincronização |
| fotos_drive | 2.846 | Referências de arquivos no Drive |
| google_drive_tokens | 1 | Token OAuth por user_id; segredo, não expor a outro tenant |
| dados_empresa | 0 | Perfil/configuração da empresa, candidato a dados por tenant |
| fast_config | 1 | Configuração global/admin atual; classificar chaves antes de separar |
| fast_usuarios_autorizados | 1 | Lista de autorização interna atual |
| suporte_admins | 1 | Administração interna |
| suporte_conteudo | 1 | Conteúdo de suporte, pode ser global |
| suporte_chamados | 1 | Chamados com FK para mensagens |
| suporte_mensagens | 1 | Mensagens dos chamados |
| solicitacoes | 8 | Solicitações públicas/de clientes; user_id e relação lógica com rotas |
| cadastros_clientes | 1 | Cadastro e aprovação de cliente, user_id |
| pagamentos_clientes | 0 | Pagamentos associados a user_id/cliente |
| pagamento_config | 1 | Configuração de recebimento atual; não reutilizar para cobrança SaaS |
| pix_cobrancas | 0 | Cobranças PIX; usuário e rotas |
| precos_publicos | 560 | Tabela de preço; decidir se global ou por empresa |
| dispositivos | 17 | Registro de dispositivo e telemetria; contém campos de localização/IP |

O projeto contém outros objetos fora desta lista de tabelas públicas. O inventário não substitui busca no código por todos os consumidores, RPCs, triggers, buckets e integrações.

## 2. Classificação inicial — precisa de validação funcional

### Prováveis dados de tenant
rotas, sequencias_itens, despesas, clientes, destinos, motoristas, rh, despesas_empresa, funcionarios, usuarios_permissoes, biometria, motorista_acessos, motorista_fotos, rastreamento, fast_eventos, fast_apagados, fotos_drive, dados_empresa, google_drive_tokens, pagamento_config, precos_publicos.

### Prováveis estruturas globais/plataforma ou cliente externo
fast_usuarios_autorizados, suporte_admins, suporte_conteudo, suporte_chamados, suporte_mensagens, solicitacoes, cadastros_clientes, pagamentos_clientes, pix_cobrancas, dispositivos, fast_config.

Essa classificação é hipótese de arquitetura, não instrução para aplicar tenant_id. Chamados podem ser globais da plataforma ou pertencer ao tenant conforme a origem; pagamentos de cliente e cobrança de assinatura SaaS são domínios distintos.

## 3. Relações e dependências observadas

- sequencias_itens.rota_id aponta logicamente para rotas.id, mas não foi listada FK formal.
- funcionarios é referenciada por biometria.funcionario_id e usuarios_permissoes.funcionario_id.
- suporte_mensagens.chamado_id referencia suporte_chamados.id.
- google_drive_tokens.user_id referencia auth.users.id.
- solicitacoes.rota_id, cadastros_clientes.cliente_id, motorista_fotos.motorista_id, rastreamento.motorista_id e fast_eventos.rota_id/item_id precisam de reconciliação adicional.
- fast_apagados guarda tabela e ID como texto; o escopo tenant deve ser recuperável sem perder tombstones antigos.

## 4. Alertas de segurança relevantes para o SaaS

As policies lidas no banco atual incluem permissões amplas que não podem ser copiadas para um SaaS multiempresa:

- clientes: policy anon_write_clientes com ALL e true; policies de leitura pública.
- despesas: policy anon_write_despesas com ALL e true; leitura pública.
- rotas: policy anon_write_rotas com ALL e true; leitura pública.
- motoristas: gravação e leitura pública.
- sequencias_itens: leitura e atualização pública; exclusão via regra autenticada.
- motorista_acessos: leitura para anon e authenticated sobre registros que incluem salt/hash.
- rastreamento: leitura, inserção e atualização liberadas para anon/authenticated nas policies observadas.
- motorista_fotos e fast_eventos: inserção pública.
- dispositivos: policies usam auth.role(), padrão que deve ser revisto; usar target role TO authenticated e predicate explícito de autorização.

RLS habilitado não significa que a tabela esteja isolada: policies permissivas são combinadas por OR. Uma policy ampla com true pode neutralizar o objetivo de outra policy restritiva. Este achado exige correção planejada e testes, mas não foi alterado nesta inspeção.

## 5. Funções privilegiadas que precisam de revisão

Foram identificadas funções SECURITY DEFINER incluindo:

- fast_autorizado(), fast_eh_admin(), fast_cliente_nome()
- cliente_atualizar_dados(...), cliente_lugares()
- fast_registrar_apagado()
- rastrear(...)
- suporte_abrir(...), suporte_enviar(...), suporte_lidas(...), suporte_meus(...)

Cada uma precisa de revisão de search_path, validação de identidade, autorização por tenant, grants de EXECUTE e necessidade real de privilégios elevados. Não alterar funções privilegiadas sem analisar seu corpo e todos os chamadores.

## 6. Próximas tarefas de engenharia

1. Buscar no repositório cada tabela/RPC e classificar consumidores como operação interna, cliente externo, global ou SaaS.
2. Ler definições completas de views, triggers, policies e funções privilegiadas, incluindo grants.
3. Mapear buckets e caminhos de arquivo com suas referências no banco e no Google Drive.
4. Desenhar tenant_id e estratégia de backfill para cada tabela candidata, começando por entidades principais e relações.
5. Preparar projeto/branch de homologação com dados sintéticos de duas empresas.
6. Testar RLS negativa para SELECT/INSERT/UPDATE/DELETE, RPC, Storage, Realtime, relatórios, sincronização offline e tombstones.
7. Somente depois de evidências e backup restaurável, preparar proposta de migração produtiva separada.

## 7. Limites

Este documento registra apenas metadados e políticas consultadas. Não contém dados pessoais de linhas, tokens ou hashes. Nenhuma alteração foi aplicada ao Supabase. Não usar este inventário como autorização para alterar produção.
