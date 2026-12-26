# FAST Log 4.0 — contrato de permissões legado

Atualizado em 26/12/2026. Auditoria estática do código legado em `index.html` (scripts r70/r74), sem executar operações no banco.

## Matriz legada observada

O script `r74-permissoes-menu` declara sete áreas e associa cada uma a abas internas:

| Chave da área | Nome exibido | Abas legadas |
|---|---|---|
| `inicio` | Página Principal | `central` |
| `logistica` | Logística | `rotas`, `rotasDia`, `rastreamento` |
| `financeiro` | Financeiro | `despesas`, `despesasEmpresa`, `dre` |
| `cadastros` | Clientes e Destinos | `clientes`, `lugares` |
| `equipe` | Motoristas | `motoristas` |
| `rh` | Recursos Humanos | `rh` |
| `analises` | Dashboard e Análises | `dashboard` |

Perfis e áreas padrão observados no código:

| Perfil | Áreas padrão |
|---|---|
| `administrador` | Todas as sete |
| `financeiro` | `inicio`, `financeiro`, `analises` |
| `motorista` | `inicio`, `logistica` |
| `entregador` | `inicio`, `logistica` |
| `atendimento` | `inicio`, `logistica`, `cadastros` |

O administrador pode personalizar as áreas de cada login. A configuração fica em `localStorage` (`fast_usuarios_funcionarios_v1`) e a sessão local em `fast_sessao_funcionario_v1`. O código de interface oculta abas e intercepta navegação, mas isso **não é autorização server-side** e não pode ser usado como controle de acesso no FAST Log 4.0.

## Regras de migração

1. Preservar as sete chaves e os cinco perfis como compatibilidade funcional inicial; não fundir `entregador` com `motorista`.
2. Tratar a matriz local apenas como referência de UX/importação. A decisão efetiva deve vir do servidor, por usuário autenticado, com negação por padrão.
3. Mapear a identidade real entre Supabase Auth, funcionário de RH e, separadamente, motorista antes de importar permissões.
4. Não inferir que o perfil legado concede automaticamente ações de escrita, exclusão, aprovação, exportação ou administração. A matriz observada define áreas/abas, não granularidade de operações.
5. O helper `validarPermissaoSupabase(token, modulo, acao)` está preparado para RPC `fast_has_permission`, mas ainda não está ligado às páginas. A ação atualmente tipada é somente `view`; não anunciar CRUD autorizado.
6. O RPC deve validar a sessão e a relação usuário/funcionário no servidor; não aceitar `user_id`, perfil ou permissões enviados pelo cliente como autoridade.
7. Antes de qualquer ativação, testar acesso positivo e negativo por perfil, usuário desativado, funcionário desvinculado, override explícito, sessão revogada e indisponibilidade do serviço.

## Lacunas e riscos confirmados no legado

- `applyRole` (r70) e `aplicar` (r74) controlam visibilidade/navegação no navegador. Um usuário pode alterar o estado local; isso não substitui proteção de endpoints, consultas ou RLS.
- A criação de usuários e hashes PBKDF2 é feita no navegador e persiste no armazenamento local. O próprio legado informa que a revogação entre aparelhos depende de backend ainda não conectado.
- A área `equipe` aponta para a aba `motoristas`, enquanto o perfil `motorista` também recebe `logistica`. São conceitos distintos: gestão de motoristas e usuário operacional motorista.
- O perfil `atendimento` tem `logistica` por padrão, além de cadastros; não restringir atendimento a cadastro sem validação do processo operacional.
- A matriz de área não define escopo de linhas. Por exemplo, `cliente` não pode consultar pagamentos/rotas de outro cliente apenas porque possui acesso à aba.
- O script SQL legado de `usuarios_permissoes` concede operações a qualquer usuário autenticado por policies amplas. Não reutilizar essas policies como política de autorização granular.

## Próxima implementação segura

Construir testes de contrato da matriz (mapeamento de perfil/área/abas) com fixtures sintéticas e separar três camadas: papel, permissão de módulo/ação e escopo do registro. Só depois implementar leitura autenticada de um módulo com filtros de propriedade no servidor. Nenhuma alteração de RLS, RPC, usuário ou dado de produção foi feita nesta auditoria.
