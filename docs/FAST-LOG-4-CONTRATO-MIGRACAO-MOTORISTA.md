# FAST Log 4.0 — contrato de migração do módulo Motorista

**Estado:** diagnóstico e contrato técnico; ainda não implementado nem aplicado em produção.  
**Branch:** `fast-log-4/migration-foundation`

## 1. Fluxos legados confirmados

Inspeção de `app-motorista/index.html` e `motorista-admin.js`:

- Cadastro/autenticação de motorista usa Supabase Auth por e-mail e confirmação OTP.
- Após confirmar o OTP, o cliente atualiza o perfil para “Em processo de aprovação”, guarda o Auth user ID e envia documentos ao Storage.
- O perfil é persistido na tabela `motoristas`; existe fallback legado para armazenamento provisório em `fast_usuarios_autorizados` (registro especial), que precisa ser eliminado apenas depois de migração e reconciliação.
- A lista de trabalho e as atualizações de chegada/conclusão usam `sequencias_itens`, compartilhada com o painel do proprietário.
- O aplicativo consulta e atualiza `rastreamento` usando `motorista_id`.
- O painel administrativo identifica cadastros pela origem “FAST Motorista” ou por estado de aprovação.
- Uploads de documentos usam o bucket `motorista-documentos`, caminho iniciado pelo Auth user ID, e geram URL assinada com validade de 31.536.000 segundos (um ano).

## 2. Riscos que bloqueiam a migração direta

1. **URL assinada de longa duração:** um link de documento pessoal pode permanecer utilizável por até um ano. A nova aplicação deve armazenar somente o object path e emitir URL assinada curta (5–15 minutos) após autorização.
2. **Vínculo motorista/empresa:** `motorista_id` isolado não prova vínculo com uma empresa. Toda leitura, atualização, rastreamento e upload precisa validar tenant ativo e membership/vínculo do motorista.
3. **Tabela compartilhada de rotas:** `sequencias_itens` contém itens do fluxo do proprietário e é atualizada pelo app Motorista. Não adicionar filtro tenant apenas no navegador; a autorização deve ser feita no servidor e reforçada por RLS.
4. **Fallback de credencial/dados:** o fallback para `fast_usuarios_autorizados` não pode ser removido antes de identificar todos os registros e consumidores e reconciliar cadastros existentes.
5. **Aprovação administrativa:** estados de cadastro e aprovação devem ser alterados por ação autorizada no servidor, nunca por campo enviado pelo cliente.
6. **Rastreamento:** localização é dado operacional sensível. Exigir consentimento/contexto operacional, acesso mínimo por tenant e política de retenção.

## 3. Contrato-alvo do FAST Log 4.0

### Identidade e vínculo
- Autenticar pessoa com Supabase Auth; não usar username/senha legado como autoridade SaaS.
- Manter perfil de motorista separado da identidade Auth.
- Relacionar motorista, usuário Auth e tenant por vínculo explícito, ativo e auditável.
- Impedir que um motorista escolha ou altere seu próprio tenant, aprovação, status administrativo ou permissões.
- Suspensão/revogação deve bloquear imediatamente novas operações protegidas.

### Estados de cadastro
- `draft` → `email_pending` → `documents_pending` → `pending_approval` → `approved` ou `rejected`; suspensão deve ser estado separado.
- Transições validadas no servidor, com autor, data e motivo para aprovação/rejeição.
- Preservar os valores legados durante o período de compatibilidade e mapear explicitamente cada valor; não converter estados sem relatório.

### Documentos
- Bucket privado; path canônico com tenant, motorista e documento, sem nome/endereço pessoal exposto no caminho.
- Upload e leitura autorizados no servidor/RLS; validar MIME real, tamanho, extensão e ownership.
- Persistir object path, tipo, tamanho, checksum e timestamps; não persistir URL assinada como referência permanente.
- URL assinada curta e sob demanda; remoção/retention policy documentada.
- Não mover nem tornar privado o bucket legado em produção até mapear consumidores e testar compatibilidade.

### Rotas, entregas e rastreamento
- API server-side recebe identificador do item e ação; deriva usuário/tenant da sessão, valida vínculo motorista-rota-item e estado permitido.
- Motorista só pode consultar seus itens atribuídos e alterar transições permitidas (ex.: chegada/conclusão), com idempotência e auditoria.
- Não aceitar `motorista_id`, `tenant_id`, status ou proprietário como autoridade enviados pelo cliente.
- Rastreamento limitado ao motorista autenticado e ao tenant; política de retenção e pausa explícita fora do expediente/entrega.
- Fotos e anexos associados ao tenant e à rota/item; manter compatibilidade com sincronização offline e fila de Drive.

## 4. Migração sem perda

1. Exportar inventário de motoristas, Auth IDs, perfis, documentos, rotas atribuídas e rastreamento em homologação.
2. Reconciliar `motoristas.id`, `motorista_acessos`, `motorista_fotos`, `rastreamento.motorista_id`, `sequencias_itens.motorista_id` e eventuais referências em JSON.
3. Preservar IDs legados e registrar tabela de correspondência; não renumerar registros.
4. Criar fixtures sintéticas de duas empresas e motoristas com atribuições cruzadas.
5. Provar isolamento A/B em leitura, alteração, documentos, fotos, GPS, exportação e sincronização offline.
6. Fazer piloto com um motorista de teste; reconciliar contagens e resultados antes de ampliar.
7. Só planejar cutover após backup restaurável, rollback e equivalência funcional documentados.

## 5. Critérios de aceite

- Motorista A não consegue listar, abrir, atualizar ou anexar documentos a itens do tenant B.
- Motorista sem vínculo ativo, suspenso ou não aprovado não executa operações de rota.
- ID de rota/item adulterado é negado no servidor, mesmo com sessão válida.
- Repetir conclusão/chegada não duplica eventos nem altera indevidamente o estado.
- Links de documentos expiram em até 15 minutos e não são gravados como URL permanente.
- Ações administrativas de aprovação/rejeição geram auditoria imutável.
- Fluxo offline reconcilia sem ressuscitar fotos apagadas nem duplicar eventos.
- Contagens, IDs, relações e tombstones legados permanecem reconciliáveis.

## 6. Fora do escopo desta entrega

Este contrato não cria tabelas, não executa SQL, não altera Auth, Storage, RLS, dados ou produção. É a especificação para a implementação incremental e os testes de homologação.