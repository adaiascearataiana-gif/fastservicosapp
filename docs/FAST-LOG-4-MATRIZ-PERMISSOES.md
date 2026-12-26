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


## Compatibilidade com o modelo legado identificado no `index.html`

A revisão do código atual confirmou que as permissões de funcionários não são apenas os papéis abstratos desta proposta. O app legado mantém o cadastro de acessos em `localStorage` sob `fast_usuarios_funcionarios_v1` e a sessão em `fast_sessao_funcionario_v1`. O objeto de usuário inclui `id`, `employeeId`, `employeeName`, `username`, `role`, `salt`, `hash`, `active` e `sessionVersion`.

### Papéis legados e permissões padrão

| Papel legado | Áreas padrão |
|---|---|
| `administrador` | Todas as áreas |
| `financeiro` | Página Principal, Financeiro, Dashboard e Análises |
| `atendimento` | Página Principal, Logística, Clientes e Destinos |
| `entregador` | Página Principal, Logística |
| `motorista` | Página Principal, Logística |

Áreas e abas vinculadas no legado:

- `inicio`: `central`.
- `logistica`: `rotas`, `rotasDia`, `rastreamento`.
- `financeiro`: `despesas`, `despesasEmpresa`, `dre`.
- `cadastros`: `clientes`, `lugares`.
- `equipe`: `motoristas`.
- `rh`: `rh`.
- `analises`: `dashboard`.

O administrador pode ajustar as áreas por usuário; a lista efetiva é armazenada em `permissions`. Bloqueio e revogação incrementam `sessionVersion`. Isso é um mecanismo do cliente legado e **não** substitui revogação server-side: a própria interface informa que a revogação entre aparelhos depende do backend.

### Credenciais legadas

O código de criação de usuário deriva o hash da senha com PBKDF2, SHA-256, 600.000 iterações e 256 bits, com salt individual. Não migrar senhas em texto puro (não há indicação de que sejam armazenadas assim), nem presumir compatibilidade automática do hash com Supabase Auth. A migração deve exigir redefinição de senha ou um fluxo de importação criptográfica formalmente validado; não copiar `salt/hash` para `fast_profiles`.

### Decisões obrigatórias antes da migração

1. Preservar os cinco valores de papel legados e a lista de áreas efetivas, com mapeamento explícito para permissões normalizadas por módulo/ação.
2. Não converter automaticamente `entregador` e `motorista` no mesmo perfil final: apesar de ambos iniciarem com a área Logística, são identidades funcionais distintas.
3. Preservar o vínculo `employeeId` com o cadastro de RH e validar que o funcionário continua ativo.
4. Migrar `active=false` como conta desativada e invalidar sessões legadas; `sessionVersion` não deve ser tratado como prova de sessão válida no servidor.
5. O ocultamento de abas e interceptação de navegação do legado são UX, não autorização de API/RLS.
6. A árvore de papéis proposta em `fast_profiles.role` ainda não representa diretamente os cinco valores legados; definir tabela de mapeamento/atributo legado antes de criar usuários.

### Risco observado no SQL legado embutido

O `index.html` contém um bloco SQL de referência para `usuarios_permissoes` que concede operações a qualquer papel `authenticated`. Isso não comprova sozinho a política atualmente aplicada no projeto Supabase, mas impede usar esse bloco como modelo de autorização segura. A migração deve validar as policies reais do banco e substituí-las apenas após homologação isolada.


### Fluxo de autenticação e sessão do funcionário no legado

- A autenticação de funcionário consulta `fast_usuarios_funcionarios_v1` localmente, procura pelo `username`, verifica `active` e compara o hash PBKDF2 recalculado com `u.hash`.
- A sessão local guarda `userId`, `name`, `role`, `version` (cópia de `sessionVersion`) e `loggedAt`.
- Na inicialização, o app remove a sessão local se o usuário não existir, estiver bloqueado ou se `sessionVersion !== version`.
- A conta principal `fastservicoslog@gmail.com` é desviada do login de funcionário para o fluxo principal Supabase.
- O código de login normaliza o texto digitado para minúsculas, mas a criação conserva o `username` como digitado e a busca compara por igualdade exata. Se um login for cadastrado com letras maiúsculas, pode não ser localizado pelo fluxo de login. A migração deve normalizar username/e-mail de forma consistente e aplicar unicidade case-insensitive.
- O bloqueio e a revogação local não invalidam por si só sessões em outros dispositivos; o próprio app legado informa que a revogação entre aparelhos depende de backend seguro.

**Decisão de migração:** não reproduzir o login local como autoridade. Supabase Auth deve validar credenciais e sessões no servidor; o perfil de funcionário fornece vínculo e permissões. Exigir redefinição de senha, salvo se um procedimento de importação PBKDF2 for formalmente testado e aprovado.


### Biometria e “Manter conectado”: distinção entre bloqueio local e autenticação

A revisão do gate principal confirmou dois mecanismos locais separados da autenticação Supabase:

- A opção “Manter conectado” guarda em `localStorage` o registro `fast_auth_remember`, contendo token aleatório local e expiração de 12 horas; sem essa opção, a sessão fica em `sessionStorage` e expira ao fechar a aba. Esse token é gerado no navegador e não é um token Supabase nem prova de identidade para o servidor.
- A biometria WebAuthn guarda metadados da credencial em `fast_auth_bio`. O código cria um challenge aleatório no cliente e, no login, chama `navigator.credentials.get()`, mas o trecho legado examinado apenas verifica se recebeu uma assertion; não há validação dessa assertion em um servidor de confiança nesse fluxo.
- No APK, `window.FASTBiometria` retorna o resultado do prompt biométrico nativo. Isso confirma o usuário no dispositivo, mas não demonstra por si só ao backend qual conta Supabase está autenticada.
- O gate possui proteção local contra tentativas: cinco falhas acionam bloqueio de 60 segundos. Essa proteção local não substitui rate limit no servidor.

**Requisito para FAST Log 4.0:** manter a experiência biométrica e “Manter conectado” sem transformar valores do navegador em credenciais de servidor. A sessão Supabase deve permanecer em cookie seguro, HttpOnly e validado no servidor; a biometria deve apenas desbloquear uma sessão já vinculada à conta, ou usar um fluxo WebAuthn com challenge e verificação criptográfica no backend. A opção de permanência deve respeitar expiração, rotação e revogação server-side.


## 5. Matriz inicial de permissões por papel (rascunho SQL)

A fundação SQL agora preserva o papel original em `fast_profiles.legacy_role` e mantém `entregador` e `motorista` separados. O catálogo `fast_role_permissions` fornece permissões padrão por papel, módulo e ação. A tabela `fast_permissions` continua reservada a ajustes individuais.

### Acesso de leitura mapeado

| Papel legado | Início | Logística | Financeiro | Cadastros | Equipe | RH | Análises |
|---|---:|---:|---:|---:|---:|---:|---:|
| administrador | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| financeiro | ✓ | — | ✓ | — | — | — | ✓ |
| atendimento | ✓ | ✓ | — | ✓ | — | — | — |
| entregador | ✓ | ✓ | — | — | — | — | — |
| motorista | ✓ | ✓ | — | — | — | — | — |

A tabela reflete as áreas padrão identificadas no app legado; não substitui a lista customizada `permissions` de cada funcionário. A camada individual pode permitir ou negar uma combinação específica; quando existe um override individual, ele prevalece sobre a permissão padrão do papel.

### Limites deliberados

- Somente a ação `view` foi incluída. Não há concessão padrão de criação, edição, exclusão, aprovação ou exportação.
- O administrador do app e o proprietário do FAST Log permanecem com privilégios distintos no modelo normalizado; o papel legado `administrador` deve ser mapeado após validação do processo de provisionamento.
- O vínculo `employee_id` ainda não recebeu FK porque o tipo e a chave primária da tabela RH precisam ser confirmados.
- O catálogo de papéis possui RLS, leitura restrita a administradores e nenhuma concessão de escrita ao cliente autenticado.
- A função `fast_has_permission(module, action)` aplica a ordem: conta ativa → administrador/proprietário → override individual → padrão do papel → negar por padrão.
- Esta matriz é apenas um rascunho de homologação. As páginas Next.js atuais ainda chamam `fast_autorizado()` para autorização geral e **não** aplicam a permissão por módulo. Não interpretar a matriz como já ativa no app.

### Testes automatizados

A suíte Node agora inclui verificações estáticas do rascunho SQL para assegurar a presença dos cinco papéis, a precedência dos overrides, o RLS do catálogo e a ausência de concessões de escrita. Esses testes protegem o contrato documental/SQL, mas não substituem execução real do SQL em um projeto Supabase isolado.


## 6. Validador server-side de permissão por módulo

Foi acrescentado em `nextapp/src/lib/supabase.ts` o contrato tipado `validarPermissaoSupabase(token, modulo, acao)`, que consulta o RPC `fast_has_permission` no servidor, sem cache e com timeout. A lista inicial de módulos é tipada (`inicio`, `logistica`, `financeiro`, `cadastros`, `equipe`, `rh`, `analises`) e a única ação habilitada nesta fase é `view`.

Comportamento de falha:
- RPC `true`: permite continuar.
- RPC `false`: lança `AcessoNegado` (nega por padrão, sem confundir com sessão expirada).
- HTTP 401: lança `NaoAutorizado`.
- HTTP 403, 5xx, falha de rede ou JSON inválido: lança `FalhaValidacaoAcesso`, sem expulsar o usuário automaticamente.

**Ainda não conectado às páginas:** o painel continua usando apenas `validarAcessoSupabase` + `fast_autorizado()`. O novo validador não deve ser chamado em produção até o RPC e a matriz SQL serem aplicados e testados em homologação. A próxima etapa é validar o SQL em um projeto isolado, depois ativar a checagem em cada rota do Next.js.
