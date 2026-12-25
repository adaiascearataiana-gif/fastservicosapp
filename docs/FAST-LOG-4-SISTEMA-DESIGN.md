# FAST Log 4.0 — direção visual e sistema de interface

**Estado:** especificação de produto para implementação gradual; não substitui nem altera telas de produção.

## 1. Identidade

- Marca principal: **FAST Log**.
- Manter o arquivo original da logo fornecida, sem redesenhar, distorcer, recortar ou trocar cores ao reutilizá-la.
- Comunicação visual: logística moderna, precisão, confiança, velocidade e controle operacional.
- Evitar estética genérica de painel administrativo. A interface deve parecer um produto logístico profissional, consistente em desktop, tablet e celular.
- Nome de produto e títulos devem usar FAST Log; remover “FAST Serviços” dos novos componentes, sem alterar documentos históricos ou cadastros antigos.

## 2. Arquitetura de navegação

A plataforma terá cinco experiências integradas, com autenticação e permissões independentes por aplicativo:

1. **FAST** — administração geral, dashboard, operação, relatórios, RH, financeiro e configurações.
2. **ROTAS** — execução diária, atribuição, sequência, status, agrupamento para envio de fotos e conclusão.
3. **DESPESAS** — despesas operacionais, despesas da empresa, comprovantes, contas, relatórios e DRE conforme permissão.
4. **CLIENTE** — cadastro, solicitações, endereços, histórico próprio, pagamentos, recibos e rastreio autorizado.
5. **MOTORISTA** — agenda/rotas atribuídas, detalhes da entrega, navegação, atualização de status e envio de fotos/comprovantes.

No FAST, agrupar navegação por contexto:
- Visão geral
- Operação: Rotas, Rotas do Dia, Clientes, Destinos, Motoristas, Rastreamento
- Gestão: Financeiro, Despesas, DRE
- Pessoas: RH, Funcionários e permissões
- Sistema: Integrações, notificações, auditoria e configurações

No celular, usar navegação inferior com 4–5 destinos prioritários e menu “Mais”; não esconder acesso a funções importantes em hover. Desktop usa sidebar expansível.

## 3. Estrutura visual padrão

### Desktop
- Sidebar de largura consistente, expansível/recolhível.
- Header compacto com título, contexto, busca global, estado de sincronização, notificações e menu de usuário.
- Conteúdo com largura fluida, hierarquia clara e espaçamento regular.
- Dashboard com indicadores resumidos, listas acionáveis e gráficos com filtros reais.

### Mobile
- Header compacto, sem elementos decorativos excessivos.
- Navegação inferior persistente.
- Formulários em uma coluna, campos grandes e teclado apropriado.
- Ações primárias acessíveis com uma mão.
- Tabelas transformadas em cartões/listas responsivas, sem rolagem horizontal obrigatória.
- Modais ocupam a tela quando o formulário é extenso; fechar por X e gesto/fora somente quando seguro, preservando rascunho.

## 4. Tokens de design iniciais

Os valores são ponto de partida para protótipo e teste de contraste, não uma obrigação de manter o CSS atual:

| Token | Direção |
|---|---|
| Fundo geral | Cinza muito claro e neutro |
| Superfícies | Branco, separação por borda fina |
| Marca FAST | Azul profundo/azul logístico |
| Acento | Ciano/verde-água com uso moderado |
| Sucesso | Verde |
| Atenção | Âmbar |
| Erro | Vermelho |
| Texto principal | Grafite de alto contraste |
| Texto secundário | Cinza médio legível |
| Bordas | Neutras e discretas |
| Raio | 10–16 px conforme componente |
| Sombra | Leve; reservar sombras fortes para menus e diálogos |
| Tipografia | Inter para leitura e Plus Jakarta Sans para títulos |

Evitar gradientes excessivos, excesso de cartões dentro de cartões, sombras fortes, ícones decorativos e uso de cor como único indicador de status.

## 5. Componentes reutilizáveis

Criar biblioteca comum com variantes consistentes:
- Botão primário, secundário, discreto, destrutivo e ícone.
- Campo de texto, busca, telefone, moeda, CPF/CNPJ, CEP, data e seleção.
- Select pesquisável para clientes, destinos, motoristas, contas e categorias.
- Card de KPI, card de registro, painel lateral e tabela responsiva.
- Modal, drawer, confirmação de exclusão, toast e alerta persistente.
- Badge de status com texto e ícone, nunca somente cor.
- Upload de fotos/documentos com progresso, retry, preview e fila offline.
- Skeleton de carregamento, estado vazio, erro recuperável e estado sem conexão.
- Histórico/timeline e log de alterações.
- Controle de filtros com período, mês atual, busca e exportação.

## 6. Padrões de interação

- Ação principal destacada uma única vez por tela.
- Salvar sempre mostra “Salvando…”, sucesso confirmado ou erro claro.
- Não fechar modal nem limpar formulário antes de confirmação real de persistência.
- Edição parcial não apaga campos não exibidos.
- Exclusão sempre explícita, com identificação do registro e confirmação; usar tombstone e trilha de auditoria.
- Filtros persistem durante navegação e podem ser limpos com ação clara.
- Busca com debounce e resultados identificáveis; evitar duplicar clientes/destinos.
- Atalhos de teclado em desktop, sem substituir operação acessível por mouse/toque.
- Não usar dados fictícios em produção, nem misturar amostra e dados reais.

## 7. Dashboard FAST

- Resumo de rotas do período, pendentes, em execução e concluídas.
- Indicadores financeiros separados: valores recebidos, pendentes e despesas.
- Top 5 clientes por volume/valor, com critério e período visíveis.
- Busca e filtros por período/mês atual.
- Alertas operacionais acionáveis: entregas atrasadas, itens sem motorista, falhas de sincronização, fotos pendentes e cobranças em aberto.
- Totais devem vir de agregações completas do banco, nunca de arrays limitados no navegador.

## 8. Regras de cor por aplicativo

- FAST: azul principal.
- ROTAS: azul.
- DESPESAS: vermelho.
- CLIENTE: verde.
- MOTORISTA: cinza/laranja.

As cores dos aplicativos devem aparecer nos ícones, atalhos e detalhes de navegação, sem alterar a logo principal nem prejudicar contraste/acessibilidade.

## 9. Critérios de aceite visual

- Testado em 360 px, 390 px, 768 px, 1024 px e desktop amplo.
- Navegação e formulários utilizáveis por toque e teclado.
- Contraste WCAG AA para texto e controles.
- Foco visível, labels, mensagens acessíveis e alvos de toque adequados.
- Nenhum botão decorativo sem ação funcional.
- Nenhuma tela com layout de demonstração em produção.
- Consistência entre os cinco aplicativos, mantendo personalidade por cor e função.
- Estados de carregamento, vazio, erro, offline e sucesso desenhados e implementados.

## 10. Sequência de construção visual

1. Shell, navegação, autenticação e tokens.
2. Biblioteca de componentes.
3. Dashboard FAST.
4. Cadastros de clientes, destinos e motoristas.
5. Rotas e Rotas do Dia.
6. Despesas e Financeiro.
7. RH e permissões.
8. CLIENTE e MOTORISTA.
9. Rastreamento, downloads, integrações e configurações.
10. PWA, ícones, instaladores e testes de acessibilidade.

**A implementação visual só deve ser ligada a dados reais depois que autenticação, autorização, leitura completa e persistência estiverem validadas.**
