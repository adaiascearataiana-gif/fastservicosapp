# Validação funcional e contratos — FAST Log 4.0

Data: 31/12/2026  
Branch de trabalho: `fast-log-4/functional-contract-tests-20261231`  
Base: CI #325 aprovada, commit `75beaf10660565e5c464cfc0798e1dd67980595a`

## Escopo executado

- Adicionado comando `npm test` usando `node:test` e o compilador TypeScript já presente no projeto.
- Adicionada compilação isolada de `src/lib/data.ts` em `.test-dist/`, sem interferir no `tsconfig.json` principal.
- Adicionados 7 testes automatizados para normalização de status, rotas, clientes, motoristas, despesas, resumo financeiro e moeda BRL.
- Adicionada execução de testes ao workflow de validação da branch isolada, entre typecheck e ESLint.
- Nenhuma chamada real ao Supabase foi executada; nenhum dado real foi lido ou gravado.

## Contratos observados nas rotas da API

| Recurso | GET | POST | PATCH |
|---|---|---|---|
| clientes | `{ clientes, demo }` | `{ cliente, ok }` | `{ cliente, ok }` |
| despesas | `{ despesas, demo }` | `{ despesa, ok }` | `{ despesa, ok }` |
| motoristas | `{ motoristas, demo }` | `{ motorista, ok }` | `{ motorista, ok }` |
| rotas | `{ rotas, demo, testeSupabase }` ou `{ rotas, demo, erro }` | `{ rota, ok }` | não exposto no arquivo `api/rotas/route.ts` consultado |

## Pontos que exigem validação adicional

1. **Resposta de erro em Rotas:** o GET captura falha do Supabase e devolve um corpo com `erro`, mas não define status HTTP de erro. O consumidor pode interpretar a resposta como sucesso HTTP; verificar como a interface trata `erro` antes de padronizar.
2. **Atualização de Clientes e Motoristas:** PATCH reconstrói o objeto JSON `dados` a partir do payload e atribui dataCadastro ao valor recebido ou à data atual. Confirmar se os formulários sempre enviam o objeto completo e se a data original deve ser preservada quando omitida.
3. **Validação de payloads:** os handlers tipam o JSON como `Record<string, unknown>`, mas ainda não validam os tipos internos de campos como `documentos`, `fotos`, valores, datas e enums. A tipagem estática não valida conteúdo recebido em runtime.
4. **Integrações externas:** Supabase, Storage, autenticação, pagamentos/PIX e rastreamento não foram exercitados contra serviços reais nem ambientes de homologação nesta etapa. Não declarar esses fluxos homologados.
5. **Cobertura atual:** os 7 testes cobrem funções puras de normalização e cálculo em `data.ts`; ainda faltam testes de handlers HTTP, persistência simulada, upload, autenticação, autorização e fluxos ponta a ponta.

## Critério de segurança

Os testes atuais usam somente objetos sintéticos em memória. Nenhuma migration, tabela, policy, chave, variável de ambiente, bucket, objeto, registro ou configuração de produção foi alterada. Não foi executado deploy manual nem de produção.

## Próxima etapa

Executar e registrar o resultado do novo workflow; corrigir somente falhas reproduzíveis. Em seguida, ampliar testes dos handlers com Supabase mockado e revisar os contratos de upload/autenticação sem acessar produção. A homologação das integrações dependerá de ambiente descartável e credenciais próprias de teste.


## Resultado da primeira execução dos testes — 31/12/2026

A execução CI #52887760070 (commit `c0add83f4185f37399bbc3fe6ad49a993c3f9f11`) concluiu:
- TypeScript: aprovado.
- Testes: 4 aprovados e 3 reprovados.
- Causa comum dos 3 testes: `normalizeStatus` não removia diacríticos e não reconhecia `CONCLUÍDA`; a classificação retornava `pendente`.
- ESLint e build: ignorados pelo workflow porque a etapa de testes falhou.

Correção aplicada em `src/lib/data.ts`, commit `b225a7087a8619243af738d95a0077d00fb5bbc4`: normalização Unicode NFD e remoção de marcas diacríticas antes da comparação. O objetivo é reconhecer as formas acentuadas sem alterar os valores brutos preservados no objeto da rota.

A nova execução CI para o commit de correção foi solicitada automaticamente pelo push e ainda está pendente de resultado nesta atualização. Não considerar os testes, ESLint ou build aprovados até a conclusão dessa execução.
