# FAST Log 4.0 — contrato de compatibilidade offline, sincronização e GPS do Motorista

Estado: auditoria de código legado e contrato de migração. Não é implementação operacional nova.
Fonte auditada: `app-motorista/index.html` (versão declarada 5.4.10) e fila de sincronização do app principal.
Data da revisão: 27/12/2026.

## 1. Comportamentos que a migração precisa preservar

### Rotas e cache offline
- O app mantém cache local por data em `mot_cache_rotas_v1`, com data e linhas da rota.
- Ao abrir sem rede, mantém os dados em cache e não tenta baixar rotas.
- A lista remota é filtrada no cliente pelo `motorista_id`; existe fallback pelo nome do motorista.
- O índice de datas tem cache de cinco minutos; a lista do dia é atualizada periodicamente.
- A seleção de data e a ordem definida pelo operador precisam continuar iguais após sincronização.

### Ações pendentes
- `CHEGUEI` registra `chegada_em`; conclusão registra `status=CONCLUÍDA`, `data_conclusao` e, se ausente, `chegada_em`.
- Ações com falha entram em `mot_acoes_pendentes_v1`, preservando timestamp e identidade legada do item.
- A fila é reenviada em série, e ações que falham permanecem na fila.
- O app tenta reenviar quando a conexão volta e em ciclos periódicos.
- A nova implementação deve usar chave de idempotência estável por ação, deduplicar tentativas e resolver conflitos sem sobrescrever uma alteração mais recente feita pelo operador.

### Fotos
- Fotos ficam em `mot_fila_fotos_v1` com item, data, cliente, destino, conteúdo, horário e estado.
- A fila é persistida localmente, restaurada na reabertura e reenviada quando há rede.
- Fotos de coleta têm tipo e legenda próprios; o carimbo contém motorista, destino/cliente, data e hora.
- A nova fila deve preservar ordem, checksum, metadados, tentativas, status e associação ao item; não pode descartar a cópia local antes de confirmação remota verificável.
- IDs baseados em relógio local não são uma chave idempotente suficiente para concorrência entre aparelhos.

### GPS
- A preferência `mot_preferencias_v1.gps` controla o compartilhamento; o padrão atual é habilitado.
- O app inicia `watchPosition` após abrir a sessão quando a preferência permite, usa alta precisão, aceita posição com até 5 segundos de idade e timeout de 20 segundos.
- O envio é limitado a um ponto a cada 8 segundos e contém latitude, longitude, precisão, velocidade e timestamp.
- O GPS é interrompido ao sair e quando a preferência é desativada.
- A nova experiência deve tornar consentimento, estado ativo, finalidade, frequência e interrupção visíveis. Não iniciar rastreamento sem autorização explícita e persistida.
- Falhas de envio de GPS não têm fila offline equivalente à fila de ações/fotos; isso precisa ser uma decisão explícita de produto, com retenção limitada e sem acumular histórico desnecessário.

## 2. Bloqueios de segurança confirmados no legado

Estes pontos impedem transportar as chamadas REST diretas para o novo SaaS:
- O helper REST usa a chave publicável como bearer, não uma sessão Supabase Auth individual do motorista.
- O login operacional legado verifica hash/salt no navegador e salva uma sessão em `localStorage`; isso não prova identidade perante RLS.
- O índice de `sequencias_itens` é baixado sem filtro server-side por tenant/motorista e depois filtrado no navegador.
- `ehMinha` aceita correspondência por nome como fallback; nome não pode ser autoridade de acesso.
- `patchRota` restringe por `id` e `data_seq`, mas não comprova no servidor tenant, usuário Auth, perfil aprovado e atribuição atual do motorista.
- Upload de `motorista_fotos` é POST direto com chave publicável e identidade/campos enviados pelo navegador.
- GPS usa GET/PATCH/POST direto na tabela `rastreamento`; não comprova vínculo tenant/usuário no servidor.
- A auditoria anterior identificou policies permissivas nas tabelas legadas. Adicionar policies restritivas sem remover/reconciliar as permissivas não garante bloqueio, pois policies permissivas se combinam por OR.

Não corrigir esses pontos com uma alteração isolada no HTML legado: isso poderia quebrar motoristas ativos ou criar falsa sensação de segurança. O caminho é autenticação Auth nova, vínculo de motorista aprovado, repositórios server-side tenant-scoped e políticas testadas em Supabase isolado.

## 3. Regras de implementação no FAST Log 4.0

1. Toda leitura/escrita resolve sessão Auth, membership ativa, perfil motorista ativo/aprovado e tenant no servidor.
2. Cada item é consultado por tenant + rota + item; a rota deve estar atribuída ao motorista no momento da operação.
3. Ação de chegada/conclusão usa transição de estado validada no servidor, timestamp do servidor e chave idempotente. Repetição retorna o mesmo resultado sem duplicar evento.
4. A fila offline guarda payload mínimo, chave idempotente, versão/updated_at observado, tentativas, estado e checksum. Conflitos ficam visíveis; nunca sobrescrever silenciosamente.
5. Fotos são associadas a item/rota e motorista autorizados; upload/download passam por endpoint autenticado, bucket privado, validação real de MIME/tamanho, checksum e URL curta.
6. GPS é opt-in explícito, limitado ao período de trabalho, interrompível, com precisão/frequência configuráveis e política de retenção. O servidor verifica o perfil e o tenant.
7. Realtime e sincronização em segundo plano são notificações de atualização, não prova de autorização nem confirmação de persistência.
8. A UI só apresenta ação como concluída após confirmação remota; no offline, mostrar claramente “pendente de sincronização”.
9. Migração mantém dados legados, IDs, fotos, tombstones e histórico; reconciliação gera relatório de órfãos/duplicados e rollback.

## 4. Homologação obrigatória

Executar em ambiente isolado com usuários sintéticos:
- motorista A1 e A2 na empresa A; motorista B1 na empresa B; usuário sem membership.
- Rotas/itens atribuídos, não atribuídos, concluídos, cancelados e de outra empresa.
- Desconectar rede durante CHEGUEI, conclusão e upload; reiniciar app; reconectar; repetir requisição.
- Repetir a mesma chave idempotente; enviar duas ações concorrentes; simular timeout após o servidor gravar.
- Alterar tenantId, userId, motorista_id, rota_id e item_id no cliente.
- Revogar/suspender membership ou perfil durante uma fila pendente.
- Testar GPS negado, desativado, sem precisão, sem rede, logout e revogação.
- Verificar que nenhum usuário lê rota, foto ou ponto GPS de outra empresa.
- Comparar contagens, IDs, timestamps, fotos e tombstones antes/depois.

## 5. Estado atual

- O legado permanece intacto.
- Os contratos puros de autorização de motorista/rota/item/arquivo já existem na branch da migração; são componentes de lógica, não endpoints integrados.
- Ainda não existe fluxo operacional FAST Log 4.0 de motorista com autenticação, repositório, fila persistente e Storage privado integrado.
- Nenhuma migration, policy, bucket, segredo ou dado de produção foi alterado.
