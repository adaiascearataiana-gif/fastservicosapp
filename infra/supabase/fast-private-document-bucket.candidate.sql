-- CANDIDATO DE HOMOLOGAÇÃO — NÃO EXECUTAR EM PRODUÇÃO.
-- O bucket de documentos deve ser privado: a API entrega URLs assinadas de curta duração.
-- Antes de executar, confirmar o bucket, as políticas atuais e todos os consumidores.

BEGIN;

UPDATE storage.buckets
SET public = false
WHERE id = 'documentos';

DROP POLICY IF EXISTS fast_authenticated_documentos_insert ON storage.objects;
CREATE POLICY fast_authenticated_documentos_insert
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'documentos' AND auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS fast_authenticated_documentos_select ON storage.objects;
CREATE POLICY fast_authenticated_documentos_select
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'documentos' AND auth.uid() IS NOT NULL);

COMMIT;

-- Verificação obrigatória em homologação:
-- SELECT id, public FROM storage.buckets WHERE id = 'documentos';
-- SELECT policyname, roles, cmd, qual, with_check
-- FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects';
-- Testar upload autenticado, geração de URL assinada, expiração e negação sem sessão.
