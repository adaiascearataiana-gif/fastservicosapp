# Matriz inicial de permissões — FAST Log 4.0

> Proposta para homologação. Não representa permissões já aplicadas em produção.

## Papéis de referência

| Papel | Dashboard | Rotas / logística | Clientes | Despesas | Financeiro | RH | Motorista | Cliente |
|---|---|---|---|---|---|---|---|---|
| Owner | total | total | total | total | total | total | gestão | gestão |
| Admin | total | total | total | total | total | total | gestão | gestão |
| Operação | leitura | criar/editar/concluir | leitura/editar cadastro operacional | leitura | sem acesso | sem acesso | leitura operacional | sem acesso |
| Financeiro | indicadores autorizados | leitura | leitura mínima | leitura | criar/editar/aprovar | sem acesso | sem acesso | cobranças autorizadas |
| RH | indicadores autorizados | sem acesso | sem acesso | sem acesso | sem acesso | gerir fichas | sem acesso | sem acesso |
| Motorista | próprio resumo | próprias atribuições | dados mínimos da entrega | lançar despesas próprias, se habilitado | sem acesso | sem acesso | próprio perfil/fotos | sem acesso |
| Cliente | sem painel interno | rastreio permitido | próprio cadastro | sem acesso | próprias cobranças | sem acesso | sem acesso | próprio portal |
| Suporte | suporte técnico | sem acesso por padrão | sem acesso por padrão | sem acesso | sem acesso | sem acesso | sem acesso | suporte sem dados sensíveis |

## Ações por módulo

- dashboard: read, export.
- rotas: read, create, update, assign, complete, cancel, delete, export.
- rotas_dia: read, group_photos, reorder, complete, reopen.
- clientes: read, create, update, delete, export.
- destinos: read, create, update, merge, delete.
- motoristas: read, create, update, assign, delete.
- despesas: read, create, update, approve, delete, export.
- financeiro: read, create, update, approve, reconcile, export.
- rh: read, create, update, archive, export_sensitive.
- rastreamento: read_assigned, write_own_location, public_track.
- arquivos: read_own, read_assigned, upload, delete_own, manage.
- configuracoes: read, update, manage_users, manage_integrations.
- suporte: open, reply, manage.

## Regras de implementação

1. Negar por padrão; conceder somente permissões explícitas.
2. O nome do módulo enviado pelo navegador nunca é prova de autorização.
3. O backend valida usuário, perfil, ação e vínculo do registro.
4. RH, dados bancários, documentos e arquivos usam permissões separadas.
5. Exportação, exclusão, aprovação, revogação e gestão de usuários geram auditoria.
6. Motorista e cliente nunca recebem acesso direto a coleções completas; escopo por vínculo autenticado.
7. Suporte não implica acesso automático aos dados operacionais.
8. Administrador inicial é provisionado por processo controlado fora do cadastro público.
9. A sessão autenticada sozinha não autoriza módulos.
10. Permissão temporária tem prazo, justificativa e auditoria.

## Testes de homologação obrigatórios

Para cada papel, testar acesso permitido e negado, URL direta, API direta, alteração de ID, consulta de outro usuário, sessão expirada, usuário desativado, operação offline e repetição de requisição.

**Não aplicar esta matriz diretamente em produção.** Ajustar com o fluxo real e testar com contas dedicadas antes do corte.
