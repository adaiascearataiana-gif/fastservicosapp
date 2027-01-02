-- CANDIDATO DE HOMOLOGAÇÃO — NÃO EXECUTAR EM PRODUÇÃO.
-- O bucket de documentos deve ser privado; links assinados duram uma hora.
-- Acesso limitado ao usuário autenticado que criou cada objeto.
-- Antes de executar, confirmar o bucket, as políticas atuais e todos os consumidores.
-- Objetos antigos sem owner_id exigem inventário/migração específica; não liberar
-- leitura global como alternativa.

BEGIN;

UPDATE storage.buckets
SET public = false
WHERE id = 'documentos';

DROP POLICY IF EXISTS fast_authenticated_documentos_insert ON storage.objects;
CREATE POLICY fast_authenticated_documentos_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'documentos'
  AND owner_id = (select auth.uid()::text)
);

DROP POLICY IF EXISTS fast_authenticated_documentos_select ON storage.objects;
CREATE POLICY fast_authenticated_documentos_select
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'documentos'
  AND owner_id = (select auth.uid()::text)
);

DROP POLICY IF EXISTS fast_authenticated_documentos_delete ON storage.objects;
CREATE POLICY fast_authenticated_documentos_delete
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'documentos'
  AND owner_id = (select auth.uid()::text)
);

COMMIT;

-- Verificação obrigatória em homologação:
-- SELECT id, public FROM storage.buckets WHERE id = 'documentos';
-- SELECT policyname, roles, cmd, qual, with_check
-- FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects';
-- Testar: upload do próprio usuário, assinatura/leitura do próprio arquivo,
-- exclusão do próprio arquivo, negação de leitura/exclusão cruzada entre usuários,
-- negação sem sessão e comportamento dos objetos legados sem owner_id.
