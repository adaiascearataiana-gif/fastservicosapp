# FAST Log 4.0 — revisão técnica da aplicação Next.js em produção

**Código analisado:** branch `arena/55ce0da7-fastservicosapp`, commit de produção `28bd93a680ccf52295217d41a754359cd9d781f6`.  
**Banco de referência:** projeto Supabase `yhxuplhohhetzloxvgku`.  
**Escopo:** leitura de código; nenhum endpoint foi chamado para gravar dados e nenhuma alteração foi feita no deployment.

## 1. Resumo executivo

A aplicação Next.js tem uma tela de login e funcionalidades de CRUD, mas os arquivos auditados não demonstram uma cadeia de autorização de ponta a ponta. O cookie criado no login não é validado pelos endpoints de API examinados, e as funções de escrita chamam o PostgREST com a chave pública/anon. Isso significa que esconder a chave no servidor não protege as operações se os endpoints não exigirem uma sessão válida e autorização por recurso.

A aplicação também mistura dados reais com dados de demonstração em cenários de tabela vazia ou erro de conexão. Essa estratégia é inadequada para produção logística/financeira: falha de conexão deve ser apresentada como falha, não como lista fictícia.

**Classificação:** não aprovar este deployment como substituto operacional integral até corrigir os itens P0/P1 e passar pelos testes de homologação.

## 2. Achados prioritários

### P0 — endpoints sem validação de sessão visível

Arquivos examinados:
- `nextapp/src/app/api/rotas/route.ts`
- `nextapp/src/app/api/clientes/route.ts`
- `nextapp/src/app/api/despesas/route.ts`
- `nextapp/src/app/api/motoristas/route.ts`

Os handlers GET/POST/PATCH examinados não chamam `cookies()`, não verificam o cookie `fast_token`, não validam o JWT e não verificam permissões do usuário antes de ler/gravar. As operações POST/PATCH encaminham dados ao Supabase por funções que usam a chave `anon`.

O login em `nextapp/src/app/login/page.tsx` grava `fast_token` como HttpOnly, mas a existência do cookie, sozinha, não protege rotas de API. É necessário validar o token em cada endpoint/serviço server-side e autorizar a ação no escopo correto.

**Correção exigida:** helper server-side único para obter sessão, validar token com Supabase Auth, carregar perfil e verificar permissão por módulo/registro. Todos os handlers internos devem falhar fechados (401/403) quando não houver sessão ou permissão. Rotas públicas permitidas devem ser separadas e documentadas.

### P0 — escrita com identidade anon

Em `nextapp/src/lib/supabase.ts`, `supabaseInsert`, `supabaseUpdate` e `supabaseDelete` usam `LEGACY_ANON` no cabeçalho Authorization. A função não repassa o token do usuário autenticado.

Isso elimina a identidade individual do autor da operação na camada de dados. Com as policies/grants abertos já encontrados no banco, a aplicação não tem isolamento confiável por usuário.

**Correção exigida:** passar o token do usuário validado em cada operação e aplicar RLS restritiva; ou executar operações privilegiadas no servidor com validação de autorização explícita por operação. Nunca usar service-role no navegador.

### P0 — fallback de demonstração em produção

Em `nextapp/src/lib/fetchData.ts`, `fetchRotas`, `fetchDespesas`, `fetchClientes` e `fetchMotoristas` retornam `sample*` quando a consulta falha ou a tabela retorna zero registros.

Consequências:
- erro de conexão pode parecer um sistema carregado normalmente;
- tabelas legitimamente vazias exibem registros fictícios;
- usuário pode tentar editar dados que não existem;
- dashboards podem misturar registros reais e de demonstração.

**Correção exigida:** remover fallback automático em produção. Retornar estados explícitos `loading`, `empty`, `error`, `unauthorized` e `success`. Dados de demonstração só podem ser carregados em ambiente explicitamente identificado como demo, com banner persistente e banco separado.

### P1 — paginação incompleta

`supabaseGet` busca coleções sem paginação nem Range. O PostgREST/Supabase limita resultados por requisição conforme a configuração do projeto (frequentemente 1.000). O banco possui 1.517 rotas e 1.228 itens em `sequencias_itens`.

Consequências:
- dashboards e relatórios podem somar apenas uma parte dos dados;
- listas podem omitir registros antigos;
- reconciliação e exportação podem ser incompletas.

**Correção exigida:** implementar paginação por Range/offset ou cursor com ordenação estável; para totais, usar consultas agregadas no servidor/banco. Testar acima do limite configurado e validar contagem total.

### P1 — falsa confirmação de atualização

`supabaseUpdate` usa `Prefer: return=representation`, mas retorna `linhas[0] ?? linha`. Se a API responder sem linhas atualizadas, a função retorna o objeto enviado como se fosse o resultado persistido.

Consequência: a interface pode informar sucesso mesmo sem confirmação de alteração no banco, especialmente quando RLS impede a atualização ou o ID não existe.

**Correção exigida:** exigir exatamente uma linha retornada (ou confirmação equivalente); se nenhuma linha for retornada, lançar erro explícito e não atualizar a interface como salva. O DELETE também deve confirmar a operação e registrar o resultado.

### P1 — upload aponta para bucket inexistente

`nextapp/src/app/api/upload/route.ts` grava em `storage/v1/object/public/documentos` e retorna URL pública. A consulta de `storage.buckets` do projeto atual encontrou apenas `rotas-fotos` e `suporte`; não encontrou bucket `documentos`.

Consequência provável: upload falha por bucket inexistente. Mesmo que o bucket seja criado, o modelo de URL pública é inadequado para documentos privados de cliente, motorista e RH.

**Correção exigida:** decidir a classificação dos arquivos, usar buckets apropriados e privados, validar sessão/permissão, limitar tamanho e MIME, gerar nome seguro e entregar URL assinada curta. Não criar bucket em produção sem desenho e aprovação da política de acesso.

### P1 — payload de despesas inclui coluna inexistente

A rota `POST /api/despesas` inclui `documentos` no objeto enviado à tabela `despesas`. O schema real consultado não possui coluna `documentos`; possui `id`, `descricao`, `local`, `categoria`, `data`, `valor`, `updated_at`, `forma_pgto` e `nome_cartao`.

Consequência: o PostgREST pode rejeitar o INSERT por coluna desconhecida.

**Correção exigida:** armazenar anexos em tabela própria de metadados ou JSONB previsto no schema; não enviar chaves que não existem na tabela.

### P1 — atualização de cadastro substitui o JSON inteiro

O PATCH de clientes e motoristas reconstrói `dados` com subconjunto dos campos, em vez de mesclar os campos enviados com o JSON atual. Isso pode apagar campos legados não presentes no formulário simplificado.

No cadastro de clientes, campos como endereço estruturado/CEP, dados de cadastro e outros metadados podem ser perdidos. No cadastro de motoristas, a forma simplificada não contempla todos os campos legados como RG, CNH, categoria/validade, RNTRC, Renavam, veículo e dados complementares.

**Correção exigida:** PATCH parcial real, preservando campos desconhecidos; carregar o objeto atual, aplicar somente as chaves alteradas e salvar com controle de versão. A migração deve usar um schema versionado e conversor reversível.

### P1 — totais e dashboards com dados incompletos

A função `totais` usa limite fixo de 20.000; listas de pendências usam limite 1.000. O fluxo de dashboard usa `supabaseGet` sem paginação e calcula valores no servidor a partir do array recebido. Os resultados não devem ser tratados como totais oficiais sem paginação/agregação.

**Correção exigida:** criar funções de agregação e filtros no banco; devolver total de registros, soma e agrupamentos calculados sobre o conjunto completo.

## 3. Riscos adicionais a verificar

- Os endpoints de API precisam de validação de origem/CSRF para operações baseadas em cookies.
- Validar limites de tamanho do body e rate limiting em upload e endpoints públicos.
- Validar esquema dos dados com Zod ou equivalente antes de gravar.
- Impedir que campos como `id`, `status`, `valor`, `motorista_id` e `documentos` sejam controlados sem permissão pelo cliente.
- Não devolver detalhes internos do erro Supabase diretamente ao navegador.
- Rever logs para impedir tokens, documentos e dados pessoais.
- Implementar auditoria de quem alterou valores, status, pagamentos e cadastros.

## 4. Plano de correção ordenado

1. Criar helper de sessão e autorização server-side.
2. Proteger todos os handlers internos e separar rotas públicas.
3. Remover escrita anônima; propagar identidade individual e aplicar RLS.
4. Remover fallback de dados fictícios em produção.
5. Corrigir paginação e agregações.
6. Corrigir confirmação de persistência e semântica de DELETE.
7. Corrigir payloads de despesas e PATCH parcial de clientes/motoristas.
8. Redesenhar upload com buckets privados e URLs assinadas.
9. Criar testes automatizados de autorização, CRUD, concorrência e recuperação após falha.
10. Rodar homologação contra cópia mascarada, nunca contra dados reais de produção.

## 5. Testes de aceite obrigatórios

- Sem login: GET interno retorna 401; POST/PATCH/DELETE não altera dados.
- Usuário autenticado sem permissão: 403.
- Usuário autorizado: operação grava e a leitura seguinte confirma o mesmo valor.
- ID inexistente ou bloqueado por RLS: erro explícito, nunca falso sucesso.
- Banco vazio: estado vazio real, sem dados de demonstração.
- Banco indisponível: estado de erro claro, sem dados de demonstração.
- 1.517+ rotas e 1.228+ itens: lista, paginação e totais reconciliados.
- PATCH parcial: campos não enviados permanecem intactos.
- Upload: somente arquivo autorizado; URL assinada expira e acesso cruzado é negado.
- Falha no meio de operação: interface informa falha e permite repetição idempotente.

## 6. Estado

- [x] Código de login, API routes, camada Supabase e fetchData revisados.
- [x] Schema real confrontado com payloads do código.
- [ ] Correções implementadas em branch de desenvolvimento.
- [ ] Testes automatizados adicionados.
- [ ] Build e TypeScript aprovados.
- [ ] Homologação concluída.
- [ ] Produção liberada após aprovação.

**Nenhuma correção de código ou dado foi aplicada neste documento; ele registra defeitos verificáveis no código auditado e a ordem segura para corrigi-los.**


## 7. Achados adicionais confirmados ao confrontar os INSERTs com o schema

### P0 — criação de registros sem ID obrigatório

As tabelas físicas `rotas`, `clientes`, `motoristas` e `despesas` têm PK `id bigint NOT NULL` sem `column_default`/identity/sequence associada no schema consultado. Os handlers POST examinados enviam:
- Rotas: data, cliente, origem, destino, pagamento, status, execução e valor — sem `id`.
- Clientes: nome, telefone e JSON `dados` — sem `id` no nível da linha.
- Motoristas: JSON `dados` — sem `id` no nível da linha.
- Despesas: descrição, local, categoria, data, valor, forma de pagamento, cartão e documentos — sem `id`.

Como o ID dentro de `dados` é apenas conteúdo JSON e não preenche a coluna PK, esses INSERTs são incompatíveis com o schema físico atual e devem falhar por violação de NOT NULL, salvo se houver mecanismo externo não encontrado na tabela/trigger auditada.

**Correção exigida:** reutilizar o gerador de IDs legado comprovado ou projetar uma geração centralizada e segura em homologação. Não alterar PKs nem adicionar defaults em produção sem verificar todos os consumidores, IDs existentes e colisões.

### P1 — sessão sem renovação

A função `entrarSupabase` recebe `access_token` e `expires_in`, mas o tipo de resposta e o cookie armazenam somente o token de acesso; o `refresh_token` não é persistido nem renovado. O cookie expira após o prazo derivado de `expires_in`.

**Correção exigida:** implementar sessão server-side com renovação segura e revogação, guardar refresh token protegido (HttpOnly/servidor), tratar rotação e logout, e nunca expor refresh token ao JavaScript do navegador.

### Confirmação do estado do código

Esses achados decorrem da comparação direta dos handlers POST e da função de escrita com o schema físico consultado. Não foi enviada nenhuma requisição POST/PATCH/DELETE ao Supabase para testar em produção.


## 8. Inventário completo das rotas API identificadas

A listagem do diretório `nextapp/src/app/api` na branch analisada encontrou 12 endpoints:

| Endpoint | Método observado | Conteúdo |
|---|---|---|
| `/api/clientes` | GET, POST, PATCH | Cadastro de clientes |
| `/api/dashboard` | GET | Indicadores, rotas, despesas e clientes |
| `/api/despesas` | GET, POST, PATCH | Despesas operacionais |
| `/api/destinos` | GET | Destinos |
| `/api/empresa` | GET | Dados cadastrais da empresa |
| `/api/motoristas` | GET, POST, PATCH | Cadastro de motoristas |
| `/api/pix` | GET | Cobranças PIX |
| `/api/rastreamento` | GET | Posições de rastreamento |
| `/api/recibos` | GET | Recibos/pagamentos de clientes |
| `/api/relatorios` | GET | Relatórios e totais |
| `/api/rotas` | GET, POST | Rotas |
| `/api/upload` | POST | Upload de arquivos |

Os GETs de dashboard, destinos, empresa, PIX, rastreamento, recibos e relatórios também não apresentam verificação de sessão nos handlers examinados. Os GETs de clientes, despesas, motoristas e rotas tampouco fazem essa verificação.

**Risco:** dados internos e financeiros podem ser retornados por endpoints sem autenticação de usuário na camada Next.js. O endpoint `/api/rastreamento` não deve retornar a coleção completa de posições a qualquer visitante; o acesso público deve usar somente a função de rastreio por código, com resposta mínima.

A correção deve ser transversal: classificar cada endpoint como interno ou público; proteger todos os internos por sessão/permissão; transformar endpoints públicos em operações de escopo mínimo e rate-limited. Não basta proteger somente páginas ou o menu visual.


## 9. Correções preventivas já feitas na branch de migração

As alterações abaixo estão na branch isolada e não foram promovidas para produção:

1. O login do painel agora consulta a RPC `fast_autorizado()` com o token recém-autenticado. Se o Supabase não confirmar autorização, o cookie de sessão não é criado; a tela apresenta mensagem específica para conta não autorizada.
2. A listagem de pendências agora percorre páginas de até 1.000 registros, em vez de parar silenciosamente no primeiro lote.
3. Foi criado um rascunho aditivo de fundação de perfis/permissões/auditoria, com gestão de perfil reservada ao owner e sem INSERT de auditoria direto pelo usuário autenticado.
4. Foi adicionada a matriz preliminar de acesso por papel e módulo.

### Limitações que continuam abertas

- Os endpoints da versão completa da branch arena ainda precisam de validação de sessão e autorização individual por handler; a correção do login, sozinha, não protege endpoints que não validam o cookie.
- A camada de leitura deste painel ainda possui agregações com limite de 20.000; substituir por agregação no banco ou paginação integral antes de tratar os totais como definitivos.
- Renovação de sessão por refresh token ainda não está implementada.
- A fundação SQL continua sendo rascunho não aplicado.
- A tentativa de preview Vercel para esta branch foi cancelada pelo mecanismo de Ignored Build Step do projeto; não há build validado desta revisão. Nenhum deployment de produção foi criado.

### Critério antes de liberar

Não marcar esta revisão como pronta para produção até validar build, TypeScript, testes de login autorizado/não autorizado, endpoints, paginação, sessão expirada, e integração real com o Supabase em homologação.


## 10. Integridade dos totais e validação contínua

- A função `totais()` deixou de limitar a leitura a 20.000 rotas: agora percorre páginas de 1.000 e soma todos os registros filtrados.
- A soma de despesas deixou de depender de um único lote de 20.000: agora percorre as páginas completas, mantendo a listagem visual paginada em 30 linhas.
- A lista de pendências também percorre páginas completas de 1.000 registros.
- Foi criado `.github/workflows/fastlog-next-ci.yml` para executar TypeScript, ESLint e build do Next.js em pushes da branch FAST Log e pull requests que alterem `nextapp/`.

### Validação ainda pendente

O workflow foi criado, mas ainda não há execução confirmada para este commit. Não declarar build aprovado até que GitHub Actions apresente sucesso nas três etapas. Paginação por offset é uma correção de integridade imediata; para volumes muito maiores ou alterações simultâneas, a arquitetura definitiva deve migrar para cursor/keyset pagination ou agregações SQL/RPC com snapshot consistente.


## 11. Fluxo de entrada e consistência de paginação

- A rota raiz `/` agora encaminha para `/login` sem sessão e para `/relatorio` quando há cookie de sessão.
- Metadados e tela de entrada passam a exibir a marca FAST Log.
- A rota `/sair` já existia e remove o cookie HttpOnly antes de retornar ao login.
- As somas de rotas e despesas agora usam ordenação estável por ID durante a paginação por offset, reduzindo risco de duplicar/pular linhas entre lotes.

O cookie contém access token HttpOnly, SameSite=Lax e Secure em produção. A sessão não possui renovação automática de refresh token nesta revisão; quando expirar, o usuário deverá entrar novamente. Implementar refresh seguro continua sendo tarefa pendente e exige testar rotação/reutilização de refresh token.


## 12. Verificação adicional da branch de migração (25/12/2026)

Arquivos conferidos diretamente na branch `fast-log-4/migration-foundation`:
- `nextapp/src/app/relatorio/page.tsx`
- `nextapp/src/app/pendentes/page.tsx`
- `nextapp/src/app/despesas/page.tsx`
- `nextapp/src/app/clientes/page.tsx`
- `nextapp/src/app/login/page.tsx`
- `nextapp/src/lib/supabase.ts`

### O que está confirmado nesta versão do painel

1. As quatro páginas de leitura consultam o cookie HttpOnly `fast_token` no servidor e redirecionam para `/login` quando ele não existe.
2. As consultas REST enviam o token do usuário no cabeçalho Bearer; respostas 401/403 geram `NaoAutorizado`, e as páginas redirecionam para o login.
3. O login autentica por e-mail/senha e exige retorno booleano verdadeiro da RPC `fast_autorizado()` antes de criar o cookie.
4. O painel consultado é somente leitura: os arquivos verificados não implementam operações de escrita.
5. Paginação das listas é de 30 registros; somas e pendências percorrem lotes de até 1.000 registros com ordenação estável por ID.

### Limites que permanecem

- A presença do cookie é verificada nas páginas, mas não há validação local explícita de assinatura/claims do JWT. A validade do token é verificada pelo Supabase quando as consultas REST são executadas.
- Não há renovação de sessão com refresh token nesta versão. O usuário precisará entrar novamente quando o access token expirar.
- A função de autorização `fast_autorizado()` é uma dependência de configuração do projeto: sua existência, definição, grants e comportamento precisam ser testados em homologação antes da liberação.
- As verificações das páginas do painel não protegem automaticamente eventuais endpoints da aplicação legada ou outros deployments. Cada superfície deve ser auditada separadamente.
- A listagem de pendências agrega todos os registros em memória do servidor; monitorar volume e migrar para paginação visual/consulta incremental caso cresça significativamente.

### CI

O workflow `.github/workflows/fastlog-next-ci.yml` está presente na branch e declara etapas de instalação, TypeScript, ESLint e build. A consulta de execuções associadas ao commit anteriormente registrado não retornou runs; portanto, **nenhuma aprovação de CI/build está confirmada**. A validação continua pendente.

### Próximo gate técnico

Antes de ampliar o painel ou iniciar escrita de dados:
1. obter uma execução real e verde do CI;
2. testar login autorizado, conta não autorizada, token expirado e RPC indisponível em homologação;
3. implementar renovação segura de sessão com rotação de refresh token;
4. documentar a separação entre painel read-only e APIs operacionais legadas;
5. reconciliar contagens e amostras de dados com o legado antes de qualquer migração de escrita.

Esta seção registra inspeção estática de código e estado do GitHub. Nenhuma consulta de escrita foi feita ao Supabase, nenhum dado foi alterado e nenhum deployment foi promovido.


## 13. Tratamento de erros no painel (25/12/2026)

Nas páginas de relatório, pendências, despesas e clientes, as mensagens de falha deixaram de interpolar diretamente `Error.message` na interface. O usuário passa a receber uma orientação genérica, sem detalhes internos da resposta REST/Supabase.

- [x] Ajustar as quatro páginas do painel read-only.
- [x] Conferir por leitura no GitHub que as quatro mensagens genéricas estão presentes.
- [ ] Executar lint, TypeScript e build no CI.
- [ ] Validar comportamento de erro e logs em homologação.

A alteração reduz exposição acidental de detalhes internos ao navegador, mas não substitui observabilidade server-side. Não foram acrescentados logs com dados pessoais ou tokens. A validação foi estática; não declarar testes/build aprovados até haver execução verde do workflow.


## 14. Revisão do rascunho RLS e divergência com main (25/12/2026)

Foi comparado o commit de `main` `21fa70d1c41c6df68010932bfd7c0a8c36f252cd` com a branch de migração. O commit de `main` introduziu uma versão alternativa do arquivo SQL de fundação, enquanto a branch continha uma revisão posterior com provisionamento de owner.

Na revisão estática da versão da branch foi identificado um erro de sintaxe: a função `fast_is_owner()` usava delimitadores de corpo SQL com um único cifrão (`$`), em vez de delimitadores dollar-quoted válidos (`$$`). O arquivo foi corrigido na branch.

A revisão preserva as salvaguardas mais restritivas da branch:
- somente owner pode administrar perfis;
- administradores podem gerir permissões, sem poder promover a si mesmos a owner por política de perfil;
- clientes autenticados recebem somente SELECT nas tabelas de perfis, permissões e auditoria;
- não há INSERT direto de auditoria pelo cliente autenticado;
- o primeiro owner deve ser provisionado por processo administrativo seguro fora do cadastro público;
- nenhuma tabela operacional legada ou política existente é alterada por este rascunho.

**Importante:** o arquivo continua sendo apenas um rascunho. Não foi executado, aplicado ou validado contra PostgreSQL/Supabase. Antes de homologar, revisar também ownership das funções SECURITY DEFINER, grants efetivos, comportamento de RLS e fluxo administrativo server-side.

### Estado desta revisão
- [x] Comparar o commit divergente de `main` com a branch.
- [x] Corrigir delimitadores SQL da função `fast_is_owner()`.
- [x] Manter provisionamento de owner restrito e sem INSERT direto de auditoria.
- [ ] Validar sintaxe e políticas em banco descartável/homologação.
- [ ] Executar testes RLS com owner, admin, operador e usuário desativado.
- [ ] Reconciliar formalmente a ancestralidade da branch com `main`.
- [ ] CI, TypeScript, lint e build continuam sem execução verde confirmada.

Nenhuma alteração foi feita no Supabase, em produção ou no deployment. A atualização foi limitada ao arquivo de rascunho e a esta documentação na branch isolada.


## 15. Revogação da sessão no logout (25/12/2026)

O fluxo de saída foi reforçado na branch de migração:

- `revogarSessaoSupabase(token)` chama o endpoint de logout do Supabase Auth usando o access token da sessão.
- A chamada usa `cache: no-store` e timeout de cinco segundos para não prender indefinidamente a navegação.
- O handler `/sair` tenta revogar a sessão remota e remove o cookie HttpOnly local mesmo quando a API de Auth falha ou está indisponível.
- A função não registra token nem devolve detalhes da resposta de Auth ao navegador.

### Limites e validação pendente

- A revogação remota é best-effort: se o Supabase estiver indisponível, o cookie local ainda é removido, mas não se pode afirmar que a sessão remota foi revogada.
- O logout continua exposto como GET por compatibilidade com o link atual do painel. Uma evolução posterior deve migrar para POST e avaliar proteção CSRF/origin, evitando logout forçado por navegação de terceiros.
- Não há refresh token nesta implementação; renovação e rotação de sessão continuam pendentes.
- Validar em homologação: logout com token válido, token expirado, sessão já revogada, Supabase indisponível e timeout.

- [x] Implementar tentativa de revogação remota com limite de tempo.
- [x] Garantir remoção local do cookie independentemente do resultado remoto.
- [ ] Testar os cenários de logout em homologação.
- [ ] Executar CI, TypeScript, lint e build.

Nenhuma sessão real foi revogada nesta alteração; trata-se apenas de código na branch isolada. Nenhum dado ou configuração de produção foi alterado.


## 16. Execução manual do pipeline de validação (25/12/2026)

O workflow `.github/workflows/fastlog-next-ci.yml` recebeu o gatilho `workflow_dispatch`, mantendo os gatilhos automáticos de push na branch FAST Log e pull requests com alterações em `nextapp/`.

Isso permite solicitar manualmente TypeScript, ESLint e build pela aba Actions do GitHub, caso o evento automático não gere execução. A alteração não executa o workflow por si só e não representa aprovação de build.

- [x] Adicionar gatilho manual sem remover os gatilhos existentes.
- [ ] Executar manualmente no GitHub Actions.
- [ ] Confirmar sucesso de TypeScript, lint e build.
- [ ] Corrigir eventuais falhas antes de homologar.

A consulta de execuções do commit anterior continuou sem retornar runs. A validação permanece pendente.


## 17. Logout por POST e validação de origem (25/12/2026)

O encerramento da sessão deixou de usar navegação GET:

- O menu agora envia um formulário POST para `/sair`, mantendo os mesmos destinos e a aparência do item de menu.
- O Route Handler aceita POST e exige cabeçalho `Origin` exatamente igual à origem da URL recebida pela aplicação. Requisições sem Origin ou com origem diferente recebem HTTP 403 antes de qualquer revogação ou remoção de cookie.
- Após a validação, o servidor tenta revogar a sessão no Supabase com timeout e remove o cookie local; em seguida responde com redirecionamento HTTP 303 para `/login`.
- O botão preserva foco visível por teclado e o estilo visual do menu.

### Limites e validação pendente

- A checagem de Origin é uma defesa adicional para o POST, não substitui uma política CSRF abrangente para futuras operações que alterem dados.
- O comportamento depende de a infraestrutura encaminhar corretamente a URL/origem pública ao Next.js. Validar atrás do proxy/Vercel em homologação.
- Confirmar que formulários do navegador enviam Origin no ambiente real e testar origem ausente, mesma origem, origem externa, token válido e falha/timeout do Supabase.
- O logout remoto continua best-effort; a limpeza local é independente do resultado remoto.

- [x] Remover logout por GET e usar POST.
- [x] Rejeitar origem ausente ou diferente antes de alterar a sessão.
- [x] Preservar apresentação e acessibilidade básica do controle no menu.
- [ ] Executar testes automatizados e CI.
- [ ] Validar os cenários em homologação, inclusive atrás do proxy.

Alterações limitadas à branch de migração. Nenhuma sessão real, dado, configuração Supabase ou deployment foi alterado.


## 18. Limites de tempo e mensagens de autenticação (25/12/2026)

As duas chamadas de rede do login passaram a ter timeout de dez segundos: autenticação por e-mail/senha e verificação de autorização pela RPC `fast_autorizado`. Isso evita manter a requisição do formulário aberta indefinidamente quando o serviço não responde.

A interface de login não exibe mais o código HTTP retornado pelo Supabase na URL ou na mensagem de erro. Falhas de serviço apresentam orientação genérica, sem expor detalhes internos da infraestrutura. O cookie de acesso também passou a usar o tempo restante informado pelo provedor, descontando a margem de segurança de 60 segundos sem impor um mínimo que possa ultrapassar a expiração real do JWT.

- [x] Definir timeout de 10 segundos nas duas chamadas de autenticação.
- [x] Remover o código HTTP dos parâmetros de erro e da mensagem exibida.
- [x] Ajustar a duração máxima do cookie ao tempo de expiração do access token.
- [ ] Testar timeout, credenciais inválidas, conta não autorizada e indisponibilidade da RPC.
- [ ] Executar TypeScript, lint e build no CI.

Validação realizada por leitura estática dos arquivos no GitHub. Nenhum login real foi realizado e não há CI/build aprovado por esta alteração. Nenhuma configuração ou dado de produção foi alterado.


## 19. Correção do logout legado e limites de paginação (25/12/2026)

A revisão das páginas encontrou um link antigo de logout por GET dentro do formulário de filtros do relatório. Como o endpoint passou a aceitar somente POST, esse link poderia responder com método não permitido. O link obsoleto foi removido; o botão POST do menu permanece como ponto único de saída.

Também foi centralizada a normalização dos parâmetros de paginação usados em relatório, despesas e clientes:

- valores não numéricos ou infinitos retornam à página 1;
- valores fracionários são truncados;
- páginas menores que 1 são normalizadas para 1;
- o número da página é limitado a 100.000, evitando offsets arbitrariamente grandes derivados de parâmetros manipulados na URL.

- [x] Remover o link GET obsoleto do relatório.
- [x] Centralizar a validação de página.
- [x] Aplicar a validação nas três telas paginadas.
- [ ] Executar testes de URL com valores ausentes, negativos, fracionários, não numéricos e extremos.
- [ ] Executar TypeScript, lint e build no CI.

Validação estática por leitura dos arquivos no GitHub; não houve execução local nem CI verde confirmada. Nenhum dado, banco ou deployment foi alterado.


## 20. Timeouts de consulta e testes de regressão (25/12/2026)

As chamadas REST de leitura do Supabase agora têm timeout de 15 segundos, além dos limites de 10 segundos já definidos para autenticação e autorização. Isso cobre relatório, totais, pendências, despesas e clientes e impede que uma consulta de leitura fique aguardando indefinidamente.

A validação de datas de despesas passou a conferir o calendário real, não apenas o formato textual ISO: dias inexistentes, meses fora do intervalo e anos bissextos inválidos são rejeitados. A normalização da paginação também é aplicada dentro das funções de consulta, como defesa adicional além da validação nas páginas.

Foi criada uma suíte pequena com o test runner nativo do Node para os validadores de paginação e data. O comando `npm test` foi incluído no workflow, entre TypeScript e lint.

- [x] Definir timeout de 15 segundos nas cinco chamadas REST de leitura.
- [x] Aplicar limite de paginação também na camada de consulta.
- [x] Validar datas ISO pelo calendário real.
- [x] Adicionar testes para entradas inválidas, limites e datas bissextas.
- [x] Incluir `npm test` no CI.
- [ ] Confirmar compatibilidade do runner com a versão efetiva do Node do GitHub Actions.
- [ ] Executar o workflow e corrigir eventuais falhas de TypeScript, testes, lint ou build.

Validação por leitura estática no GitHub. O ambiente desta execução não rodou `npm ci`, `npm test`, TypeScript, lint ou build; portanto, os testes estão escritos, mas ainda não há resultado de execução. Nenhum dado, banco, segredo ou deployment foi alterado.


## 21. Correção do primeiro bloqueio de TypeScript (25/12/2026)

A primeira execução do workflow com testes automatizados instalou as dependências corretamente, mas parou na verificação TypeScript antes de executar testes, lint e build. O erro identificado foi `TS2304: Cannot find name 'LayoutProps'` em `src/app/layout.tsx`.

O layout raiz usava `LayoutProps<"/">` sem que esse tipo global estivesse disponível no ambiente de compilação. A tipagem foi substituída por `ReactNode` importado explicitamente de React, mantendo o contrato normal do layout Next.js.

- [x] Identificar erro real nos logs do GitHub Actions.
- [x] Corrigir tipagem do layout raiz sem alterar sua estrutura.
- [ ] Confirmar novo resultado do TypeScript.
- [ ] Executar e validar testes, lint e build após a correção.

A correção foi enviada à branch isolada; nenhuma alteração em produção, deployment ou banco.


## 22. Compatibilidade com Cache Components e limpeza do lint (25/12/2026)

Após corrigir a tipagem do layout, a execução #36 confirmou:
- TypeScript: aprovado.
- Testes: 5 aprovados, 0 falhas.
- ESLint: executou sem erros, mas apontou um parâmetro genérico não utilizado em `get<T>`.
- Build: compilou o código, mas falhou durante prerender da rota `/`.

A causa da falha de build foi o acesso a `cookies()` diretamente na página inicial enquanto `cacheComponents` está habilitado. O redirecionamento foi isolado em um componente assíncrono e envolvido por `Suspense`, com fallback visual curto, seguindo o padrão exigido pelo Next.js para APIs dinâmicas durante prerenderização. O genérico não utilizado também foi removido para eliminar o aviso de lint.

- [x] Corrigir acesso dinâmico na rota inicial com Suspense.
- [x] Remover aviso de tipo genérico não utilizado.
- [ ] Reexecutar TypeScript, testes, lint e build após as duas correções.


A segunda execução (#38) isolou mais um detalhe de tipagem no componente assíncrono do redirecionamento: o helper que apenas chamava `redirect()` era inferido como `Promise<void>`, incompatível com o tipo de componente React. Foi acrescentado retorno nulo após o redirecionamento (caminho inalcançável em execução normal), para explicitar o tipo React válido. A terceira execução (#39) está verificando a correção e o build completo.


## 23. CI verde após correções (25/12/2026)

A execução #39 do workflow `FAST Log 4 - Next.js CI` concluiu com sucesso no commit `c53369085f9d31f85bfdeb6d5791308ad92d1c6e`.

- [x] `npm ci` — sucesso.
- [x] `npx tsc --noEmit` — sucesso.
- [x] `npm test` — 5 testes aprovados, 0 falhas.
- [x] `npm run lint` — sucesso, sem erros.
- [x] `npm run build` — sucesso; Next.js compilou e gerou as páginas sem falha de prerender.

Execução: https://github.com/adaiascearataiana-gif/fastservicosapp/actions/runs/51858380851

Esta aprovação se refere ao código da branch isolada no commit indicado. Não é aprovação de produção, não valida credenciais reais, RLS, fluxos de escrita, integração com Drive/Brevo/WhatsApp, nem homologação de dados. A branch permanece 79 commits à frente e 1 atrás de `main`, com histórico divergente; PR #17 continua aberto. Não houve merge, alteração de banco ou deployment.


## 24. Revalidação de identidade e autorização nas páginas protegidas (25/12/2026)

Foi adicionada a função `validarAcessoSupabase(token)` em `nextapp/src/lib/supabase.ts`. Em cada acesso às páginas de Relatório, Pendentes, Despesas e Clientes, o servidor agora:

1. Consulta `/auth/v1/user` para confirmar que o access token ainda representa uma sessão válida.
2. Executa novamente `/rest/v1/rpc/fast_autorizado` com o token do usuário.
3. Redireciona para o login quando a sessão expirou, a conta perdeu autorização ou o serviço não permite validar a identidade.
4. Usa timeout de 10 segundos e não expõe mensagens internas do Supabase ao usuário.

A verificação é adicional à proteção de dados do próprio Supabase/RLS; não substitui políticas por tabela, validação de permissões por módulo ou proteção das APIs legadas. O fluxo ainda depende da RPC `fast_autorizado()` estar corretamente implantada e homologada no projeto conectado.

- [x] Revalidar usuário no Supabase Auth nas quatro páginas protegidas.
- [x] Revalidar autorização FAST antes de carregar os dados.
- [ ] Confirmar TypeScript, testes, lint e build no GitHub Actions após estes commits.
- [ ] Homologar sessão expirada, usuário removido da lista FAST e RPC indisponível com contas de teste.
- [ ] Implementar matriz de permissões por aplicativo/módulo após validar o modelo real de usuários e vínculos.

As alterações foram feitas somente na branch `fast-log-4/migration-foundation`. Nenhuma política RLS, tabela, registro, segredo, produção ou deployment foi alterado. A consulta ao histórico de Actions ainda não retornou uma execução associada ao commit mais recente; portanto, esta etapa não está marcada como testada.


## 25. Testes automatizados da autorização e reconciliação pendente (25/12/2026)

Foram acrescentados três testes de unidade para a nova validação de acesso:

- sessão válida: confirma chamada ao Supabase Auth e à RPC de autorização, com bearer token;
- sessão expirada/inválida: rejeita antes de consultar permissões;
- usuário sem autorização FAST: rejeita mesmo quando o token Auth é válido.

O arquivo de testes agora contém oito casos no total. **Ainda não há resultado de execução para esta revisão**: a consulta de execuções do GitHub Actions não retornou run associado aos commits mais recentes, e o status combinado do último commit mostra somente o check Vercel. A execução CI #39 aprovada anteriormente é de um commit anterior e não valida estas alterações novas.

Também foi confirmado que a branch de migração está 87 commits à frente e 1 atrás de `main`. O commit pendente de `main` altera o rascunho SQL de permissões administrativas e auditoria. A branch de migração mantém a variante mais restritiva (gestão de perfis pelo owner e sem INSERT direto de auditoria), por isso não foi feita sincronização automática nem merge: essa divergência exige revisão explícita antes de reconciliar PR #17.

- [x] Criar testes para os três resultados de autorização.
- [x] Identificar a origem do único commit de divergência em `main`.
- [ ] Obter execução CI verde no commit atualizado.
- [ ] Revisar e reconciliar o SQL de permissões com o modelo operacional aprovado.
- [ ] Revisar o PR e só então solicitar autorização para merge.

Nenhuma alteração no banco, RLS, dados, produção ou deployment foi realizada nesta etapa.


## 26. Tratamento correto de falhas transitórias na validação (25/12/2026)

A validação de sessão foi refinada para não transformar indisponibilidade de rede ou erro 5xx da RPC em logout indevido. Agora:

- token rejeitado pelo Supabase Auth (401/403): sessão não autorizada;
- RPC FAST retornando `false`: conta sem autorização;
- timeout, falha de rede, resposta inválida ou erro de serviço: erro temporário de validação, mantendo o usuário fora dos dados e exibindo a mensagem genérica de falha da página, sem tratar a conta como revogada.

Foram adicionados mais dois testes automatizados para garantir essa distinção. O arquivo agora contém dez casos, mas continuam pendentes de execução no GitHub Actions; não há aprovação CI para os commits atuais.

## 24. Validação de datas nos filtros de rotas

- A consulta de rotas aceitava qualquer texto no formato `AAAA-MM-DD`, inclusive datas impossíveis como `2026-02-30`.
- O filtro foi alinhado à validação de calendário real já usada no módulo de despesas, por meio de `dataOk()`.
- `filtroQuery()` foi exportada para permitir teste unitário sem acessar o Supabase.
- Novo teste garante que datas impossíveis sejam ignoradas e datas válidas continuem sendo aplicadas.
- Commits desta sequência: `6ad66396`, `1fa57476` e `00fe2f77`.
- A suíte agora contém 15 testes.
- Ainda não há execução CI confirmada para o head `00fe2f77b4d840f8da7a7451d4bf77e5d7e8752e`; não declarar validação verde até o workflow concluir.
- Nenhum dado, schema, policy, bucket ou configuração de produção foi alterado.



## 25. Resposta 403 na autorização e CI do head atual

- A primeira versão da correção também classificou RPC 403 como não autorizado; essa decisão foi revisada e substituída na seção 26 após conferir a semântica oficial do Supabase.
- Foi adicionado teste automatizado específico para RPC 403.
- O commit `aab8a237e8cf18f554751940634677ddcce79cfb` e a execução #54 validaram a versão intermediária; não validam a revisão posterior da seção 26.
- Execução: https://github.com/adaiascearataiana-gif/fastservicosapp/actions/runs/51862683250
- A aprovação vale para o código isolado desta branch. Não representa homologação de credenciais reais, RLS, gravações, integrações externas ou migração de dados.


## 26. Tratamento correto de HTTP 403 no Supabase

A semântica oficial diferencia credencial inválida de privilégio insuficiente:

- Auth documenta 403 como resposta rara quando um recurso/funcionalidade não está disponível ou uma pré-condição não foi atendida; não deve ser automaticamente tratado como sessão expirada.
- PostgREST pode responder 403 por privilégio insuficiente (por exemplo, SQLSTATE 42501 para um usuário autenticado). Isso pode indicar GRANT, policy ou configuração incorreta, e não necessariamente uma sessão revogada.
- A aplicação agora converte **401** em `NaoAutorizado`. Respostas **403** de Auth ou do RPC `fast_autorizado()` permanecem como `FalhaValidacaoAcesso`, preservando a sessão e mostrando falha de validação, sem redirecionar automaticamente ao login.
- Testes adicionados para confirmar que 403 no Auth e no RPC não são confundidos com sessão revogada. A suíte agora contém 17 testes.
- Referências oficiais: https://supabase.com/docs/guides/auth/debugging/error-codes e https://supabase.com/docs/guides/api/rest/postgrest-error-codes
- GitHub Actions #65 validou o commit de código `665f30dd7501f92651456bfc58ab7fadc1fde1a2`: TypeScript, 17 testes, ESLint e build concluídos com sucesso. Execução: https://github.com/adaiascearataiana-gif/fastservicosapp/actions/runs/51863165410
- A execução #61 falhou no teste que identificou o caminho Auth 403 restante; a correção foi aplicada e validada com sucesso em #65. A execução #66, disparada pela atualização documental, também concluiu TypeScript, 17 testes, ESLint e build com sucesso. Execução: https://github.com/adaiascearataiana-gif/fastservicosapp/actions/runs/51863170097.
- Nenhuma configuração, policy ou dado do Supabase foi alterado.


## 27. Situação da prévia Vercel

- O projeto Vercel vinculado ao repositório é `fastlog` (projeto `prj_JMFfYrB7oie4b6IHqxiaNSVlRI0c`).
- As implantações recentes listadas para a branch `fast-log-4/migration-foundation` aparecem como `CANCELED`; não há URL de prévia READY confirmada para o commit de código `665f30dd7501f92651456bfc58ab7fadc1fde1a2`.
- Não foi iniciada implantação manual. Nenhum ambiente de produção foi promovido ou alterado.
- A validação CI verde não substitui a verificação visual/funcional em prévia. Manter a prévia Vercel como pendência até existir uma implantação READY e ser testada com variáveis de Preview apropriadas.


## 28. Matriz de papéis legados e validador de permissões por módulo

- O rascunho SQL agora mantém `legacy_role` em `fast_profiles` e cria `fast_role_permissions`, sem fundir os papéis `entregador` e `motorista`.
- A matriz inicial concede somente `view` nas sete áreas legadas. Não há grants padrão de escrita.
- `fast_permissions` funciona como override por usuário e módulo/ação; um override explícito (inclusive `false`) prevalece sobre a permissão padrão do papel. Sem regra correspondente, o acesso é negado.
- O catálogo de papéis tem RLS e não recebe permissões de INSERT/UPDATE/DELETE para o cliente autenticado.
- Foi criado o helper server-side `validarPermissaoSupabase(token, modulo, acao)`, tipado para os sete módulos e ação `view`. Ele distingue sessão inválida (401), permissão negada (RPC false) e falha de serviço/configuração (403/5xx/rede).
- O helper ainda **não está ligado às páginas**. A autorização geral existente continua em vigor até que o RPC e o SQL sejam aplicados e homologados em ambiente isolado.
- A suíte ganhou sete verificações relacionadas ao contrato SQL e ao helper; total: 24 testes. GitHub Actions #81 aprovou o commit `156ee9af753c2429cf334cd4c57756c5bbffb3aa`: instalação, TypeScript, 24 testes, ESLint e build concluídos com sucesso. Execução: https://github.com/adaiascearataiana-gif/fastservicosapp/actions/runs/51868874650. A execução #82 foi cancelada por uma execução posterior concorrente; não representa falha de código.
- O SQL é rascunho não aplicado; nenhuma alteração no Supabase foi realizada.


## 29. HTTP 403 nas consultas PostgREST

- A revisão identificou que as funções de leitura de rotas, pendentes, despesas e clientes ainda classificavam HTTP 403 como sessão expirada.
- Corrigido: HTTP 401 continua gerando `NaoAutorizado`; HTTP 403 agora gera `FalhaValidacaoAcesso`, mantendo a sessão e apresentando falha de consulta/configuração.
- Foram acrescentados dois testes cobrindo 401 e 403 nas consultas de dados. A suíte passa a conter 26 testes.
- GitHub Actions #88 aprovou o commit `1f82c5c72be2d98f8520847b5aff4177f2cda69b`: instalação, TypeScript, 26 testes, ESLint e build concluídos com sucesso. Execução: https://github.com/adaiascearataiana-gif/fastservicosapp/actions/runs/51868988643.
- Nenhuma configuração ou policy do Supabase foi alterada.


## 30. Renovação server-side da sessão Supabase

- O login agora exige que o Supabase Auth devolva `access_token`, `refresh_token` e `expires_in`; resposta incompleta não cria uma sessão parcial.
- `fast_refresh` é armazenado em cookie `HttpOnly`, `SameSite=Lax`, `Secure` em produção e `Path=/`, separado do cookie de acesso.
- `fast_expira_em` registra a expiração absoluta para que o proxy não renove em toda navegação.
- `src/proxy.ts` protege as páginas de relatório, pendências, despesas e clientes. Quando o token está próximo de expirar, chama `renovarSessaoSupabase` no servidor e grava os tokens rotacionados nos cookies.
- Refresh inválido (HTTP 400/401) encerra os cookies e redireciona ao login. Falhas temporárias (rede/5xx) não apagam a sessão.
- Logout tenta revogar a sessão usando o access token e limpa os três cookies, mesmo se a revogação remota falhar.
- A função de renovação exige o novo `refresh_token` retornado pelo Auth; não reutiliza silenciosamente o token antigo quando a rotação não veio.

### Testes e limites

O arquivo `nextapp/tests/refresh.test.mjs` cobre sucesso com rotação, refresh revogado, falha temporária e resposta incompleta. Esses testes unitários não substituem teste de integração com projeto Supabase isolado, especialmente para confirmar as regras de reutilização/rotação de refresh tokens configuradas no projeto.

A renovação foi adicionada à branch, mas ainda depende da execução CI e de validação end-to-end em prévia. Sessões antigas sem cookie `fast_refresh` permanecem compatíveis até que o access token expire; depois disso será necessário entrar novamente. Nenhuma configuração ou sessão de produção foi alterada.


## 31. Inventário real do Supabase e vínculos de identidade

Foi feita uma consulta somente leitura ao projeto ativo `fastservicos` (PostgreSQL 17.6.1.165). O inventário confirma as tabelas e contagens documentadas em `docs/FAST-LOG-4-SUPABASE-INVENTARIO.md`.

Confirmações relevantes:
- `funcionarios.id` é UUID; `usuarios_permissoes.funcionario_id` também é UUID e já possui FK para `funcionarios.id`.
- `motoristas.id` e `clientes.id` são bigint; `rh` é uma coleção separada, com `id bigint` e `dados jsonb`.
- `usuarios_permissoes` existia, com colunas `modulo`, `permissao` e `ativo`, mas tinha zero linhas no snapshot consultado.
- `rotas`, `despesas`, `sequencias_itens`, `clientes` e `destinos` tinham registros; `motoristas`, `rh`, `despesas_empresa` e `funcionarios` estavam vazias naquele momento.
- RLS estava habilitado nas tabelas operacionais e de identidade listadas.

Com os tipos confirmados, o rascunho SQL agora declara FKs opcionais de `fast_profiles` para `funcionarios`, `motoristas` e `clientes`, todas com `ON DELETE SET NULL`. A alteração permanece apenas no arquivo de rascunho; não foi aplicada.

O Security Advisor também apontou 8 funções `SECURITY DEFINER` executáveis por `anon`, 11 executáveis por `authenticated`, 9 funções com `search_path` mutável e proteção de senha vazada desativada. Não foram feitas revogações: cada função precisa ser mapeada para seu uso legítimo (suporte, rastreamento, cliente, sincronização e administração) antes de restringir acesso.

**Limite:** este inventário é uma fotografia somente leitura. A tabela `usuarios_permissoes` vazia não permite deduzir valores de permissão válidos; é necessário mapear o código legado e o vínculo entre Auth e funcionário antes da conversão para `fast_permissions`.
