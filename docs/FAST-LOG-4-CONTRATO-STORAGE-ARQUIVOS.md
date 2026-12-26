# FAST Log 4.0 — contrato observado de arquivos e Storage

**Data:** 26/12/2026  
**Branch:** `fast-log-4/migration-foundation`  
**Escopo:** inspeção estática dos fluxos de upload/download do legado e comparação com a migration SQL versionada. Nenhuma chamada de escrita foi feita ao Supabase.

## Resumo executivo

Foram confirmados três fluxos distintos de arquivos:

1. **Fotos de rotas — `rotas-fotos`:** bucket público; uploads feitos pelo app principal com token do usuário quando disponível e fallback para a chave pública; URLs públicas gravadas/sincronizadas entre os aplicativos.
2. **Anexos do suporte — `suporte`:** imagens JPEG comprimidas e enviadas pelo cliente/motorista; o código usa token da sessão ou, na ausência dele, a chave pública; retorna URL pública.
3. **Documentos cadastrais do motorista — `motorista-documentos`:** bucket privado pretendido; o app envia após validar OTP, usa o UUID do usuário Auth como primeira pasta e solicita URL assinada com validade de 31.536.000 segundos (365 dias).

O inventário read-only anterior encontrou os buckets `rotas-fotos` e `suporte`, mas não encontrou `motorista-documentos`. Portanto, o cadastro de motorista com anexos depende de confirmar/provisionar esse bucket em homologação antes de qualquer migração funcional.

## Contratos observados no código

### 1. Fotos de rotas

Fonte: `index.html`, módulo r108 de fotos na nuvem.

- Bucket: `rotas-fotos`.
- Caminho: `<prefixo>/<timestamp>_<sufixo-aleatorio>.jpg`; prefixo padrão `rota`.
- Formatos observados: Blob JPEG ou Data URL convertido em Blob.
- Upload: HTTP POST em `/storage/v1/object/rotas-fotos/<caminho>`, com `x-upsert: true`.
- Identidade: `fastObterTokenSupabase()` quando disponível; caso contrário, a chave pública é usada como bearer.
- Referência retornada: URL pública `/object/public/rotas-fotos/<caminho>`.
- Compatibilidade: referências antigas `idb:` e `file:` são migradas quando há internet; fotos também são mantidas no aparelho e encaminhadas à fila do Google Drive.

**Implicação:** não tornar o bucket privado nem retirar acesso anônimo sem antes substituir todas as referências públicas por URLs assinadas/entrega autenticada e migrar os consumidores (FAST, ROTAS, Cliente, Motorista, relatórios e Drive). A chave pública não identifica propriedade do arquivo; o uso de token do usuário não torna a política atual segura por si só.

### 2. Anexos de suporte

Fonte: `suporte-fast.js`.

- Bucket: `suporte`.
- Caminho: `<origem>/<timestamp>_<sufixo-aleatorio>.jpg`; origem observada: cliente ou motorista.
- O arquivo é redimensionado para no máximo 1600 px e convertido para JPEG.
- Upload: HTTP POST em `/storage/v1/object/suporte/<caminho>`, com `x-upsert: true`.
- Identidade: token retornado por `FAST_SUPORTE_CFG.token()`; se vazio, fallback para chave pública.
- Referência: URL pública `/object/public/suporte/<caminho>`, enviada na conversa como `[img]<url>`.

**Implicação:** o suporte foi desenhado para anexos visualizáveis diretamente na conversa, mas as políticas atuais permitem leitura pública. Antes de privatizar, definir como participantes autorizados e operadores do PAINEL obterão acesso às imagens históricas e novas; não basta mudar o bucket para privado, pois as mensagens guardam URLs públicas.

### 3. Documentos cadastrais do motorista

Fontes: `app-motorista/index.html` e `supabase/migrations/20260921_motorista_documentos.sql`.

- O cadastro solicita OTP por e-mail e só depois do OTP confirmado chama `motUploadDocs(access_token, authUserId)`.
- Bucket esperado: `motorista-documentos`.
- Caminho: `<authUserId>/<nome-do-arquivo>`; ambos os segmentos são codificados na URL.
- Upload: POST com token Auth e `x-upsert: true`.
- Após upload, o app solicita URL assinada com `expiresIn: 31536000` (um ano) e persiste a URL retornada dentro de `MOT_PROFILE.documentos[]`.
- A migration versionada configura bucket privado, limite de 10 MiB e allowlist JPEG/PNG/WebP/PDF.
- As policies versionadas permitem INSERT, UPDATE e SELECT apenas quando a primeira pasta corresponde a `auth.uid()`.

**Riscos e lacunas a resolver antes de migrar:**

1. A validade de 365 dias é excessiva para CPF, CNH, comprovante de residência e documentos de veículo. Na nova aplicação, guardar o caminho do objeto, não uma URL assinada de longa duração; emitir URLs de curta validade (por exemplo, 5–15 minutos) somente após autorização server-side.
2. A policy atual de SELECT limita o acesso ao próprio usuário. O fluxo de análise administrativa precisa de um caminho server-side autenticado e autorizado para visualizar documentos, sem abrir leitura pública nem conceder SELECT global a todos os funcionários.
3. A migration não define policy de DELETE. Definir retenção, correção/substituição e exclusão segura antes de oferecer esses comandos no novo app.
4. O `ON CONFLICT` da migration atualiza `public` e `file_size_limit`, mas não atualiza `allowed_mime_types`; alinhar a configuração de forma idempotente numa futura migration revisada.
5. A existência do bucket não foi confirmada no snapshot de produção. Não executar essa migration diretamente no projeto produtivo para “corrigir” a ausência.
6. Confirmar se os documentos antigos estão referenciados por URLs assinadas salvas no JSON e planejar reemissão de links sem perder os arquivos nem quebrar cadastros existentes.

## Situação das políticas (snapshot read-only anterior)

| Bucket | Estado encontrado | Principal risco |
|---|---|---|
| `rotas-fotos` | Público; INSERT/UPDATE/DELETE para anon e authenticated, condicionados apenas ao bucket | Upload, substituição e exclusão anônimos sem vínculo a rota/usuário |
| `suporte` | Público; leitura e upload anon/authenticated | Anexos de conversa legíveis publicamente |
| `motorista-documentos` | Não encontrado | Fluxo cadastral depende de bucket ausente ou de ambiente diferente |

Os dados acima são um snapshot e precisam ser reconsultados antes de qualquer decisão de rollout.

## Plano de migração seguro

1. Criar projeto/ambiente de homologação isolado e confirmar buckets, políticas e volumes nele.
2. Inventariar objetos por bucket: caminho, tamanho, MIME, data, metadados e referências em tabelas/JSON. Não mover nem excluir objetos nessa etapa.
3. Criar uma matriz de acesso por fluxo: usuário anônimo, cliente autenticado, motorista autenticado, funcionário operacional e administrador.
4. Para documentos de motorista, testar usuário A versus usuário B, administrador autorizado, URL expirada, substituição e exclusão; validar que URLs não vazam em logs ou respostas públicas.
5. Para fotos de rota e suporte, implementar compatibilidade de leitura para URLs antigas antes de migrar para caminhos privados e URLs assinadas.
6. Fazer cópia/manifesto verificável dos objetos e plano de rollback antes de qualquer mudança de bucket ou policy.
7. Somente depois dos testes, preparar migration aditiva e rollout por módulo, sem apagar dados históricos.

## Critérios de aceite

- Nenhum arquivo ou referência histórica desaparece.
- Um usuário não acessa documentos privados de outro usuário.
- Administradores autorizados visualizam documentos sem abrir acesso global.
- URLs assinadas expiram e podem ser renovadas sem alterar o cadastro.
- Fotos de rotas continuam sincronizando entre os cinco aplicativos e Google Drive.
- Anexos de suporte continuam visíveis apenas aos participantes/operadores autorizados.
- Upload, substituição e exclusão têm testes positivos e negativos e trilha de auditoria.
- Produção permanece inalterada até homologação, backup e rollback aprovados.

## Alterações realizadas nesta etapa

Somente este documento de auditoria foi adicionado à branch de migração. Nenhum bucket, objeto, dado, policy, tabela, função ou configuração do Supabase foi alterado. Nenhum merge ou deploy foi executado.
