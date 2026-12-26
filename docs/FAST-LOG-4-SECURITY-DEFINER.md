# FAST Log 4.0 — revisão de funções SECURITY DEFINER

**Projeto consultado:** `fastservicos`  
**Método:** leitura de definições, ACLs e triggers; nenhuma função foi alterada.

## Funções e uso confirmado

| Função | EXECUTE anon | EXECUTE authenticated | Evidência/uso | Decisão de migração |
|---|---:|---:|---|---|
| `cliente_atualizar_dados(...)` | Sim | Sim | App Cliente chama RPC; corpo exige `auth.uid()` e e-mail JWT | Candidata a revogar anon; manter authenticated |
| `fast_eh_admin()` | Sim | Sim | Consulta `suporte_admins` pelo e-mail JWT | Candidata a revogar anon; manter authenticated |
| `fast_registrar_apagado()` | Sim | Sim | Trigger AFTER DELETE em `clientes` e `destinos`; sem chamada direta localizada no app | Candidata a revogar execução direta; validar trigger em homologação |
| `rastrear(p_codigo)` | Sim | Sim | Widget público de rastreamento usa a RPC com chave pública | Manter anon; resposta foi desenhada para expor só dados operacionais mínimos |
| `suporte_abrir(...)` | Sim | Sim | Cria chamado e primeira mensagem; valida chave de pelo menos 16 caracteres | Manter anon enquanto o widget público depender disso; reforçar rate limit e validação |
| `suporte_enviar(...)` | Sim | Sim | Acrescenta mensagem ao chamado identificado por chave | Manter anon enquanto o widget depender disso; validar posse/chave e limitar abuso |
| `suporte_lidas(p_chave)` | Sim | Sim | Marca mensagens do usuário como lidas | Revisar autorização por chave; não revogar sem testar o widget |
| `suporte_meus(p_chaves)` | Sim | Sim | Lista chamados por chaves fornecidas ou e-mail autenticado | Revisar exposição e limites; não revogar sem testar o widget |
| `cliente_lugares()` | Não | Sim | Lista destinos para a área Cliente | Manter authenticated; avaliar escopo/necessidade de dados |
| `fast_autorizado()` | Não | Sim | Gate de acesso ao painel FAST | Manter authenticated |
| `fast_cliente_nome()` | Não | Sim | Obtém nome do cliente autenticado pelo e-mail JWT | Manter authenticated |

## Risco de search_path

As funções listadas como `SECURITY DEFINER` estavam configuradas com `search_path=public`. O Security Advisor apontou nove funções com search_path mutável, incluindo:

- `fast_bloqueia_apagada_em_massa`
- `fast_carimbo_manual`
- `fast_destinos_mais_novo_vence`
- `fast_destinos_nome_compat`
- `fast_norm`
- `fast_rotas_pagamento_protegido`
- `fast_set_updated_at`
- `fast_trava_apagar_massa`
- `fast_trava_data_itens`

A correção deve qualificar explicitamente referências a tabelas/funções e usar um search_path restrito (por exemplo, `pg_catalog`) nas funções SECURITY DEFINER. Não basta trocar a configuração: funções que hoje referenciam tabelas sem schema precisam ter o corpo revisado.

## Plano de correção seguro

1. Preservar as RPCs públicas necessárias ao rastreamento, suporte e portal do cliente.
2. Revogar `anon` somente das funções comprovadamente autenticadas, depois de testar o fluxo.
3. Restringir a execução direta da função de trigger `fast_registrar_apagado` após confirmar o comportamento dos dois triggers em homologação.
4. Reescrever funções SECURITY DEFINER com objetos qualificados e search_path restrito.
5. Rodar advisors, testar com usuário anon, authenticated, cliente, administrador e chamadas de suporte; comparar respostas esperadas.
6. Aplicar em produção somente após homologação, backup e aprovação específica do plano de corte.

## Alertas adicionais

O Security Advisor também apontou proteção contra senhas vazadas desativada. É uma configuração de Auth que deve ser habilitada e testada em ambiente controlado, considerando o fluxo atual de redefinição de senha.

**Nenhuma ACL, função, trigger, política ou configuração Auth foi modificada durante esta revisão.**


## Revisão adicional dos corpos das funções (read-only, 25/12/2026)

Foram consultadas as definições com `pg_get_functiondef`; nenhuma função foi substituída.

| Função | Security definer | search_path | Comportamento confirmado |
|---|---:|---|---|
| `cliente_lugares()` | Sim | public | Retorna todos os destinos não vazios com endereço/bairro, ordenados; chamada pelo Portal Cliente. |
| `cliente_atualizar_dados(...)` | Sim | public | Exige `auth.uid()` e e-mail JWT; atualiza cadastro do usuário e mescla dados em `clientes` pelo e-mail. |
| `fast_autorizado()` | Sim | public | Verifica sessão autenticada e e-mail presente em `fast_usuarios_autorizados`. |
| `fast_eh_admin()` | Sim | public | Verifica e-mail JWT em `suporte_admins`. |
| `fast_registrar_apagado()` | Sim | public | Trigger que registra tombstone em `fast_apagados` e remove tombstones com mais de 45 dias. |
| `rastrear(text)` | Sim | public | Procura código em `rotas`/ `sequencias_itens` e devolve status, origem/destino, datas e primeiro nome do motorista. |

### Pontos para hardening sem quebrar compatibilidade

- Todas as funções listadas são SECURITY DEFINER com `search_path=public`. A revisão de segurança deve qualificar objetos e usar caminho seguro (preferencialmente vazio com referências totalmente qualificadas) antes de alterar configuração.
- `cliente_lugares()` tem uma finalidade pública de catálogo, mas precisa retornar apenas os campos necessários; manter a consulta explícita a `public.destinos`.
- `cliente_atualizar_dados` tem verificação de identidade no corpo e atualiza duas fontes (cadastro e registro legado). O corte de EXECUTE para anon é coerente com o fluxo observado, mas deve ser testado com cliente autenticado.
- `fast_autorizado()` e `fast_eh_admin()` são funções de decisão de acesso e precisam ter EXECUTE limitado; a identidade é derivada do JWT, não de parâmetros controlados pelo navegador.
- `fast_registrar_apagado()` depende de execução pelo trigger e não de chamada do cliente. A revogação de EXECUTE direto precisa ser testada em homologação para garantir que o trigger continue gravando tombstones.
- `rastrear(text)` é deliberadamente público. Preservar o fluxo, mas avaliar entropia/limite de tentativas do código e minimizar campos de retorno. Não remover sem substituir o rastreamento público do cliente.

**Estado:** inventário dos corpos concluído; hardening continua apenas como proposta. Não foram alteradas funções, ACLs, triggers ou políticas.

## Revisão do fluxo administrativo do FAST Motorista — 26/12/2026

Inspeção read-only de `motorista-admin.js`, `supabase/functions/motorista-status-email/index.ts` e do contrato documentado de `motoristas`/`motorista_acessos`.

### Comportamento legado confirmado

- A lista administrativa é montada a partir de `bancoDados.motoristas`, filtrando registros com `origem === 'FAST Motorista'` ou `aprovacaoStatus`.
- O cartão exibe nome, CPF, CNH/categoria, placa/veículo, contato, documentos e motivo de negativa.
- Os estados usados são cadastro novo, em processo de aprovação, aprovado e negado.
- A ação administrativa altera o objeto local, chama `salvarStorage()`, tenta `sincronizarAgora()`, atualiza a interface e dispara aviso por e-mail.
- O fluxo de aprovação não deve ser migrado como um simples CRUD de `motoristas`: ele possui sincronização, efeito de status e notificação externa.

### Risco crítico na notificação

O arquivo `supabase/functions/motorista-status-email/index.ts` aceita POST sem validar JWT, identidade administrativa ou autorização FAST. Também responde com CORS `*` e permite que o solicitante informe destinatário, nome, status e motivo; a função usa a chave Brevo do servidor para enviar a mensagem. Não foi identificado rate limit ou validação de domínio/destinatário no código inspecionado.

**Impacto:** a função pode ser abusada como relay de e-mail, inclusive para disparos não autorizados usando a infraestrutura da empresa. Isso é um risco de abuso, não evidência de que tenha ocorrido exploração.

### Bloqueios antes da migração

1. Não chamar essa Edge Function a partir de uma nova interface até que a identidade do solicitante seja validada no servidor e a permissão administrativa seja verificada.
2. Validar no servidor os estados permitidos e buscar e-mail/nome do cadastro persistido; não aceitar destinatário arbitrário enviado pelo navegador.
3. Adicionar limites de frequência, validação de payload e respostas que não exponham detalhes internos do provedor.
4. Testar envio aprovado/negado/análise, duplicidade, falha do provedor e reenvio idempotente em ambiente isolado.
5. Confirmar como `salvarStorage()` e `sincronizarAgora()` persistem os estados no backend antes de criar qualquer mutação no Next.js.
6. Preservar os documentos e seus caminhos; o bucket `motorista-documentos` ainda precisa ser confirmado/provisionado em homologação.

**Estado:** apenas documentação e inspeção de código. Nenhuma função, policy, bucket, dado ou configuração foi alterada.



## Revisão complementar de renderização do painel Motorista — 26/12/2026

A leitura do código completo de `motorista-admin.js` confirmou dois pontos adicionais que precisam ser corrigidos antes de reutilizar esse renderer:

1. **URLs de documentos entram diretamente no HTML:** `d.url || d.data` é interpolado sem escape nos atributos `href` e `src`. O texto do tipo de documento é escapado, mas a URL não. Se esses campos forem controláveis por um cadastro ou registro remoto, um valor malicioso pode injetar atributos ou esquemas de URL ativos no painel administrativo. A migração deve validar protocolo e origem permitidos (por exemplo, HTTPS e bucket/storage esperado), criar elementos DOM e atribuir propriedades, em vez de concatenar HTML.
2. **IDs são interpolados em handlers inline:** o identificador é serializado com `JSON.stringify`, mas inserido em atributo HTML `onclick` delimitado por aspas. A serialização JavaScript não é escape de atributo HTML. A migração deve remover handlers inline e usar event delegation/listeners com identificadores guardados em `dataset` e validados.

### Consequência para a migração

- Não portar o template HTML atual como está.
- Tratar nome, CPF, documentos, URL e ID como dados não confiáveis, mesmo que venham do banco.
- Cobrir com testes payloads contendo aspas, tags, caracteres especiais, URLs com esquemas não permitidos e IDs inesperados.
- Antes de definir a mutação no novo painel, ainda é necessário rastrear o contrato de sincronização real (`salvarStorage()`, `sincronizarAgora()` e a tabela/coluna de persistência). A leitura atual não autoriza presumir que a tabela `motoristas` seja a fonte canônica do cadastro administrativo.

**Estado:** achados de código documentados; nenhuma alteração funcional, de banco ou de configuração foi aplicada.


## Contrato de persistência legado — confirmação adicional — 26/12/2026

A inspeção de `fast-4067.js` e dos testes `scripts/audit-data-safety.js` confirmou que o salvamento legado tem mais de uma camada:

- `salvarStorage()` faz gravação local síncrona em `localStorage`, mantém espelho IndexedDB e incrementa `fastMutationRevision` (contrato também verificado pelo teste de auditoria).
- Um wrapper de sincronização observa `salvarStorage()` e agenda um push para a nuvem após aproximadamente 300 ms; há uma tentativa de recuperação/sincronização se a fila não confirmar o envio.
- A sincronização pesada inclui a coleção `motoristas` e as coleções de clientes, destinos, RH e despesas empresariais; o comentário do módulo indica intervalo de referência de 10 minutos para sincronização pesada.
- O módulo de coleções mapeia explicitamente `motoristas: 'motoristas'` e aplica merge em três vias para preservar edições concorrentes entre aparelhos.

### Consequência para a ação de aprovação

O handler atual chama `salvarStorage()` e `sincronizarAgora()` sem aguardar a confirmação da sincronização; em seguida atualiza a interface e mostra toast de sucesso. Portanto, o toast atual comprova apenas a alteração local, não que o estado foi persistido na nuvem. A notificação de e-mail também é disparada sem aguardar confirmação da gravação.

A migração deve separar os estados **salvo localmente**, **sincronizando** e **confirmado pelo servidor**. O novo fluxo só deve informar aprovação concluída após a mutação remota confirmar; a notificação deve ocorrer depois dessa confirmação e ser idempotente. A estratégia final de gravação precisa considerar o contrato da coleção legada e a migração de dados, em vez de criar uma segunda fonte de verdade.

**Estado:** contrato de sincronização inspecionado em código e testes; nenhuma mutação de dados ou alteração funcional aplicada nesta etapa.


## Correção incremental da notificação do Motorista — 26/12/2026

- A Edge Function passou a exigir JWT válido e consulta a RPC legada existente `public.fast_eh_admin()`, cuja verificação deriva a identidade do JWT e consulta `support_admins`. Se a RPC não responder ou não retornar boolean `true`, o envio é negado.
- CORS deixou de aceitar `*`; origens de navegador dependem da variável `FAST_ALLOWED_ORIGINS` (lista separada por vírgulas). Sem configuração, chamadas cross-origin são negadas por padrão.
- Payload, tamanho, e-mail, status e conteúdo HTML são validados/sanitizados; respostas não propagam mensagens internas da Brevo.
- O código legado envia os status literais `Motorista aprovado` e `Motorista negado`. A Edge Function foi ajustada para aceitá-los, além dos estados equivalentes antigos, evitando rejeição silenciosa por divergência de nomenclatura.
- O chamador administrativo agora verifica `response.ok` e registra falha de notificação em vez de tratar qualquer resposta HTTP como envio bem-sucedido.
- **Pendências antes de ativar:** configurar e validar `FAST_ALLOWED_ORIGINS`; limitar taxa com mecanismo durável; resolver e-mail/nome a partir do cadastro persistido (o payload ainda contém destinatário informado pelo painel); testar integração em homologação; confirmar o resultado da sincronização antes de apresentar aprovação como persistida.
- A RPC administrativa é uma dependência real do legado; não depende do rascunho `fast_profiles`/ `fast_is_admin`, que permanece não aplicado.
- Nenhum deploy, alteração de variável, gravação de banco ou mudança de configuração foi executado.
