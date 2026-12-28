# FAST Log 4.0 — integridade de paginação e totais

## Cobertura automatizada

O arquivo `nextapp/tests/pagination.test.mjs` verifica:

1. `totais()`: percorre duas páginas de rotas e soma corretamente os valores recebidos e pendentes.
2. `listarPendentes()`: retorna 1.001 registros, sem truncar a lista no limite de 1.000 do PostgREST.
3. `listarDespesas()`: separa a página visível da consulta de agregação e soma todos os 31 registros filtrados.

## Contratos protegidos

- Paginação com offsets explícitos e ordenação estável.
- Totais não devem ser calculados apenas sobre a página exibida.
- A resposta da consulta de soma deve corresponder ao mesmo filtro aplicado à lista.
- As consultas precisam continuar tratando 401 e 403 de forma distinta (cobertura complementar em `query-auth.test.mjs`).

## Limites

Os testes simulam respostas PostgREST e protegem o comportamento do código. Ainda é necessário executar reconciliação com volume real mascarado em homologação, comparar contagens com SQL e testar concorrência/alterações durante a paginação.
