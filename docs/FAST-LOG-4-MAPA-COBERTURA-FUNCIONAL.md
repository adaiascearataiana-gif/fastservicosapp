# FAST Log 4.0 — mapa de cobertura funcional da nova aplicação

Atualizado em 2026-12-25. Este documento compara a fundação Next.js `nextapp` com os aplicativos legados e com o protótipo `meu-app`. O objetivo é impedir que uma tela de demonstração seja confundida com uma migração funcional.

## Estado confirmado de `nextapp`

| Área | Rota atual | Estado | Limite conhecido |
|---|---|---|---|
| Entrada FAST | `/`, `/login` | Parcial | Redirecionamento e autenticação; não é ainda um painel operacional completo. |
| Relatório / rotas | `/relatorio` | Leitura | Lista paginada, filtros e totais; sem criação/edição/conclusão. |
| Rotas pendentes | `/pendentes` | Leitura | Consulta todas as páginas; sem atribuição, CHEGUEI, fotos ou conclusão. |
| Despesas | `/despesas` | Leitura | Lista, filtros e totais; sem lançamento, edição ou exclusão. |
| Clientes | `/clientes` | Leitura | Nome/telefone e busca; sem cadastro, edição ou exclusão. |
| Motorista | — | Não migrado | Não criar formulário/API até mapear identidade, vínculo e campos reais. |
| Rotas do Dia | — | Não migrado | Depende do contrato de sincronização, sequência, fotos e tombstones. |
| Portal Cliente | — | Não migrado | Exige mapear autenticação e dados próprios do cliente. |
| Administração FAST | — | Parcial | Autenticação existe; matriz de permissões ainda é rascunho não ativado. |

## Fontes legadas identificadas

- `app-limpo/index.html` e `index.html`: aplicativo principal e seus fluxos.
- `app-rotas-dia/index.html` e `rotas-do-dia/index.html`: operação diária de rotas.
- `app-despesas/index.html` e `despesas/index.html`: despesas.
- `app-cliente/index.html`: portal do cliente.
- `app-motorista/index.html`, `motorista-admin.js` e `motorista-documentos.js`: cadastro, documentos, análise/aprovação, rotas, câmera e comunicação com motorista.
- `meu-app/`: protótipo visual Next.js. Seus endpoints públicos GET e seus dados de demonstração não são base segura para copiar diretamente para a aplicação autenticada.

## Regras para a próxima etapa

1. Manter `nextapp` como aplicação de migração autenticada; não substituir o legado nem alterar o endereço de produção nesta fase.
2. Não copiar endpoints de `meu-app/src/app/api` sem autenticação: eles não exigem sessão e retornam dados diretamente.
3. Não implementar CRUD baseado em nomes de campos presumidos. Confirmar schema, constraints, triggers, políticas RLS e fluxos reais primeiro.
4. Para Motorista, mapear separadamente: identidade do motorista, cadastro recebido, documentos, aprovação, status, rotas atribuídas, fotos e notificações. O legado tenta primeiro a tabela `motoristas` (registro JSON em `dados`) e, se ela retornar 404, usa o cofre legado `public.\"FAST SERVICOS\"` no registro fixo `910600002`, coluna `nome`, contendo um array JSON indexado por e-mail. Não tratar esse registro como uma tabela relacional normal nem sobrescrevê-lo sem migração transacional e teste de concorrência.
5. Os documentos do cadastro são enviados ao bucket `motorista-documentos`, em caminhos por usuário e nome de arquivo; o app solicita URLs assinadas. Esse bucket não foi confirmado no inventário de buckets anterior e precisa de auditoria read-only própria antes de qualquer migração.
6. A aprovação administrativa atual altera `aprovacaoStatus`, `status`, `motivoNegacao` e `updatedAt`, sincroniza a coleção e dispara a Edge Function `motorista-status-email`. Esses efeitos devem ser preservados e protegidos por autorização de administrador.
7. Para Rotas do Dia, preservar IDs, ordem/numeração, sincronização, fotos agrupadas, histórico e registros de exclusão (tombstones).
8. Cada módulo deve começar por leitura autenticada e testes de contrato; mutações só entram depois que o fluxo de negócio e a autorização estiverem validados.
9. Nenhuma policy, função, bucket, configuração Auth ou dado de produção deve ser alterado como parte desta etapa gratuita.

## Próximas entregas técnicas

- Fechar o inventário de operações de cada aplicativo legado (leitura, criação, edição, exclusão, sincronização e efeitos colaterais), incluindo o fallback JSON do cadastro de Motorista e o bucket de documentos.
- Relacionar cada operação com tabela/RPC/Storage/Drive e identidade exigida.
- Criar testes de contrato para os fluxos que não dependem de infraestrutura paga.
- Só então selecionar o próximo módulo de leitura autenticada a migrar. O primeiro candidato é Motorista administrativo em modo somente leitura, depois de confirmar a origem e os campos do cadastro.

## Validação

Este documento é um mapa de trabalho, não uma declaração de que os módulos ausentes já foram migrados. O CI anterior aprovou a fundação de autenticação e leitura, mas não comprova equivalência funcional com os cinco aplicativos legados.


## Inventário aprofundado — contratos legados

### ROTAS DO DIA

- `app-rotas-dia/index.html` é um invólucro PWA: o aplicativo real é carregado em iframe a partir de `../?exclusive=rotas-dia&atalho=rotasDia`. Portanto, a regra de negócio principal está no `index.html` raiz, não no wrapper.
- O wrapper tem atualização automática baseada na versão/hash do app principal e evita recarregar enquanto o usuário está digitando. Essa experiência deve ser preservada.
- O app principal mantém rotas em `rotas`, itens/ordem em `sequencias_itens`, destinos em `destinos`, e integra eventos em `fast_eventos`. As operações observadas incluem leitura, upsert e exclusão de rotas, despesas e sequências; não copiar exclusões em lote para a nova aplicação.
- Fotos podem envolver Storage `rotas-fotos`, sincronização com Google Drive e referências em `fotos_drive`. O processo também inclui deduplicação e atualização de referências Drive. A conclusão deve preservar arquivos, referências, sequência e histórico.
- Há integração de rastreamento em `rastreamento`; deve ser tratada como fluxo distinto da simples edição de rota.
- Estratégia de migração: primeiro leitura de `rotas` e `sequencias_itens` com paginação e autorização; depois uma visualização de rota do dia com ordenação e estados; por último, mutações idempotentes e fila offline. Upload, exclusão de fotos e conclusão ficam bloqueados até testes de sincronização/Drive.

### PORTAL CLIENTE

- Autenticação própria via Supabase Auth: login por senha, signup, recuperação, atualização de senha, OTP e logout global. O portal guarda sessão em localStorage ou sessionStorage conforme “manter conectado” e renova token por refresh; a migração precisa preservar a escolha e testar expiração/rotação.
- Perfil/identidade usa `cadastros_clientes` vinculado ao `user_id`; dados complementares podem ser consultados em `clientes` pelo `cliente_id`, usando RPC `cliente_atualizar_dados` para atualização protegida.
- Histórico e acompanhamento consultam `rotas`, `sequencias_itens`, `rastreamento` e `fast_eventos`. Não presumir que toda rota pertence ao usuário autenticado sem reproduzir a regra de vínculo/filtragem do banco.
- Lugares disponíveis: RPC `cliente_lugares`; existe fallback antigo para `lugares_publicos`. O comentário legado informa que a fonte atual é `destinos` via RPC e que `lugares_publicos` só é fallback de compatibilidade.
- Solicitações/coletas: grava e lista `solicitacoes`; anexos são enviados ao bucket público `suporte` em caminho `coletas/`. Isso precisa de política de acesso por proprietário e limites de tipo/tamanho antes de qualquer redesign do upload.
- Dados de preço e pagamento: leitura de `precos_publicos` e `pagamento_config`; solicitações de pagamento em `pagamentos_clientes`, incluindo envio de recibo e estados informado/confirmado. São dados financeiros e exigem escopo de cliente rigoroso.
- O portal também consulta eventos e fotos vinculados a rotas por `sequencias_itens` e `fast_eventos`. Preservar filtros e autorização, não apenas os nomes das tabelas.

### FAST MOTORISTA

- A autenticação operacional atual é separada do Supabase Auth tradicional: consulta `motorista_acessos`, valida senha por hash + salt no cliente e resolve `motorista_id`/identidade de funcionário. O login também depende das colunas de vínculo e do SQL legado r101; há aviso explícito quando essas estruturas não existem.
- O índice de dias/rotas é lido de `sequencias_itens` (`id,data_seq,motorista,motorista_id,status`); os itens do dia são consultados por `data_seq`. O código detecta ausência de colunas r101 e informa que o schema ainda está pendente.
- A identidade da sessão é usada para filtrar as rotas atribuídas. A nova aplicação não deve confiar em filtro de interface: a autorização precisa ser aplicada no servidor/banco.
- Fotos operacionais entram na fila `motorista_fotos`; há fila local de fotos e ações pendentes, cache offline, reenvio periódico e tentativas de sincronização. Conclusão/status e fotos precisam ser idempotentes e manter vínculo com o item/rota.
- GPS envia pontos para `rastreamento` por `motorista_id`; inclui controle de permissão, precisão, velocidade e atividade. Não iniciar geolocalização automaticamente na migração sem consentimento/estado visível e regra de retenção definida.
- Cadastro público de motorista tem fluxo separado por OTP, dados pessoais, endereço, CNH, veículo e documentos. Persiste em `motoristas` como objeto JSON na coluna `dados`; se a tabela não existir (404), usa o fallback JSON no registro legado de `FAST SERVICOS` id `910600002`.
- Documentos do cadastro são enviados ao bucket `motorista-documentos`, com caminhos por usuário e URLs assinadas. O bucket não apareceu no inventário inicial e precisa ser verificado antes de qualquer implementação.
- A aprovação administrativa altera status e motivo, sincroniza o cadastro e chama a Edge Function `motorista-status-email`. Essa ação deve ficar em rota server-side protegida por permissão de administrador e registrar auditoria.
- Eventos do motorista também são registrados em `fast_eventos`. Notificações, ações pendentes, modo offline e configurações locais fazem parte do comportamento a preservar.

## Matriz de dependências por módulo

| Módulo | Identidade/autorização | Dados principais | Arquivos/serviços | Risco de migração |
|---|---|---|---|---|
| Rotas do Dia | Funcionário/operador e motorista atribuído | `rotas`, `sequencias_itens`, `destinos`, `fast_eventos` | `rotas-fotos`, Google Drive, `fotos_drive` | Duplicar/excluir itens, perder ordem, foto ou histórico |
| Portal Cliente | Supabase Auth + vínculo `cadastros_clientes.user_id` | `clientes`, `cadastros_clientes`, `rotas`, `sequencias_itens`, `rastreamento`, `fast_eventos` | `suporte`, OTP/e-mail, dados de pagamento | Expor dados de outro cliente ou recibos |
| FAST Motorista | `motorista_acessos` + vínculo de motorista/funcionário | `sequencias_itens`, `motorista_fotos`, `rastreamento`, `motoristas`, `fast_eventos` | `motorista-documentos`, OTP/e-mail, Edge Function de status | Permissão fraca, perda de fila offline, documentos/GPS sem proteção |

## Critérios mínimos antes de liberar cada módulo

1. Contrato de leitura documentado com colunas, tipos, chaves e filtros confirmados.
2. Testes de autorização negativos: usuário A não consulta nem altera dados do usuário B.
3. Paginação e ordenação testadas com mais de uma página e IDs não contíguos.
4. Testes offline/reconexão e repetição da mesma operação sem duplicação.
5. Upload/download testado com MIME, tamanho, caminho, propriedade e expiração de URL.
6. Auditoria de efeitos colaterais: triggers, RPCs, eventos, e-mail, Drive e exclusões lógicas.
7. Plano de rollback e comparação de contagens antes/depois, sem executar mutações em produção durante a migração.

## Sequência proposta sem custo

1. **Contrato read-only do Motorista administrativo:** confirmar schema real de `motorista_acessos`, `motoristas`, vínculo com `funcionarios`, estados e origem dos cadastros. Não usar o fallback JSON para novos cadastros.
2. **Contrato read-only do Portal Cliente:** confirmar RPC `cliente_lugares`, vínculo do usuário com cliente, políticas de solicitações e pagamentos.
3. **Contrato read-only de Rotas do Dia:** mapear colunas e relações de `sequencias_itens`, fila de fotos, eventos, Drive e tombstones.
4. Criar testes unitários/contratuais locais e fixtures sintéticas; não executar INSERT/UPDATE/DELETE em produção.
5. Implementar telas read-only na nova aplicação apenas quando os filtros de autorização puderem ser aplicados no servidor.


## Confirmação read-only no Supabase (snapshot de 25/12/2026)

Consultas somente `SELECT` ao projeto `yhxuplhohhetzloxvgku`; nenhuma linha foi criada, alterada ou removida.

### Schema confirmado

- `motoristas`: `id bigint`, `dados jsonb NOT NULL`, `updated_at timestamptz`.
- `motorista_acessos`: `id bigint`, `employee_id text`, `employee_name text`, `username text`, `salt text`, `hash text`, `motorista_id bigint`, `active boolean`, `created_at timestamptz`.
- `motorista_fotos`: `id bigint`, `motorista_id bigint`, `motorista_nome text`, `item_id bigint`, `data_seq text`, `cliente text`, `destino text`, `foto text`, `criado_em timestamptz`, `processado boolean`, `tipo text`, `legenda text`.
- `sequencias_itens` tem campos operacionais: `id`, `data_seq`, `rota_id`, `cliente`, `origem`, `destino`, `status`, `obs`, `foto`, `fotos jsonb`, `extras jsonb`, `valor`, `motorista`, `motorista_id`, `chegada_em`, `data_conclusao`, `codigo_rastreio`, `tipo`, `destinofinal`, `origem_endereco`, `servico`, `coleta_ordem`.
- `rastreamento`: `motorista_id`, `motorista_nome`, `lat`, `lng`, `precisao`, `velocidade`, `updated_at`.
- `fast_eventos`: `id`, `tipo`, `rota_id`, `item_id`, `data_seq`, `cliente`, `destino`, `motorista`, `motorista_id`, `dados jsonb`, `criado_em`.
- `cadastros_clientes` confirma vínculo `user_id uuid`, `cliente_id bigint`, dados de cadastro e status.
- `solicitacoes` tem `user_id uuid`, origem/destino, anexos JSON, status e `rota_id`.
- `pagamentos_clientes` tem `user_id uuid`, dados do cliente, valor, rotas JSON, comprovante/recibo e status.

### Contagens observadas

| Tabela | Linhas |
|---|---:|
| `motoristas` | 0 |
| `motorista_acessos` | 0 |
| `motorista_fotos` | 0 |
| `cadastros_clientes` | 1 |
| `solicitacoes` | 8 |
| `pagamentos_clientes` | 0 |

Contagem é fotografia do momento, não contrato de negócio nem garantia de que tabelas vazias possam ser removidas.

### Buckets confirmados

- `rotas-fotos`: público, sem limite de tamanho ou allowlist MIME configurados.
- `suporte`: público, sem limite de tamanho ou allowlist MIME configurados.
- `motorista-documentos`: não encontrado entre os buckets existentes consultados. O código legado tenta utilizá-lo; o cadastro com documentos pode falhar até que o bucket seja provisionado e testado em ambiente isolado.

### Riscos de segurança identificados nas políticas atuais

- `motorista_acessos` possui política SELECT para `anon` e `authenticated` com condição `true`. A tabela contém colunas `salt` e `hash`; embora a contagem atual seja zero, qualquer registro futuro poderá ficar legível anonimamente. Isso exige prioridade alta na correção antes de popular a tabela.
- `motoristas` possui políticas públicas de leitura, inserção e atualização e uma política `anon_write_motoristas` com `ALL` e condição `true`. O app não deve usar acesso anônimo direto para esse CRUD.
- `motorista_fotos` permite INSERT para anon/authenticated com `WITH CHECK true`; leitura/alteração/exclusão autenticadas dependem de `fast_autorizado()`.
- `rastreamento` tem políticas anon/authenticated de SELECT, INSERT e UPDATE com condições abertas. Dados de localização não devem ser expostos pelo novo portal.
- `sequencias_itens` tem leitura pública e UPDATE público com condição `true`; a atribuição e o status da rota precisam de autorização por linha no servidor.
- `pagamentos_clientes` tem política pública `ALL` com condição `true`, apesar de outras políticas autenticadas com vínculo `user_id`. Recibos e valores precisam de isolamento por cliente.
- `fast_eventos` permite INSERT por `public` com `WITH CHECK true`; eventos enviados pelo cliente não podem ser tratados como prova de conclusão ou auditoria confiável sem validação de servidor.

Essas políticas são permissivas e podem se somar às políticas restritivas: não se deve presumir que uma policy segura compense outra policy aberta. Nenhuma foi alterada. A correção precisa ser feita por etapas, após mapear todos os clientes/versões que ainda usam esses endpoints, e ser validada em homologação isolada.

### Decisão técnica decorrente

A migração do Motorista não deve reproduzir o login por hash/salt consultado diretamente pelo navegador. A nova autenticação precisa validar identidade no servidor e jamais devolver hashes, salts ou registros de acesso a um cliente público. Para o primeiro corte, manter Motorista em modo somente leitura não é seguro até fechar a política de escopo das rotas, porque `sequencias_itens` tem leitura pública hoje; a consulta deve passar por servidor autenticado e filtro de vínculo verificado.

O Portal Cliente também não deve liberar solicitações, pagamentos, comprovantes ou histórico apenas com base em filtros de interface. Exigir vínculo verificado no servidor e corrigir as policies permissivas em homologação antes de habilitar dados reais.

## Complemento de integridade operacional — triggers (25/12/2026)

O inventário read-only encontrou triggers ativos que precisam entrar nos contratos de migração:

- Exclusão de clientes e destinos gera tombstones por fast_registrar_apagado().
- Exclusões de clientes, destinos, rotas e sequências possuem proteção contra operações em massa (fast_bloqueia_apagada_em_massa() / fast_trava_apagar_massa()).
- Alterações de clientes e destinos passam por fast_carimbo_manual().
- destinos tem regra de conflito/precedência (fast_destinos_mais_novo_vence) e normalização/compatibilidade de nome em INSERT/UPDATE (fast_destinos_nome_compat).
- rotas protege campos relacionados a pagamento via fast_rotas_pagamento_protegido().
- rotas e sequencias_itens atualizam ts via fast_set_updated_at('ts') em INSERT/UPDATE.

Esses comportamentos precisam ser testados antes de substituir qualquer gravação por APIs novas. Não desabilitar triggers para facilitar importação, CRUD ou sincronização. As policies públicas também confirmam que a nova aplicação deve concentrar leitura e escrita em endpoints server-side com identidade e autorização verificadas; não expor tabelas operacionais via chave anon.

## Revisão da entrada e do shell visual — 28/12/2026

Revisão read-only da implementação Next.js no commit de referência da PR #17.

### O que está implementado

- A rota raiz `/` verifica a presença do cookie `fast_token` e redireciona para `/relatorio` ou `/login`. A validação efetiva da sessão ocorre na página protegida; a mera presença do cookie não é autenticação.
- O login usa Server Action, grava access/refresh/expiração em cookies HttpOnly, SameSite=Lax e Secure em produção.
- O menu comum oferece quatro destinos: Visão geral/Relatório, Rotas pendentes, Despesas e Clientes. Há sidebar desktop e navegação inferior mobile.
- O CSS já contém uma primeira direção visual FAST Log 4.0, com sidebar escura, azul logístico, superfícies claras, filtros, indicadores e tabela responsiva.

### Lacunas verificadas

- O shell atual é um primeiro painel de leitura, não a navegação completa definida no sistema de design. Ainda não há entradas funcionais para Motorista, Rotas do Dia, Portal Cliente, RH, Financeiro completo, integrações, auditoria e configurações.
- O menu usa símbolos tipográficos como ícones e o identificador visual "F"; a logo original fornecida ainda precisa ser integrada sem alteração quando o ativo correto estiver disponível no projeto.
- A página de login é funcional, mas ainda não demonstra o fluxo final de recuperação de senha, biometria, manter conectado e splash definidos para a experiência completa.
- A rota raiz decide pelo cookie presente, sem validar o token nessa etapa; isso só deve ser tratado como conveniência de navegação, nunca como gate de autorização.
- A interface atual não implementa ainda os estados completos de sincronização/offline, auditoria visual, permissões por módulo ou CRUD. Os quatro módulos existentes continuam em leitura.

### Próxima execução segura

1. Consolidar tokens e componentes compartilhados sem alterar os contratos de dados existentes.
2. Construir estados reutilizáveis de carregamento, vazio, erro, sem conexão e confirmação de persistência.
3. Expandir a navegação somente quando cada rota tiver autorização server-side e funcionalidade real; não criar links decorativos.
4. Integrar a logo original somente a partir do arquivo versionado confirmado, preservando proporção e cores.
5. Manter as páginas operacionais bloqueadas para lançamento multiempresa até tenant/membership/grants e RLS real serem homologados.

Esta revisão é documental e não altera dados, configurações, integrações, nem o aplicativo legado.


### Entrega incremental — estados compartilhados de interface (28/12/2026)

- Criado `nextapp/src/components/StatusState.tsx` com componentes reutilizáveis `LoadingState`, `EmptyState`, `ErrorState`, `OfflineState` e `SuccessState`.
- Criado estilo compartilhado em `nextapp/src/app/globals.css`, com anúncio acessível de estado, alerta assertivo para erro e respeito a `prefers-reduced-motion`.
- Criado teste estático `nextapp/tests/status-state.test.mjs` para verificar cobertura dos estados, semântica ARIA e estilos.
- Os componentes ainda não foram conectados às páginas operacionais. Essa integração será feita módulo a módulo, após validar autorização, persistência e comportamento real; não exibir sucesso antes de confirmação do servidor.
