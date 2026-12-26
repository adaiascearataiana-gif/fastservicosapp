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
