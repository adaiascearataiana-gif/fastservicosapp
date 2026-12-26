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
