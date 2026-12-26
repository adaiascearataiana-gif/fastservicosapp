# FAST Log 4.0 — auditoria das políticas RLS operacionais

**Projeto:** `fastservicos`  
**Método:** consulta somente leitura a `pg_policies`; nenhuma policy foi criada, alterada ou removida.

## Resultado principal

O RLS estava habilitado nas tabelas consultadas, mas várias políticas concedem acesso amplo com predicados `true` a `public` ou `anon`. RLS habilitado, por si só, não significa que os registros estejam isolados por usuário.

## Políticas públicas identificadas

| Tabela | Política | Operação | Papel | Predicado |
|---|---|---|---|---|
| `rotas` | `anon_write_rotas` | ALL | public | `USING true / WITH CHECK true` |
| `rotas` | `rotas_anon_read` | SELECT | anon | `true` |
| `rotas` | `rotas_public_read` | SELECT | public | `true` |
| `despesas` | `anon_write_despesas` | ALL | public | `USING true / WITH CHECK true` |
| `despesas` | `despesas_anon_read` | SELECT | anon | `true` |
| `despesas` | `despesas_public_read` | SELECT | public | `true` |
| `clientes` | `anon_write_clientes` | ALL | public | `USING true / WITH CHECK true` |
| `clientes` | `clientes_anon_read` | SELECT | anon | `true` |
| `clientes` | `clientes_public_read` | SELECT | public | `true` |
| `motoristas` | `anon_write_motoristas` | ALL | public | `USING true / WITH CHECK true` |
| `motoristas` | `motoristas_anon_read` | SELECT | anon | `true` |
| `motoristas` | `motoristas_read` | SELECT | public | `true` |
| `motoristas` | `motoristas_upd` | UPDATE | public | `USING true / WITH CHECK true` |
| `motoristas` | `motoristas_write` | INSERT | public | `WITH CHECK true` |
| `sequencias_itens` | `seq_read` | SELECT | public | `true` |
| `sequencias_itens` | `seq_upd` | UPDATE | public | `USING true / WITH CHECK true` |
| `rastreamento` | `rast_ler` | SELECT | anon, authenticated | `true` |
| `rastreamento` | `rast_enviar` | INSERT | anon, authenticated | `WITH CHECK true` |
| `rastreamento` | `rast_atualizar` | UPDATE | anon, authenticated | `USING true / WITH CHECK true` |

`public` abrange todos os papéis, incluindo chamadas não autenticadas. As políticas adicionais `fast_so_autorizado` em tabelas operacionais não anulam as políticas permissivas: políticas RLS permissivas são combinadas com OR dentro do mesmo comando.

## Políticas com autorização explícita observadas

- `cadastros_clientes`: cliente restrito por `user_id = auth.uid()`; atualização verifica status; administração usa `fast_eh_admin()`.
- `clientes`: existe também leitura do próprio cadastro por e-mail JWT e política `fast_autorizado()`.
- `rotas`: cliente autenticado pode ler rotas cujo nome normalizado corresponde ao próprio cadastro; painel usa `fast_autorizado()`.
- `destinos`, `rh`, `despesas_empresa`: política `fast_so_autorizado` para authenticated.
- `fast_apagados`: leitura somente com `fast_autorizado()`.
- `suporte_chamados` e `suporte_mensagens`: administração usa `fast_eh_admin()`.

## Por que não revogar imediatamente

O legado ainda usa a chave pública e pode ter fluxos de cadastro de cliente, pedido de entrega, motorista, rastreamento e sincronização que dependem de algumas operações anon. Remover policies sem mapear esses fluxos pode parar gravações legítimas ou deixar o app com erros silenciosos.

A presença de políticas abertas é um risco de exposição e alteração indevida, não uma evidência de que houve abuso.

## Plano de correção

1. Inventariar cada chamada REST/RPC do FAST, Cliente, Motorista, site de rastreio e suporte, anotando tabela, verbo HTTP, JWT e campos.
2. Separar escrita pública legítima em RPCs estreitas e validadas; não permitir CRUD genérico público sobre tabelas internas.
3. Criar policies por escopo: identidade do cliente, vínculo do motorista, papel e permissões do funcionário.
4. Testar com sessões anon, cliente, motorista, atendimento, financeiro e administrador, incluindo tentativas de acessar IDs de terceiros.
5. Comparar contagens, rotas, sequências, fotos, exclusões e fluxo de sincronização antes/depois.
6. Só então remover policies permissivas, em migração reversível e com plano de rollback.

## Estado

Nenhuma policy foi alterada. Este documento é uma fotografia das políticas consultadas e deve ser atualizado após cada rodada de homologação.


## Buckets e políticas do Supabase Storage

Consulta somente leitura confirmou dois buckets públicos, sem limite de tamanho nem lista de MIME types configurada:

| Bucket | Público | Observação |
|---|---:|---|
| `rotas-fotos` | Sim | Fotos operacionais de rotas |
| `suporte` | Sim | Anexos do suporte |

Políticas observadas em `storage.objects`:

| Política | Bucket | Operação | Papel | Restrição |
|---|---|---|---|---|
| `rotas_fotos_leitura_publica` | rotas-fotos | SELECT | public | apenas bucket_id |
| `rotas_fotos_upload_anon` | rotas-fotos | INSERT | anon, authenticated | apenas bucket_id |
| `rotas_fotos_update_anon` | rotas-fotos | UPDATE | anon, authenticated | apenas bucket_id |
| `rotas_fotos_delete_anon` | rotas-fotos | DELETE | anon, authenticated | apenas bucket_id |
| `suporte_envia` | suporte | INSERT | anon, authenticated | apenas bucket_id |
| `suporte_le` | suporte | SELECT | anon, authenticated | apenas bucket_id |

Isso permite operações sem escopo por usuário/pasta dentro do bucket; em `rotas-fotos`, leitura também é pública. A política de suporte autoriza leitura e envio para qualquer objeto no bucket conforme o predicado atual. Isso não prova abuso, mas exige revisar confidencialidade de anexos e integridade das fotos.

**Não alterado:** buckets continuam públicos e policies permanecem como estavam. Antes de restringir, mapear os caminhos atuais de upload/download, referências em `fotos_refs`, Google Drive, tombstones, app Cliente/Motorista e suporte; depois testar URL pública, signed URL, upsert, exclusão e recuperação. Para `rotas-fotos`, considerar separar leitura por assinatura/escopo e upload/delete autenticados com caminho associado à rota. Para `suporte`, usar chave de chamado/autorizações do ticket e não conceder listagem genérica.


## GRANTs efetivos para anon/authenticated

Consulta somente leitura a `has_table_privilege` confirmou que `anon` e `authenticated` possuem privilégios de tabela SELECT/INSERT/UPDATE/DELETE nas 11 tabelas verificadas (`rotas`, `despesas`, `clientes`, `motoristas`, `sequencias_itens`, `destinos`, `rh`, `despesas_empresa`, `funcionarios`, `usuarios_permissoes`, `rastreamento`). O efeito real ainda depende de RLS: privilégio SQL não ignora policies.

Combinando grants e policies observadas:
- `anon` pode fazer CRUD amplo em `rotas`, `despesas`, `clientes` e `motoristas`, pelas policies `*_write_*` com predicado `true`.
- `anon` pode SELECT/UPDATE em `sequencias_itens`; as policies anon não autorizam INSERT/DELETE nessa tabela.
- `anon` pode SELECT/INSERT/UPDATE em `rastreamento`; não foi encontrada policy anon de DELETE.
- `destinos`, `rh`, `despesas_empresa`, `funcionarios` e `usuarios_permissoes` têm grants de tabela para anon, mas as policies consultadas não concedem acesso anon; o RLS continua bloqueando as linhas.

A correção futura deve revisar tanto policies quanto GRANTs. Remover apenas uma policy pode não ser suficiente se houver outras permissivas; remover grants indiscriminadamente pode quebrar RPCs/integrações. O plano é reduzir o Data API a grants mínimos por tabela e depois criar policies específicas por identidade/fluxo, testando cada operação em homologação.


## Complemento read-only — tabelas do Cliente e Motorista (25/12/2026)

Consulta adicional de `pg_policies`, `information_schema.columns`, contagens e buckets. Nenhuma alteração foi executada.

### Novas policies abertas confirmadas

| Tabela | Policy | Comando | Papel | Predicado |
|---|---|---|---|---|
| `motorista_acessos` | `macc_ler` | SELECT | anon, authenticated | `true` |
| `motoristas` | `anon_write_motoristas` | ALL | public | `USING true / WITH CHECK true` |
| `motoristas` | `motoristas_read` | SELECT | public | `true` |
| `motoristas` | `motoristas_upd` | UPDATE | public | `USING true / WITH CHECK true` |
| `motoristas` | `motoristas_write` | INSERT | public | `WITH CHECK true` |
| `motorista_fotos` | `mfot_enviar` | INSERT | anon, authenticated | `WITH CHECK true` |
| `rastreamento` | `rast_ler` | SELECT | anon, authenticated | `true` |
| `rastreamento` | `rast_enviar` | INSERT | anon, authenticated | `WITH CHECK true` |
| `rastreamento` | `rast_atualizar` | UPDATE | anon, authenticated | `USING true / WITH CHECK true` |
| `sequencias_itens` | `seq_read` | SELECT | public | `true` |
| `sequencias_itens` | `seq_upd` | UPDATE | public | `USING true / WITH CHECK true` |
| `pagamentos_clientes` | `anon_write_pagamentos_clientes` | ALL | public | `USING true / WITH CHECK true` |
| `fast_eventos` | `fast_eventos_inserir` | INSERT | public | `WITH CHECK true` |

**Prioridade alta:** `motorista_acessos` contém as colunas `salt` e `hash` e a policy `macc_ler` permite SELECT anon com predicado verdadeiro. A contagem atual da tabela era zero, mas a policy exporia credenciais derivadas assim que um acesso fosse cadastrado. A tabela `motoristas` também tem CRUD público genérico. Não popular essas tabelas com credenciais/dados reais antes de corrigir o modelo de acesso em homologação.

### Escopo de Cliente

- `cadastros_clientes` possui policies autenticadas que vinculam o cadastro a `auth.uid()`; a leitura também aceita `fast_eh_admin()`.
- `solicitacoes` tem INSERT condicionado a `user_id = auth.uid()` e existência de cadastro aprovado/alteração ou cliente legado com e-mail JWT; SELECT é por proprietário ou administrador; UPDATE é administrativo.
- `pagamentos_clientes` tem policies específicas por `user_id`/e-mail e administração, mas a policy adicional `anon_write_pagamentos_clientes` aberta anula o isolamento pretendido para operações permissivas equivalentes.
- `fast_eventos` tem SELECT autenticado via `fast_autorizado()`, mas INSERT público aberto; evento recebido não deve ser considerado confiável sem validação server-side.

### Buckets

Consulta atual encontrou somente `rotas-fotos` e `suporte`; ambos públicos, sem limite de tamanho nem allowlist MIME. O bucket `motorista-documentos` referenciado pelo código legado não foi encontrado.

### Contagens observadas no snapshot

`motoristas=0`, `motorista_acessos=0`, `motorista_fotos=0`, `cadastros_clientes=1`, `solicitacoes=8`, `pagamentos_clientes=0`. São contagens pontuais, não autorização para remover tabelas nem garantia de que o fluxo esteja inativo.

### Ação de contenção proposta — ainda não aplicada

1. Em homologação, criar um fluxo server-side de autenticação/vínculo para Motorista; não retornar `salt/hash` ao navegador.
2. Remover acesso anon direto de `motorista_acessos` e substituir por endpoint/RPC estreito com verificação de identidade.
3. Migrar `motoristas` para leitura/escrita server-side e políticas por perfil, mantendo compatibilidade do cadastro e aprovação.
4. Isolar `rastreamento` por motorista e controlar escrita de localização autenticada.
5. Restringir `sequencias_itens` por vínculo motorista/funcionário e operação.
6. Restringir `pagamentos_clientes` por usuário proprietário e painel administrativo.
7. Validar origem, identidade e esquema de eventos antes de permitir INSERT em `fast_eventos`.
8. Provisionar bucket privado para documentos somente após revisar retenção, MIME, tamanho, caminhos e acesso assinado.

Não executar essas alterações em produção até que o app legado e todos os clientes ativos tenham sido migrados ou cobertos por compatibilidade testada.

## Complemento de policies e triggers — 25/12/2026 (somente leitura)

A consulta ampliada incluiu storage.objects, políticas de Cliente e gatilhos de tabelas operacionais. Nenhuma alteração foi feita.

### Policies adicionais relevantes

- clientes: anon_write_clientes concede ALL a public com USING/WITH CHECK true; também existem SELECT público e SELECT anon. A policy de leitura própria por e-mail JWT não restringe o acesso porque as policies permissivas se combinam por OR.
- rotas: anon_write_rotas concede ALL a public com condição verdadeira; há SELECT público e anon além da leitura de rotas próprias do cliente.
- pagamentos_clientes: anon_write_pagamentos_clientes concede ALL a public com condição verdadeira; as policies pgcli_* não isolam os dados enquanto a policy aberta existir.
- fast_eventos: INSERT por public com WITH CHECK true; SELECT autenticado usa fast_autorizado().
- motorista_fotos: INSERT anon/authenticated aberto; SELECT/UPDATE/DELETE autenticados usam fast_autorizado().
- motorista_acessos: SELECT anon/authenticated aberto (macc_ler); não armazenar credenciais nessa tabela antes de corrigir o acesso.
- motoristas: CRUD público amplo, incluindo leitura e atualização com condição verdadeira.
- rastreamento: SELECT anon/authenticated e INSERT/UPDATE anon/authenticated abertos.
- sequencias_itens: SELECT e UPDATE públicos abertos; INSERT autenticado usa fast_autorizado() e DELETE autenticado usa a mesma função.
- cadastros_clientes e solicitacoes: políticas de propriedade por auth.uid() e administração foram confirmadas; preservar esses fluxos no desenho de substituição.

### Triggers observados

| Tabela | Trigger | Evento | Efeito |
|---|---|---|---|
| clientes | trg_clientes_apagado | AFTER DELETE | fast_registrar_apagado() |
| clientes | trg_clientes_carimbo | BEFORE UPDATE | fast_carimbo_manual() |
| clientes | trg_fast_bloqueia_massa_clientes | AFTER DELETE | fast_bloqueia_apagada_em_massa() |
| destinos | trg_destinos_apagado | AFTER DELETE | fast_registrar_apagado() |
| destinos | trg_destinos_carimbo | BEFORE UPDATE | fast_carimbo_manual() |
| destinos | trg_destinos_mais_novo_vence | BEFORE UPDATE | fast_destinos_mais_novo_vence() |
| destinos | trg_destinos_nome_compat | BEFORE INSERT/UPDATE | fast_destinos_nome_compat() |
| destinos | trg_fast_bloqueia_massa_destinos | AFTER DELETE | fast_bloqueia_apagada_em_massa() |
| rotas | fast_trava_apagar_massa | AFTER DELETE | fast_trava_apagar_massa() |
| rotas | fast_updated_at | BEFORE INSERT/UPDATE | fast_set_updated_at('ts') |
| rotas | trg_rotas_pagamento_protegido | BEFORE UPDATE | fast_rotas_pagamento_protegido() |
| sequencias_itens | fast_trava_apagar_massa | AFTER DELETE | fast_trava_apagar_massa() |
| sequencias_itens | fast_updated_at | BEFORE INSERT/UPDATE | fast_set_updated_at('ts') |

**Implicação:** os triggers fazem parte do contrato de dados. Migração de CRUD, exclusão ou edição de destinos/clientes/rotas deve preservar tombstones, proteção contra exclusão em massa, carimbos de atualização, compatibilidade de nome e proteção de campos de pagamento. Antes de alterar qualquer trigger, ler sua definição e criar testes de regressão em ambiente isolado.

### Conclusão atualizada

O maior risco não é apenas a falta de policies por perfil: há políticas abertas em dados de cliente, rota, pagamento, motorista, sequência, localização e evento. A migração deve evitar acesso direto do navegador a essas tabelas até que a autorização server-side esteja pronta. Policies e triggers permanecem intactos em produção.
## Leitura dos corpos dos triggers — 25/12/2026 (somente leitura)

Os corpos das funções acionadas pelos triggers também foram consultados via pg_get_functiondef:

- fast_registrar_apagado(): SECURITY DEFINER com search_path=public; grava tabela, ID e nome em fast_apagados e elimina tombstones com mais de 45 dias. Requer hardening de search_path e revisão de privilégio de execução, preservando execução por trigger.
- fast_bloqueia_apagada_em_massa(): conta tombstones recentes da tabela atual em fast_apagados e bloqueia quando ultrapassa 60 nos últimos 10 minutos.
- fast_trava_apagar_massa(): é acionada por triggers AFTER DELETE FOR EACH STATEMENT que declaram `REFERENCING OLD TABLE AS apagadas` em `rotas` e `sequencias_itens`. Portanto `apagadas` é uma transition table válida apenas durante a execução do trigger, não uma tabela persistente. A função permite bypass quando `current_setting('fast.liberar_apagar', true) = '1'`; sem bypass, conta as linhas excluídas naquela instrução e bloqueia acima de 20. Não foi encontrado uso de `fast.liberar_apagar` no `index.html` atual da branch nem nas buscas de código do repositório; confirmar outros clientes/scripts e chamadas SQL antes de manter ou remover o bypass.
- fast_carimbo_manual(): atualiza updated_at no servidor quando o cliente não alterou esse campo.
- fast_destinos_mais_novo_vence(): ignora atualização antiga quando updated_at recebido é anterior ao registro atual.
- fast_destinos_nome_compat(): mantém nome e destino sincronizados e aceita renomeação pelo campo legado nome.
- fast_rotas_pagamento_protegido(): carimba pagamento_em com horário do servidor e impede que uma atualização sem novo carimbo reverta status de rota já paga.
- fast_set_updated_at(): define updated_at no servidor; o comportamento depende do argumento de trigger. Os triggers encontrados passam 'ts', portanto a função usa now() no tipo esperado pelo campo.

### Pendências antes de criar CRUD novo

1. Localizar no código legado a criação/uso da relação apagadas e a configuração fast.liberar_apagar; não presumir que sejam tabelas permanentes.
2. Testar exclusão individual, exclusão em lote, sincronização offline, conflito de edição de destino e reversão de pagamento em fixtures isoladas.
3. Revisar fast_registrar_apagado() como SECURITY DEFINER: qualificar objetos, fixar search_path seguro e restringir EXECUTE direto somente depois de validar que o trigger continua executando.
4. Manter a regra de proteção do pagamento como invariável do domínio, não apenas como comportamento visual do formulário.

Os corpos foram apenas lidos. Nenhuma função ou trigger foi alterado.
## Fluxo de tombstones e sincronização de exclusões — 25/12/2026

A relação `apagadas` usada pela trava de exclusão foi confirmada como transition table dos triggers de `rotas` e `sequencias_itens` (`REFERENCING OLD TABLE AS apagadas`), não como tabela persistente.

A tabela persistente `fast_apagados` foi verificada separadamente:

- RLS está habilitado; `FORCE ROW LEVEL SECURITY` está desabilitado.
- A única policy encontrada é SELECT para `authenticated`, condicionada a `fast_autorizado()`.
- O app legado consulta `fast_apagados` com token Supabase e usa cursor local `f538_apag_cursor` para buscar exclusões recentes (até 500 por consulta).
- O fluxo aplica lápides localmente em `clientes` e `destinos`, atualiza snapshots e salva o banco local; há também conferência completa inicial.
- `fast_registrar_apagado()` é SECURITY DEFINER e grava os tombstones após exclusões, o que explica a escrita via trigger mesmo sem policy de INSERT para clientes públicos.

**Contrato a preservar:** não expor `fast_apagados` a `anon`, manter o filtro de autorização FAST para leitura do painel e preservar o cursor incremental + reconciliação inicial até que todos os dispositivos tenham migrado para o novo mecanismo. A migração deve testar exclusão remota, reconexão, paginação acima de 500 eventos e tombstones duplicados/fora de ordem.