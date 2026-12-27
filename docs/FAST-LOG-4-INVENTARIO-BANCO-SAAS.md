# FAST Log 4.0 — inventário read-only do banco para SaaS

**Projeto consultado:** Supabase fastservicos (yhxuplhohhetzloxvgku), PostgreSQL 17.6.  
**Consulta:** catálogo de tabelas/colunas/FKs, contagens aproximadas e políticas pg_policies; leitura somente.  
**Não foi executado:** INSERT, UPDATE, DELETE, DDL, alteração de RLS, Storage, Auth ou configuração.

> As contagens são o retrato retornado pelo inventário, não um compromisso de contagem transacional. Devem ser repetidas em backup/homologação antes de qualquer migração.

## 1. Inventário operacional identificado

| Tabela | Linhas indicadas | Observação para tenant |
|---|---:|---|
| rotas | 1.530 | Principal entidade operacional; sem tenant_id; relação lógica em sequencias_itens |
| sequencias_itens | 1.241 | Itens de rota; sem tenant_id; rota_id sem FK declarada |
| despesas | 255 | Financeiro; sem tenant_id |
| clientes | 201 | Dados JSONB + colunas geradas; sem tenant_id |
| destinos | 694 | Cadastro reutilizável; sem tenant_id |
| motoristas | 0 | JSONB; sem tenant_id |
| rh | 0 | JSONB; sem tenant_id |
| despesas_empresa | 0 | JSONB; sem tenant_id |
| funcionarios | 0 | Cadastro de equipe; UUID |
| usuarios_permissoes | 0 | FK para funcionarios |
| biometria | 0 | FK para funcionarios; dados sensíveis |
| motorista_acessos | 0 | Credenciais próprias (salt/hash); SELECT público para anon e authenticated |
| motorista_fotos | 0 | Upload de motorista; exige escopo por empresa e motorista |
| rastreamento | 0 | SELECT/INSERT/UPDATE público nas policies consultadas |
| fast_eventos | 0 | Eventos e trilha operacional |
| fast_apagados | 1.515 | Tombstones; indispensável preservar para sincronização |
| fotos_drive | 2.846 | Referências de arquivos no Drive |
| google_drive_tokens | 1 | Token OAuth por user_id; segredo, não expor a outro tenant |
| dados_empresa | 0 | Perfil/configuração da empresa, candidato a dados por tenant |
| fast_config | 1 | Configuração global/admin atual; classificar chaves antes de separar |
| fast_usuarios_autorizados | 1 | Lista de autorização interna atual |
| suporte_admins | 1 | Administração interna |
| suporte_conteudo | 1 | Conteúdo de suporte, pode ser global |
| suporte_chamados | 1 | Chamados com FK para mensagens |
| suporte_mensagens | 1 | Mensagens dos chamados |
| solicitacoes | 8 | Solicitações públicas/de clientes; user_id e relação lógica com rotas |
| cadastros_clientes | 1 | Cadastro e aprovação de cliente, user_id |
| pagamentos_clientes | 0 | Pagamentos associados a user_id/cliente |
| pagamento_config | 1 | Configuração de recebimento atual; não reutilizar para cobrança SaaS |
| pix_cobrancas | 0 | Cobranças PIX; usuário e rotas |
| precos_publicos | 560 | Tabela de preço; decidir se global ou por empresa |
| dispositivos | 17 | Registro de dispositivo e telemetria; contém campos de localização/IP |

O projeto contém outros objetos fora desta lista de tabelas públicas. O inventário não substitui busca no código por todos os consumidores, RPCs, triggers, buckets e integrações.

## 2. Classificação inicial — precisa de validação funcional

### Prováveis dados de tenant
rotas, sequencias_itens, despesas, clientes, destinos, motoristas, rh, despesas_empresa, funcionarios, usuarios_permissoes, biometria, motorista_acessos, motorista_fotos, rastreamento, fast_eventos, fast_apagados, fotos_drive, dados_empresa, google_drive_tokens, pagamento_config, precos_publicos.

### Prováveis estruturas globais/plataforma ou cliente externo
fast_usuarios_autorizados, suporte_admins, suporte_conteudo, suporte_chamados, suporte_mensagens, solicitacoes, cadastros_clientes, pagamentos_clientes, pix_cobrancas, dispositivos, fast_config.

Essa classificação é hipótese de arquitetura, não instrução para aplicar tenant_id. Chamados podem ser globais da plataforma ou pertencer ao tenant conforme a origem; pagamentos de cliente e cobrança de assinatura SaaS são domínios distintos.

## 3. Relações e dependências observadas

- sequencias_itens.rota_id aponta logicamente para rotas.id, mas não foi listada FK formal.
- funcionarios é referenciada por biometria.funcionario_id e usuarios_permissoes.funcionario_id.
- suporte_mensagens.chamado_id referencia suporte_chamados.id.
- google_drive_tokens.user_id referencia auth.users.id.
- solicitacoes.rota_id, cadastros_clientes.cliente_id, motorista_fotos.motorista_id, rastreamento.motorista_id e fast_eventos.rota_id/item_id precisam de reconciliação adicional.
- fast_apagados guarda tabela e ID como texto; o escopo tenant deve ser recuperável sem perder tombstones antigos.

## 4. Alertas de segurança relevantes para o SaaS

As policies lidas no banco atual incluem permissões amplas que não podem ser copiadas para um SaaS multiempresa:

- clientes: policy anon_write_clientes com ALL e true; policies de leitura pública.
- despesas: policy anon_write_despesas com ALL e true; leitura pública.
- rotas: policy anon_write_rotas com ALL e true; leitura pública.
- motoristas: gravação e leitura pública.
- sequencias_itens: leitura e atualização pública; exclusão via regra autenticada.
- motorista_acessos: leitura para anon e authenticated sobre registros que incluem salt/hash.
- rastreamento: leitura, inserção e atualização liberadas para anon/authenticated nas policies observadas.
- motorista_fotos e fast_eventos: inserção pública.
- dispositivos: policies usam auth.role(), padrão que deve ser revisto; usar target role TO authenticated e predicate explícito de autorização.

RLS habilitado não significa que a tabela esteja isolada: policies permissivas são combinadas por OR. Uma policy ampla com true pode neutralizar o objetivo de outra policy restritiva. Este achado exige correção planejada e testes, mas não foi alterado nesta inspeção.

## 5. Funções privilegiadas que precisam de revisão

Foram identificadas funções SECURITY DEFINER incluindo:

- fast_autorizado(), fast_eh_admin(), fast_cliente_nome()
- cliente_atualizar_dados(...), cliente_lugares()
- fast_registrar_apagado()
- rastrear(...)
- suporte_abrir(...), suporte_enviar(...), suporte_lidas(...), suporte_meus(...)

Cada uma precisa de revisão de search_path, validação de identidade, autorização por tenant, grants de EXECUTE e necessidade real de privilégios elevados. Não alterar funções privilegiadas sem analisar seu corpo e todos os chamadores.

## 6. Próximas tarefas de engenharia

1. Buscar no repositório cada tabela/RPC e classificar consumidores como operação interna, cliente externo, global ou SaaS.
2. Ler definições completas de views, triggers, policies e funções privilegiadas, incluindo grants.
3. Mapear buckets e caminhos de arquivo com suas referências no banco e no Google Drive.
4. Desenhar tenant_id e estratégia de backfill para cada tabela candidata, começando por entidades principais e relações.
5. Preparar projeto/branch de homologação com dados sintéticos de duas empresas.
6. Testar RLS negativa para SELECT/INSERT/UPDATE/DELETE, RPC, Storage, Realtime, relatórios, sincronização offline e tombstones.
7. Somente depois de evidências e backup restaurável, preparar proposta de migração produtiva separada.

## 7. Limites

Este documento registra apenas metadados e políticas consultadas. Não contém dados pessoais de linhas, tokens ou hashes. Nenhuma alteração foi aplicada ao Supabase. Não usar este inventário como autorização para alterar produção.


## 8. Matriz de titularidade e autorização por entidade — revisão 27/12/2026

**Natureza:** classificação técnica preliminar baseada no inventário read-only e nos contratos de código já documentados. Não é definição de titularidade legal, não prova que os registros atuais pertencem a uma única empresa e não autoriza backfill, DDL ou alteração de RLS.

### 8.1 Entidades operacionais e vínculo candidato

| Entidade | Módulo(s) | Titularidade/escopo candidato | Relações confirmadas ou lógicas | Operações-alvo (sempre server-side) | Pendência que impede backfill |
|---|---|---|---|---|---|
| `rotas` | FAST, ROTAS DO DIA, CLIENTE | Tenant operador da entrega; cliente vê somente rotas vinculadas ao próprio cadastro | `sequencias_itens.rota_id` é relação lógica; solicitações também podem referenciar rota | Operação: view/create/update/assign/complete/cancel; financeiro: leitura mínima; cliente: view/status; motorista: somente atribuídas | Identificar titular de cada rota histórica, cliente associado, origem/importação e referências órfãs |
| `sequencias_itens` | ROTAS DO DIA, MOTORISTA, CLIENTE | Mesmo tenant da rota-pai; escopo de motorista por atribuição e cliente por vínculo | `rota_id` para `rotas.id` sem FK formal; `motorista_id`; eventos/fotos por item | Operação: view/reorder/update/complete; motorista: view/update de transições permitidas em item atribuído; cliente: status/campos liberados | Resolver itens sem rota, atribuições antigas e dados de sequência sem correspondência |
| `despesas` | DESPESAS, FAST | Tenant que registrou a despesa; visibilidade financeira separada | Relação com rota/funcionário precisa ser confirmada no schema e no código por coluna | Financeiro: view/create/update/approve/reconcile; operação: somente campos mínimos se necessário | Confirmar campos de autor, centro de custo, empresa/cartão e vínculos de rota; não inferir tenant pelo usuário atual |
| `clientes` | CLIENTE, FAST, ROTAS DO DIA | Cadastro do cliente dentro do tenant operador; não confundir com identidade de login do portal | `cadastros_clientes.cliente_id` é vínculo; destinos/lugares podem ser reutilizados | Operação: view/create/update/merge; cliente: próprio cadastro/campos autorizados; motorista: contato mínimo de entrega | Reconciliar duplicidades, clientes compartilhados entre operações e cadastros sem Auth |
| `destinos` | CLIENTE, ROTAS DO DIA, FAST | Pode ser catálogo do tenant ou catálogo compartilhado controlado; ainda não decidido | Usado por clientes/rotas; exclusões geram tombstones; sem relação tenant formal confirmada | Operação: view/create/update/merge; cliente: lugares liberados; motorista: somente destino atribuído | Definir se destino é privado por empresa, global ou compartilhável; preservar normalização e precedência |
| `motoristas` | MOTORISTA, FAST | Cadastro de motorista vinculado a tenant por associação explícita; motorista Auth é identidade separada | `motorista_acessos.motorista_id`, `motorista_fotos.motorista_id`, `rastreamento.motorista_id`, `sequencias_itens.motorista_id` | Admin autorizado: review/approve/update; motorista: próprio perfil permitido; operação: dados mínimos para atribuição | Tabela usa `dados jsonb`; confirmar Auth user, duplicidades, registros no fallback legado e status de aprovação |
| `motorista_acessos` | MOTORISTA | Credencial/identidade operacional legada; não deve ser fonte de autenticação no novo app | `motorista_id` bigint; `employee_id` é text e não deve ser presumido igual a `funcionarios.id` UUID | Nenhuma leitura direta pelo cliente; autenticação nova via Supabase Auth; migração por redefinição/fluxo validado | Contém `salt/hash`; SELECT público foi identificado. Não copiar hashes/salts nem expor registros |
| `motorista_fotos` | MOTORISTA, ROTAS DO DIA | Tenant da atribuição/entrega; acesso do motorista limitado ao próprio item | `motorista_id`, `item_id`, `data_seq`; relação de item precisa de reconciliação | Motorista: upload de foto própria atribuída; operação: leitura/validação; exclusão/retificação auditadas | Resolver fotos órfãs, ownership, bucket/caminhos, fila offline e exclusões |
| `rastreamento` | MOTORISTA, ROTAS DO DIA, CLIENTE | Tenant do motorista/entrega; cliente recebe somente posição/estado autorizados | `motorista_id`; sem FK/tenant confirmado no inventário | Motorista: write_own_location; operação: view operacional; cliente: public_track mínimo e condicionado | Confirmar retenção, finalidade, consentimento, vínculo Auth-motorista e regras de visibilidade |
| `motoristas` e `funcionarios` | FAST, RH, MOTORISTA | São cadastros diferentes: motorista operacional e funcionário interno não podem ser fundidos | `funcionarios.id` UUID; `motoristas.id` bigint; perfil draft mantém FKs distintas | RH/admin: gerir funcionário; admin operacional: gerir vínculo de motorista; motorista: próprio perfil | Validar quando uma pessoa exerce ambos os papéis e qual vínculo representa cada conta |
| `funcionarios` | FAST, RH | Tenant empregador; acesso por RH e gestores com campos mínimos | `usuarios_permissoes.funcionario_id` e `biometria.funcionario_id` FK UUID | RH: view/create/update/archive; gestores: leitura mínima; demais: negar | Confirmar dados históricos, vínculos Auth e regras de desligamento |
| `rh` | RH | Tenant empregador; coleção JSON separada do cadastro `funcionarios` | Não presumir equivalência com `funcionarios`; estrutura JSON exige inspeção de chaves | RH: view/create/update/archive; exportação sensível separada | Tabela estava vazia no snapshot; confirmar semântica e consumidores antes de qualquer migração |
| `biometria` | RH, FAST | Tenant empregador + funcionário; categoria altamente restrita | FK `funcionario_id -> funcionarios.id` | RH autorizado: operações estritamente necessárias; sem acesso geral/admin automático | Definir finalidade, base legal, retenção, descarte e proteção; não copiar biometria para fixtures |
| `despesas_empresa` | DESPESAS, FINANCEIRO | Tenant que mantém a despesa corporativa | JSON em `dados`; relações internas ainda não confirmadas | Financeiro: view/create/update/approve; outros: negar ou leitura agregada explicitamente concedida | Vazia no snapshot; inspecionar estrutura JSON e vínculo de centro de custo/autor |
| `dados_empresa` | FAST, CONFIGURAÇÕES | Um registro de perfil por tenant, após normalização | Não assumir que registro global atual corresponde a tenant novo | Owner/admin: view/update de campos não secretos; segredos sempre no cofre | Separar dados cadastrais de credenciais e integrações; identificar consumidores globais |
| `fast_eventos` | FAST, ROTAS DO DIA, MOTORISTA | Tenant da entidade referenciada; eventos de plataforma separados | `rota_id`, `item_id`, `motorista_id` e JSON; inserção pública atual não é prova de autoria | Escrita somente por endpoint autorizado; leitura por escopo e finalidade; auditoria imutável | Resolver eventos órfãos e autoria histórica; classificar evento de sistema versus evento de usuário |
| `fast_apagados` | FAST, ROTAS DO DIA, sincronização | Mesmo tenant da entidade apagada; tombstone legado precisa continuar reconciliável | Armazena tabela e ID como texto; triggers de exclusão geram tombstones | Consumidores sincronizam tombstones; somente serviço confiável cria; sem exclusão física prematura | Recuperar tenant via entidade/relacionamento histórico; tombstones órfãos ficam em quarentena, não recebem tenant presumido |
| `fotos_drive` | ROTAS DO DIA, FAST | Tenant da rota/cliente proprietário do arquivo | Relação com Drive/rota por referências; confirmar colunas e paths | Operação: upload/read/manage dentro do escopo; cliente: somente fotos liberadas | Mapear duplicatas, IDs Drive, paths, órfãos e vínculo com Storage antes de mover |
| `google_drive_tokens` | Integrações | Token OAuth pertencente a usuário de integração e tenant autorizado; nunca compartilhado entre tenants | FK `user_id -> auth.users.id` | Backend apenas: conectar/renovar/revogar; nunca devolver token ao navegador | Identificar proprietário, escopos OAuth, pasta raiz e rotação; segredo não pode entrar em logs |
| `solicitacoes` | CLIENTE, FAST | Cliente autenticado que abriu a solicitação e tenant operador quando convertida em rota | `user_id`; `rota_id` lógico | Cliente: criar/ver próprias; operação: triagem/atualização; público: somente formulário limitado | Distinguir solicitação pré-tenant de ordem operacional e reconciliar conversão para rota |
| `cadastros_clientes` | CLIENTE | Identidade Auth do cliente; vínculo explícito com cadastro `clientes` | `user_id -> auth.users.id`; `cliente_id` bigint | Cliente: próprio cadastro; operação: aprovação/leitura mínima; admin: gestão auditada | Confirmar se um cliente pode pertencer a mais de um tenant e como resolver cadastro duplicado |
| `pagamentos_clientes` | CLIENTE, FINANCEIRO | Pagamento do cliente/serviço no tenant operador; cliente vê apenas seus próprios pagamentos | `user_id`; campos de cliente/rotas e comprovante | Cliente: create/view own; financeiro: reconcile/approve; operação: status mínimo | Separar pagamento de serviço do cliente de assinatura SaaS; reconciliar recibos e rotas |
| `pix_cobrancas` | CLIENTE, FINANCEIRO | Cobrança de serviço vinculada a cliente/tenant; não confundir com cobrança de assinatura SaaS | Usuário e rotas conforme schema; confirmar FKs | Cliente: view/pay own; financeiro: create/reconcile; plataforma: não reutilizar sem novo contrato | Confirmar provedor, chave externa, idempotência e estados; snapshot sem linhas não significa descartável |
| `precos_publicos` | CLIENTE, FAST | Decisão pendente: tabela pública da plataforma ou tabela de preço por tenant | Sem vínculo tenant confirmado | Público/cliente: leitura apenas de preços publicados; owner: gestão conforme escopo | Definir preço global versus preço comercial individual por empresa e histórico de vigência |
| `pagamento_config` | FINANCEIRO, CLIENTE | Configuração de recebimento do tenant, se for por empresa; nunca deve virar configuração de cobrança SaaS automaticamente | Registro atual único; referências precisam ser mapeadas | Financeiro/owner: gestão; cliente: leitura de instruções públicas minimizadas | Separar chaves de recebimento, segredos e configuração pública; identificar dono do registro atual |
| `fast_config` | FAST, PLATAFORMA | Mistura potencial de configuração global e configuração operacional; precisa ser dividida por domínio | Registro único atual; JSON/chaves a classificar | Plataforma: configurações globais; tenant owner: somente preferências próprias | Inspecionar cada chave e consumidor; não copiar o registro inteiro para cada tenant |
| `fast_usuarios_autorizados` | PLATAFORMA, FAST | Lista interna de autorização/compatibilidade legada; não presumir que seja cadastro de motorista | Registro único/coleção legada; fallback de motorista citado no código precisa ser reconciliado | Acesso somente de backend/plataforma; sem leitura pública | Distinguir lista administrativa, fallback de cadastro e identidade Auth; migrar sem sobrescrever JSON |
| `suporte_admins`, `suporte_conteudo` | SUPORTE/PLATAFORMA | Administração e conteúdo global da plataforma, salvo contrato de suporte por tenant | Chamados/mensagens têm relações próprias | Suporte: conteúdo global; admin suporte: gerir; sem acesso operacional implícito | Definir segregação de operadores de suporte e acesso excepcional auditado |
| `suporte_chamados`, `suporte_mensagens` | SUPORTE, CLIENTE | Chamado de usuário/tenant; acesso do cliente ao próprio chamado; suporte por necessidade e auditoria | `suporte_mensagens.chamado_id -> suporte_chamados.id` | Cliente: abrir/ver/reply own; suporte: responder sob auditoria | Identificar origem, chave de posse, dados sensíveis e retenção; preservar fluxos públicos existentes |
| `dispositivos` | FAST, SEGURANÇA | Tenant/usuário proprietário do dispositivo; telemetria minimizada | Campos de dispositivo, IP/localização conforme inventário; vínculos precisam confirmação | Usuário/admin: ver/revogar próprios dispositivos; plataforma: segurança restrita | Mapear IDs de instalação, sessões e localização; não expor telemetria a outros tenants |

### 8.2 Regras de autorização por operação

| Ação | Regra obrigatória |
|---|---|
| `view` | Exigir sessão válida, tenant ativo, membership ativa, grant do módulo e filtro de titularidade/atribuição no servidor |
| `create` | Derivar tenant e autor da sessão/contexto; ignorar `tenant_id`, `user_id`, autor ou proprietário fornecidos como autoridade pelo navegador |
| `update` | Revalidar tenant, membership, grant e vínculo do registro; validar transição de estado e campos editáveis |
| `delete` | Negar por padrão; preferir exclusão lógica/tombstone onde o contrato legado exigir; exigir permissão específica e auditoria |
| `manage` | Reservar a owner/admin autorizado; mudanças de membership, permissões, integrações e aprovação exigem backend e trilha de auditoria |
| `export` | Permissão separada; limitar campos, escopo e volume; registrar autor, finalidade e resultado |
| `upload/download` | Validar tenant + entidade + atribuição + tipo/tamanho; bucket privado; URL assinada curta emitida após autorização |
| `public_track` | Expor somente estado mínimo via código opaco/rate-limited; nunca listar rotas ou retornar dados pessoais/financeiros |

### 8.3 Mapeamento inicial dos cinco papéis legados

Os papéis legados continuam distintos: `administrador`, `financeiro`, `atendimento`, `entregador` e `motorista`. As sete áreas observadas (`inicio`, `logistica`, `financeiro`, `cadastros`, `equipe`, `rh`, `analises`) são permissões de navegação/UX, não grants de linha nem prova de autorização API.

| Papel legado | Leitura inicial mapeada | Escrita/mutações no FAST Log 4.0 |
|---|---|---|
| administrador | Áreas padrão legadas, após vínculo e tenant validados | Não conceder CRUD automaticamente; grants explícitos por módulo/ação |
| financeiro | Início, Financeiro, Análises | Ações financeiras específicas só após validação e grant |
| atendimento | Início, Logística, Cadastros | Operações de atendimento específicas; sem acesso automático a RH/financeiro |
| entregador | Início, Logística | Escopo de entrega atribuído; não fundir com motorista |
| motorista | Início, Logística | Apenas itens atribuídos e transições operacionais autorizadas |

### 8.4 Decisões bloqueadas e critérios para prosseguir

1. Não existe evidência suficiente para atribuir automaticamente todos os dados legados a um único tenant.
2. Registros órfãos, destinos compartilhados, tombstones e eventos sem entidade resolvida devem ficar em fila de reconciliação, sem backfill presumido.
3. `motorista_acessos` não pode ser copiada para o novo perfil; hashes/salts não devem ser expostos nem usados como sessão.
4. Dados de RH/biometria, localização, comprovantes, tokens OAuth e pagamentos exigem classificação e retenção próprias.
5. A autorização por papel, módulo/ação e linha é composta: nenhuma dessas camadas substitui as demais.
6. A matriz só poderá virar SQL/RLS após schema isolado, dados sintéticos A/B, testes positivos/negativos e revisão dos consumidores legados.
7. As permissões padrão por papel no SQL draft continuam somente leitura; CRUD permanece sem concessão padrão.

### 8.5 Próxima etapa técnica

- Transformar esta matriz em testes de contrato com fixtures sintéticas, cobrindo titularidade resolvida, vínculo ausente, entidade órfã, membership suspensa, tentativa IDOR e ações sem grant.
- Para cada tabela, validar as colunas reais e todas as relações/FKs antes de propor a coluna tenant ou uma tabela de associação.
- Somente depois preparar um plano de backfill por entidade com contagens, relatório de órfãos, checksum quando aplicável e rollback verificável.

**Limite desta revisão:** documentação e análise estática/read-only. Nenhuma migration, consulta de escrita, alteração de RLS, Storage, Auth, segredo, merge ou deploy de produção foi executado.


## 9. Testes de contrato de isolamento — 27/12/2026

Foi criado `nextapp/tests/tenant-isolation.test.mjs` com fixtures sintéticas independentes do Supabase real. Os cenários cobrem:
- tentativa IDOR de trocar o tenant solicitado para uma empresa sem membership;
- membership pertencente a outro tenant;
- papel administrador sem grant explícito de escrita;
- grant limitado a módulo e ação, sem herança para outras operações;
- membership suspensa mesmo diante de tenant ativo e papel privilegiado.

**Limite importante:** estes testes validam o contrato puro de contexto e grants. Ainda não demonstram isolamento de linhas em tabelas operacionais, RLS real, Storage, RPC, Realtime ou autorização de endpoints de negócio. As páginas operacionais atuais continuam bloqueadas para integração multiempresa até receberem resolução de tenant, grant e filtro de titularidade no servidor, com testes de integração em ambiente isolado.


## 10. Evidência de consumidores legados — Motorista e Portal Cliente (27/12/2026)

Leitura dos arquivos da branch `fast-log-4/migration-foundation` confirmou os seguintes contratos de implementação. A análise foi somente leitura; nenhum endpoint ou dado foi alterado.

### 10.1 Autenticação legada do Motorista

Arquivos confirmados:
- `motorista.html`
- `app-motorista/index.html`
- `linux/src/renderer/motorista.html`

Nos três arquivos, o navegador consulta diretamente `motorista_acessos?select=*&username=eq.<usuário>`, recebe o registro e calcula localmente o hash da senha usando `salt`, comparando com `hash`. A sessão operacional resultante é montada no cliente com `id`, `username`, nome e `motorista_id`, e pode ser persistida no armazenamento local.

Consequências para a migração:
1. Não replicar esse mecanismo no FAST Log 4.0 nem expor `salt`/`hash` em endpoint novo.
2. Não tratar a sessão local legada como identidade autenticada do Supabase Auth.
3. Inventariar todos os consumidores e versões distribuídas antes de restringir a tabela legada; uma mudança prematura pode interromper instalações antigas.
4. Migrar a identidade para autenticação validada no servidor, com vínculo explícito entre usuário Auth, motorista e tenant; prever redefinição de credencial e revogação de sessões.
5. A tabela legada estava vazia no snapshot de 25/12/2026, mas isso não elimina o risco de exposição futura nem prova que instalações externas não dependam dela.

### 10.2 Portal Cliente — preços e pagamento

Arquivo confirmado: `app-cliente/index.html`.

O portal lê `precos_publicos` para apresentar destino/valor ao cliente e consulta `pagamento_config` para compor instruções de pagamento. Esses dados não devem ser agrupados automaticamente com cobrança de assinatura SaaS.

Decisões pendentes:
- Definir se `precos_publicos` é catálogo global da plataforma, catálogo de cada empresa ou catálogo com vigência por tenant.
- Definir se `pagamento_config` pertence à empresa operadora e quais campos podem ser exibidos publicamente; chaves, tokens e credenciais devem ficar exclusivamente no servidor/cofre.
- Manter separados pagamentos de entregas/serviços do cliente e pagamentos de assinatura da plataforma.
- Validar vínculo do cliente e autorização no servidor antes de disponibilizar histórico, comprovantes ou valores individualizados.

### 10.3 Gate para a próxima implementação

A próxima etapa segura não é habilitar CRUD nem trocar as policies em produção. É criar um contrato de autenticação do motorista e uma matriz de leitura do Portal Cliente com fixtures sintéticas, cobrindo usuário sem vínculo, vínculo revogado, tenant suspenso, motorista não atribuído, cliente de outra empresa e tentativa de acesso a recibos alheios. Só depois desses testes e da homologação RLS/Storage deve ser selecionado o primeiro endpoint operacional.
