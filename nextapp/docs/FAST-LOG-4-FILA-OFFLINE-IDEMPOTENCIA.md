# FAST Log 4.0 — fila offline, idempotência e resolução de conflitos

Estado: especificação técnica para implementação futura. Não é fila operacional integrada.
Escopo: ações do motorista (CHEGUEI/concluir) e fotos; GPS permanece fora da fila geral.
Data: 27/12/2026.

## 1. Objetivos e garantias

- A entrega pela rede é *at-least-once*: o cliente pode reenviar após timeout ou reconexão.
- O efeito no servidor deve ser efetivamente único por `idempotency_key`, com resposta original retornada em repetição.
- O cliente nunca é autoridade para tenant, motorista, atribuição ou permissão. Esses vínculos são derivados e verificados no servidor usando a sessão Supabase Auth.
- A interface só marca uma ação como confirmada após confirmação remota; antes disso exibe “Pendente de sincronização”.
- Conflitos e falhas permanentes são visíveis e recuperáveis; não sobrescrever silenciosamente dados mais recentes.

## 2. Armazenamento no dispositivo

Usar IndexedDB para fila e blobs de fotos; não usar localStorage para armazenar imagens ou payloads grandes.

Registro de ação:
- `id`: UUID local imutável.
- `idempotencyKey`: UUID v4 gerado uma única vez ao criar a ação e reutilizado em todos os retries.
- `kind`: `arrived` ou `complete`.
- `tenantHint`, `driverProfileHint`, `routeId`, `itemId`: referências para localizar o recurso; nunca concedem autorização.
- `clientCreatedAt`: horário do dispositivo apenas para ordenação/diagnóstico.
- `observedVersion` ou `observedUpdatedAt`: versão que o cliente viu antes de agir.
- `payload`: campos mínimos necessários à transição.
- `status`: `pending | sending | confirmed | conflict | failed`.
- `attempts`, `lastAttemptAt`, `lastError`, `serverReceipt`.

Registro de foto:
- Metadados de ação mais `blob` no IndexedDB, MIME real validado, tamanho, checksum SHA-256 e associação a item/rota.
- Manter o blob até confirmação do upload e confirmação da associação do objeto ao item.
- Separar a fila de fotos da fila de ações para controlar quota, reenvio e falhas sem bloquear CHEGUEI/conclusão.

## 3. Máquina de estados do cliente

```
pending -> sending -> confirmed
                  -> pending (falha transitória/rede)
                  -> conflict (versão/estado incompatível)
                  -> failed (erro permanente ou payload inválido)
```

- Persistir `sending` antes de iniciar a requisição.
- Em inicialização, converter registros `sending` sem recibo em `pending`; o retry usa a mesma chave.
- Não remover registros confirmados imediatamente: manter recibo mínimo para auditoria local e deduplicação até a política de retenção definida.
- Logout, suspensão ou expiração de sessão pausa a fila. Antes de cada replay, renovar/verificar sessão e autorização; não reenviar com credencial antiga.
- Se houver mudança de usuário, tenant ou perfil no dispositivo, não transportar a fila para a nova identidade. Isolar e exigir resolução segura.

## 4. Contrato do servidor

Cada endpoint de ação deve, numa transação:
1. Validar sessão Supabase Auth e derivar `user_id` do token validado.
2. Resolver membership ativa, tenant, perfil motorista aprovado/ativo e atribuição atual da rota.
3. Validar que item pertence à rota e ao tenant resolvidos.
4. Consultar a chave idempotente em escopo do tenant/ator/ação. Se já concluída, retornar o recibo/resultante original.
5. Validar transição de estado e versão observada; rejeitar alteração obsoleta como conflito, sem sobrescrever.
6. Gravar alteração, evento/auditoria e recibo idempotente atomicamente.
7. Retornar estado final e versão do servidor.

A chave idempotente não substitui autorização. A mesma chave apresentada por outro usuário/tenant não deve revelar o recibo de terceiro. Chaves devem ter unicidade definida no escopo correto e payload hash associado para rejeitar reutilização com conteúdo diferente.

## 5. Fotos e Storage

- Bucket privado, sem leitura/escrita pública.
- Endpoint autenticado valida membership, perfil, atribuição, item, tenant, tamanho, MIME e extensão; não confiar no nome ou caminho enviado pelo browser.
- Caminho de objeto gerado no servidor, com tenant/rota/item e identificador opaco.
- Calcular/verificar SHA-256; confirmar upload e registro de metadados antes de limpar o blob local.
- URL assinada curta somente após autorização em cada solicitação de leitura.
- Retry de upload usa o mesmo identificador e checksum; objetos órfãos são reconciliados por rotina controlada, nunca por exclusão ampla.

## 6. Conflitos e ordenação

- CHEGUEI e CONCLUIR são comandos de domínio, não patches livres de campos.
- CONCLUIR só pode ocorrer em estado permitido; se operador alterou/cancelou item depois da leitura do motorista, retornar conflito.
- Duas ações distintas sobre o mesmo item são serializadas no servidor; regra de precedência precisa ser explícita.
- Não usar relógio local como autoridade de ordenação ou timestamp oficial.
- UI oferece atualização do estado remoto e resolução humana quando a operação não puder ser reaplicada com segurança.

## 7. GPS e privacidade

GPS não deve ser colocado na fila offline geral. Exige consentimento explícito e revogável, indicador visível, janela de trabalho, finalidade e retenção documentadas. Se produto aprovar tolerância a falhas, considerar apenas o ponto mais recente em janela curta, com descarte automático e sem replay de trilha histórica por padrão. Logout, revogação ou perfil suspenso interrompem coleta e envio.

## 8. Matriz mínima de testes isolados

- Fechar/atualizar app em cada transição e recuperar a fila.
- Timeout antes do commit e timeout depois do commit; mesmo resultado sem duplicação.
- Duplo clique, duas abas e dois dispositivos; idempotência e serialização.
- Reutilizar chave com payload diferente; rejeitar.
- Tenant, motorista, rota e item adulterados; negar.
- Membership/perfil suspenso entre enfileiramento e replay; pausar/negar.
- Item alterado, concluído ou cancelado por operador; conflito explícito.
- IndexedDB indisponível, quota cheia, blob corrompido e checksum divergente.
- Upload concluído sem confirmação recebida; retry sem objeto/registro duplicado.
- GPS negado, revogado, logout, perda de rede e janela de trabalho encerrada.
- Validar que a UI nunca anuncia conclusão antes do recibo remoto.

## 9. Limites e implantação

- Esta especificação não cria tabelas, RPCs, endpoints, buckets nem policies.
- Implementar primeiro em ambiente isolado com usuários sintéticos e testes de concorrência.
- Só depois de revisão de segurança, testes RLS/Storage e homologação de fluxos, planejar migração com backup, reconciliação e rollback.
- Nenhuma alteração no Supabase de produção ou no app legado é autorizada por este documento.
