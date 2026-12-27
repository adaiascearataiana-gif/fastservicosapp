# FAST Log 4.0 — Política de arquivos do Motorista

Status: contrato de aplicação e testes publicados; endpoint de upload/download ainda não implementado.

## Regras

- Documentos pessoais e do veículo exigem vínculo ativo e aprovação do motorista no tenant autenticado.
- Fotos e comprovantes de entrega exigem autorização para a rota específica atribuída ao motorista.
- Tipos permitidos: JPEG, PNG, WebP e PDF.
- Limites: 10 MiB para documentos; 8 MiB para fotos/comprovantes de rota.
- O nome original é validado e nunca é usado como caminho de armazenamento.
- Prefixos de objeto são derivados no servidor a partir do contexto e dos registros autorizados:
  - `tenants/{tenantId}/drivers/{driverId}/documents`
  - `tenants/{tenantId}/routes/{routeId}/proofs`
- Persistir somente object key e metadados necessários. Gerar URLs assinadas curtas (10 minutos) no momento do acesso.
- Não aceitar tenant, motorista, rota, caminho de objeto ou URL assinada fornecidos pelo navegador como autoridade.

## Transição sem quebra

O legado ainda utiliza o bucket `motorista-documentos`, URLs assinadas por 365 dias e registros `MOT_PROFILE.documentos[]`. O bucket privado legado deve continuar disponível até migrar os consumidores e revalidar o acesso. Não converter URLs antigas em caminhos presumidos: reconciliar os objetos reais e testar leitura antes de atualizar cada referência.

Fotos de rotas e suporte têm consumidores legados próprios e não devem ser movidas em lote. Manter compatibilidade durante a migração e planejar migração por objeto com verificação de checksum, referência e resultado.

## O que falta para produção

1. Implementar endpoints server-side autenticados para upload, listagem, download e exclusão autorizada.
2. Criar políticas Storage por tenant/driver/route, sem permissões públicas.
3. Definir autorização administrativa para visualizar documentos, com auditoria.
4. Definir retenção, consentimento, descarte e atendimento LGPD.
5. Testar arquivos grandes, MIME real (não só extensão), malware, expiração de URL, revogação e isolamento entre tenants.
6. Migrar referências legadas de forma idempotente, com relatório de órfãos e rollback.
7. Só então planejar alteração de buckets e políticas em homologação; produção exige backup, aprovação explícita e janela de mudança.

Este contrato não implementa upload nem altera Storage/Supabase. É uma camada pura de validação para ser chamada por endpoints confiáveis.
