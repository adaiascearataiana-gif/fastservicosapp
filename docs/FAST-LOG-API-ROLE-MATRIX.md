# FAST Log 4.0 — matriz observada de autenticação das APIs

Status: inventário estático da branch `fast-log-protected-area-server-auth-20270101`. Não é aprovação de permissões por papel e não altera autorização.

## Fato confirmado no código

`getFastSession()` valida o token Supabase no endpoint `/auth/v1/user` e, em seguida, exige que o e-mail esteja em `FAST_ADMIN_EMAILS`. Portanto, não é um validador de sessão genérico: é uma sessão autenticada **e** autorizada como administrador.

As rotas abaixo usam essa função (diretamente ou como dependência injetada). Na implementação atual, uma conta autenticada fora da allowlist recebe negação mesmo que seja um cliente, motorista ou operador legítimo.

| Área/endpoint | Métodos observados | Verificação atual | Decisão ainda necessária |
|---|---|---|---|
| `/api/clientes` | GET, POST, PATCH | Admin allowlist | Matriz de leitura/edição por empresa e papel |
| `/api/dashboard` | GET | Admin allowlist | Escopo de indicadores por papel |
| `/api/despesas` | GET, POST, PATCH | Admin allowlist | Quem registra e quem consulta despesas |
| `/api/destinos` | GET, POST, PATCH, DELETE | Admin allowlist | Administração de destinos vs. consulta operacional |
| `/api/downloads` | Handler de links privados | Admin allowlist | Autenticação + propriedade do anexo/tenant |
| `/api/empresa` | GET, PATCH | Admin allowlist | Somente administrador da empresa deve alterar; leitura a definir |
| `/api/motoristas` | GET, POST, PATCH | Admin allowlist | Separar gestão de motoristas do acesso do próprio motorista |
| `/api/pix` | GET, POST | Admin allowlist | Separar configuração/consulta de cobranças e identidade do pagador |
| `/api/qr/aprovar` | POST | Admin allowlist direta | Aprovação exige papel explicitamente autorizado e vínculo à empresa |
| `/api/rastreamento` | GET | Admin allowlist | Definir consulta autenticada do cliente por vínculo/token |
| `/api/recibos` | GET | Admin allowlist | Definir visibilidade do recibo por empresa/cliente |
| `/api/relatorios` | GET | Admin allowlist | Admin/operador autorizado por empresa |
| `/api/rotas` | GET, POST, PATCH | Admin allowlist | Operador/motorista e isolamento de rotas por empresa |
| `/api/upload` | POST | Admin allowlist | Uploader por papel, tenant, destino e propriedade do arquivo |

## Regra segura para a próxima implementação

1. Manter `getFastSession()` como verificação administrativa, sem enfraquecer a allowlist.
2. Criar uma função separada de sessão autenticada que apenas valide o token com o provedor.
3. Para cada endpoint, exigir uma autorização server-side explícita por papel **e** empresa/tenant antes de ler ou escrever dados.
4. Não trocar todas as rotas para “qualquer usuário autenticado”. Isso ampliaria acesso sem provar o vínculo à empresa.
5. Testar, com identidades sintéticas, proprietário/admin, operador, motorista, cliente, usuário de outra empresa, sessão revogada e ausência de sessão.

## Bloqueios que impedem homologação

- Não foi confirmada uma fonte canônica e autoritativa de membership/empresa/papel no backend.
- Não foi fechada a matriz de ações por papel para as 14 áreas.
- Não foram homologadas as policies RLS com JWT real do provedor.
- `FAST_ADMIN_EMAILS` ainda depende de configuração pelo proprietário no ambiente correto; nenhum valor foi definido ou alterado nesta tarefa.

## Escopo

Somente documentação de revisão em branch isolada. Nenhuma rota, policy, grant, variável, credencial, banco, dado ou ambiente foi alterado. Sem merge ou deploy.
