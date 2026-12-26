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
