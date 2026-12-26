# FAST Log 4.0 — matriz preliminar de acesso

**Estado:** proposta para homologação; não implantada no Supabase.  
**Objetivo:** substituir permissões amplas do papel `anon` por identidade individual, autorização por módulo e escopo de registro, sem interromper os aplicativos atuais.

## 1. Princípios

- Autenticação identifica a pessoa; autorização decide o que ela pode fazer.
- A interface pode ocultar módulos, mas a segurança real deve ser aplicada no servidor e no banco.
- O papel `anon` não recebe acesso operacional a dados internos.
- A chave publishable/anon pode estar no cliente, mas nunca representa um usuário autorizado.
- Nenhum funcionário recebe acesso por padrão; permissões são concedidas explicitamente.
- Acesso a RH, dados bancários, documentos, fotos e financeiro é separado por finalidade.
- Acesso de cliente e motorista é limitado aos próprios registros e tarefas atribuídas.
- Ações sensíveis geram trilha de auditoria: autor, ação, entidade, ID, data, resultado e origem do dispositivo.
- Administrador não deve usar credencial compartilhada para atividades diárias; manter conta individual e trilha identificável.

## 2. Perfis propostos

| Perfil | Finalidade |
|---|---|
| Proprietário / Superadministrador | Configuração global, usuários, permissões, integrações e auditoria |
| Administrador operacional | Gestão geral da operação, cadastros, rotas e acompanhamento |
| Operação / Logística | Clientes, destinos, rotas, Rotas do Dia, fotos operacionais e rastreamento |
| Financeiro | Despesas, pagamentos, comprovantes, relatórios e DRE |
| RH | Fichas de funcionários, documentos, dependentes, benefícios e permissões trabalhistas |
| Motorista | Próprias rotas atribuídas, atualização de execução e envio de comprovantes |
| Cliente | Próprias solicitações, endereços, pagamentos, recibos e rastreamento autorizado |
| Público | Consulta mínima por código de rastreio e abertura inicial de contato/solicitação |

Os perfis são papéis funcionais. A mesma pessoa pode acumular mais de um papel, mas cada permissão deve ser explícita e auditável.

## 3. Matriz inicial por módulo

Legenda: **Total** = criar/ler/editar/excluir dentro do escopo; **Operar** = ler e atualizar estados operacionais; **Leitura** = somente leitura; **Próprio** = somente registros do próprio usuário; **Atribuído** = somente itens vinculados ao motorista; **Não** = sem acesso.

| Módulo / dado | Superadmin | Admin operacional | Operação | Financeiro | RH | Motorista | Cliente | Público |
|---|---|---|---|---|---|---|---|---|
| Dashboard geral | Total | Total | Leitura operacional | Leitura financeira | Leitura RH | Não | Não | Não |
| Clientes | Total | Total | Total | Leitura necessária | Não | Atribuído/contato mínimo | Próprio | Não |
| Destinos / lugares | Total | Total | Total | Não | Não | Atribuído | Próprio | Não |
| Rotas | Total | Total | Total | Leitura financeira | Não | Atribuído | Próprio/status | Não |
| Rotas do Dia | Total | Total | Total | Leitura de valores necessários | Não | Operar atribuídas | Próprio/status | Não |
| Fotos e comprovantes de entrega | Total auditado | Total auditado | Total operacional | Leitura quando financeiro | Não | Enviar/ver próprias | Ver próprias liberadas | Não |
| Rastreamento ao vivo | Total | Total | Leitura operacional | Não | Não | Própria localização | Própria entrega, se liberada | Não |
| Despesas operacionais | Total | Total | Criar/editar operacional | Total | Não | Não | Não | Não |
| Despesas da empresa | Total | Leitura | Não | Total | Não | Não | Não | Não |
| Pagamentos / PIX / recibos | Total | Leitura | Leitura do status | Total | Não | Não | Próprios | Não |
| DRE / relatórios financeiros | Total | Leitura autorizada | Não | Total | Não | Não | Não | Não |
| RH / funcionários | Total | Não | Não | Não | Total | Não | Não | Não |
| Documentos pessoais e bancários RH | Total auditado | Não | Não | Não | Total auditado | Não | Não | Não |
| Usuários / permissões | Total | Gerenciar acesso operacional limitado | Não | Não | Solicitar acesso RH | Não | Não | Não |
| Configurações da empresa | Total | Operacional limitado | Não | Financeiro limitado | RH limitado | Não | Não | Não |
| Integrações / tokens | Total | Não | Não | Não | Não | Não | Não | Não |
| Auditoria / logs | Total | Leitura operacional limitada | Próprias ações | Próprias ações | Próprias ações | Próprias ações | Próprias ações | Não |
| Suporte | Total | Total | Total | Total | Total | Próprio | Próprio | Abrir chamado |

A coluna de Superadmin indica autoridade administrativa, não autorização para visualizar segredos em texto puro. Tokens e credenciais devem permanecer em cofre/servidor e ser mascarados na interface.

## 4. Regras de escopo por entidade

### Clientes
- Cliente autenticado só consulta e altera o cadastro associado ao seu `auth.uid()`.
- Funcionários internos consultam apenas os campos necessários ao seu setor.
- Motorista recebe somente nome, contato mínimo e endereços das entregas atribuídas.
- CPF/CNPJ, e-mail, telefone e dados de cobrança não devem ser expostos no endpoint público de rastreio.

### Rotas e execução diária
- Operação cria e atribui rotas; alterações críticas ficam auditadas.
- Motorista só atualiza itens atribuídos a seu usuário/dispositivo autenticado.
- Cliente só vê rotas vinculadas ao seu cadastro e campos liberados.
- Código de rastreio retorna estado mínimo, sem expor contato, documentos, valores internos ou nome completo do motorista.
- Agrupamento de fotos não pode alterar nem excluir as rotas originais; manter histórico e vínculo.

### Financeiro
- Valores, pagamentos, comprovantes e dados bancários ficam restritos ao Financeiro e administradores autorizados.
- Operação vê apenas o que precisa para executar o serviço.
- Cliente consulta apenas suas próprias cobranças, pagamentos e recibos.
- Toda baixa/estorno deve registrar usuário, horário, motivo e referência externa.

### RH
- Ficha completa e documentos pessoais acessíveis somente ao RH autorizado e superadmin sob auditoria.
- Gestores recebem apenas informações necessárias à gestão de equipe, sem dados bancários ou documentos sensíveis.
- Biometria deve ter armazenamento e tratamento separados, finalidade explícita, retenção mínima e acesso altamente restrito; não replicar biometria em logs ou backups de desenvolvimento.

### Arquivos
- Buckets operacionais devem ser privados por padrão.
- Download por URL assinada, curta e emitida após autorização no servidor.
- Não confiar em caminho, nome de arquivo, ID de rota ou bucket enviados pelo navegador como prova de autorização.
- Separar comprovantes de entrega, documentos RH, anexos de cliente e arquivos de suporte em escopos próprios.

## 5. Identidade e modelo técnico recomendado

- Supabase Auth para usuários internos, clientes e motoristas, com identificação de papel/escopo validada no servidor.
- Tabelas de perfil e associação de usuário a funcionário, cliente ou motorista.
- Papéis e permissões normalizados, com grants SQL mínimos.
- RLS restritiva baseada em `auth.uid()` e relações verificadas; evitar autorização baseada apenas em metadados editáveis pelo usuário.
- Operações privilegiadas em funções server-side com validação de entrada e autorização por entidade.
- Segredos de integração exclusivamente no servidor/cofre; nunca no bundle do navegador.
- MFA para administradores e Financeiro/RH quando viável.
- Sessões revogáveis, dispositivos revogáveis e trilha de login.
- Rate limit e proteção contra enumeração em login, rastreio, solicitações, PIX e suporte.

## 6. Testes de segurança obrigatórios

Para cada tabela, endpoint, RPC e bucket:
1. Sem sessão: negar leitura/escrita interna.
2. Cliente A tentando consultar/editar Cliente B: negar.
3. Motorista A tentando consultar/editar rota atribuída ao Motorista B: negar.
4. Operação tentando ler ficha RH/documento bancário: negar.
5. RH tentando baixar tokens de integração ou alterar pagamento: negar.
6. Financeiro tentando editar execução de rota: negar, salvo permissão explícita.
7. Funcionário removido ou dispositivo revogado: bloquear novas operações.
8. URL assinada expirada ou objeto de outro escopo: negar.
9. Repetição de requisição e IDOR: não permitir acesso cruzado.
10. Ações administrativas: registrar autor, motivo e resultado.

## 7. Plano de implantação segura

1. Criar ambiente de homologação isolado, com dados sintéticos/mascarados.
2. Implementar autenticação e vínculos de identidade sem mudar as policies atuais de produção.
3. Aplicar a matriz acima em políticas novas de homologação.
4. Rodar testes automatizados positivos e negativos com usuários de cada perfil.
5. Atualizar um aplicativo por vez, mantendo compatibilidade com versões anteriores.
6. Migrar os cinco aplicativos para identidade autenticada e escopos individuais.
7. Fazer corte gradual de cada módulo, com monitoramento e rollback.
8. Só então retirar permissões anônimas e tornar privados os buckets correspondentes.

## 8. Pendências para validação funcional

- Confirmar quem será o proprietário/superadministrador e os administradores operacionais.
- Confirmar se cada motorista terá login individual Supabase Auth ou identidade federada ao cadastro de motorista.
- Confirmar se os clientes terão autenticação por e-mail/senha ou outro fluxo já existente.
- Mapear exatamente quais telas públicas devem continuar disponíveis: solicitação, rastreio, suporte e consulta de preços.
- Definir a política de retenção de fotos, documentos, biometria, logs e tombstones.

**Nenhuma policy, grant, usuário, bucket ou dado de produção foi alterado ao criar esta matriz.**


## 9. Exposição da Data API para novas tabelas

A partir da mudança de plataforma anunciada pelo Supabase para 30/10/2026, novas tabelas no schema `public` deixam de ser expostas automaticamente à Data API por padrão. Portanto, antes de homologar `fast_profiles`, `fast_permissions` e `fast_audit_logs`, verificar explicitamente a configuração de exposição da Data API do projeto e os privilégios SQL necessários. Exposição do schema, GRANT e RLS são controles distintos: habilitar a exposição não substitui GRANT mínimo nem policy restritiva.

**Não ampliar a exposição de schemas ou conceder privilégios em produção como parte desta etapa documental.** Confirmar primeiro em projeto de homologação e aplicar apenas o conjunto mínimo necessário.

Referência oficial: https://supabase.com/changelog?types=breaking-change
