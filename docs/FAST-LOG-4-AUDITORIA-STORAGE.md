# FAST Log 4.0 — auditoria read-only do Supabase Storage

**Data da verificação:** 26/12/2026  
**Projeto consultado:** `fastservicos` (`yhxuplhohhetzloxvgku`)  
**Escopo:** metadados de buckets, contagem de objetos e políticas RLS de `storage.objects`.  
**Método:** consultas exclusivamente SELECT. Nenhum bucket, objeto, política ou dado foi alterado.

## Buckets encontrados

| Bucket | Público | Limite de tamanho | MIME allowlist | Objetos |
|---|---:|---:|---|---:|
| `rotas-fotos` | Sim | Não configurado | Não configurada | 2.632 |
| `suporte` | Sim | Não configurado | Não configurada | 2 |

**Ausente:** `motorista-documentos`. O código legado que tenta enviar documentos de cadastro de motorista para esse bucket não pode ser considerado operacional no projeto consultado até que o bucket seja provisionado e validado em ambiente isolado.

## Políticas encontradas em `storage.objects`

### `rotas-fotos`

- SELECT: papel `public`, limitado ao bucket.
- INSERT: `anon` e `authenticated`, limitado ao bucket.
- UPDATE: `anon` e `authenticated`, limitado ao bucket.
- DELETE: `anon` e `authenticated`, limitado ao bucket.

O bucket público permite leitura sem autenticação. Além disso, as políticas atuais permitem que clientes anônimos façam upload, atualização e exclusão de objetos nesse bucket, sem condição de propriedade, usuário, rota atribuída ou função operacional.

### `suporte`

- SELECT: `anon` e `authenticated`, limitado ao bucket.
- INSERT: `anon` e `authenticated`, limitado ao bucket.

O conteúdo pode ser lido e enviado sem autenticação. Não foi identificada, nesta consulta, política de UPDATE ou DELETE para esse bucket.

## Riscos e ações recomendadas

1. **Prioridade alta — `rotas-fotos`:** revisar o acesso anônimo de escrita, atualização e exclusão. Uma futura política deve refletir o fluxo real de operação, identidade, vínculo à rota e necessidades do app legado.
2. **Prioridade alta — `suporte`:** confirmar se anexos de solicitações contêm dados pessoais e restringir leitura/escrita ao proprietário e aos operadores autorizados, conforme o fluxo real do portal.
3. Configurar limites de tamanho e allowlist MIME após levantar formatos e tamanhos reais dos arquivos usados pelos aplicativos.
4. Auditar caminhos, metadados, ownership e referências antes de qualquer reorganização ou migração dos 2.634 objetos.
5. Provisionar `motorista-documentos` somente em homologação, com políticas de propriedade, URLs assinadas, MIME e tamanho testados.
6. Criar testes de acesso positivo e negativo (usuário A versus usuário B), incluindo URL pública, upload, substituição e exclusão.

## Decisão desta etapa

Nenhuma política ou configuração foi alterada. Não executar correções diretamente em produção nesta fase: primeiro definir o contrato de acesso compatível com os fluxos legados, testar em ambiente isolado e preparar rollback. O inventário acima é um retrato do momento da consulta, não uma autorização para expor ou remover arquivos.
