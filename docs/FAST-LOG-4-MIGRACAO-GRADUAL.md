# FAST Log 4.0 — Fundação da migração gradual

**Status:** documento técnico inicial, baseado em leitura do código versionado em `main`.  
**Branch:** `fast-log-4/migration-foundation`  
**Regra principal:** preservar integralmente os dados, IDs, vínculos, histórico e fluxos existentes. Nenhuma tabela ou registro de produção deve ser alterado por este documento.

## 1. Princípios obrigatórios

1. Migração gradual, por domínio funcional, sem substituição integral de uma só vez.
2. O legado permanece operacional até que o módulo novo passe nos testes de equivalência e homologação.
3. IDs existentes são preservados; não gerar IDs novos para registros migrados.
4. Ausência de registro em um dispositivo nunca significa exclusão.
5. Exclusões são operações explícitas, auditáveis e sincronizadas como tombstones.
6. Toda gravação precisa ter confirmação de persistência; falhas não podem ser apresentadas como sucesso.
7. Dados de demonstração nunca podem ser confundidos com dados reais.
8. Alterações de schema, políticas RLS, autenticação, armazenamento e deploy exigem backup, plano de reversão e validação separada.
9. Compatibilidade temporária entre o modelo legado e o novo deve ser documentada e testada.
10. Não remover módulos, campos ou integrações até comprovar que não há dependências ou dados associados.

## 2. Inventário legado confirmado no código

### 2.1 Coleções JSON sincronizadas por R106

O código declara as coleções abaixo em `R106_COLECOES`:

| Coleção local | Tabela preferencial detectada | Bridge legada | Conteúdo |
|---|---|---|---|
| `clientes` | `clientes` | `FASTR106_CLIENTES` | Cadastro de clientes |
| `motoristas` | `motoristas` | `FASTR106_MOTORISTAS` | Cadastro de motoristas |
| `rh` | `rh` | `FASTR106_RH` | Fichas de funcionários |
| `despesasEmpresa` | `despesas_empresa` | `FASTR106_DESPESAS_EMP` | Despesas da empresa |

O cliente legado espera que as tabelas dedicadas retornem `id`, `dados` (JSON/JSONB) e `updated_at`. No modo bridge, a coleção inteira é serializada em JSON na coluna `nome` da tabela `FAST SERVICOS`, usando IDs fixos reservados.

**Importante:** o código demonstra o contrato esperado pelo cliente, mas não comprova o schema atualmente implantado no Supabase. O schema real deve ser inspecionado em modo somente leitura antes de qualquer DDL.

### 2.2 Lápides de exclusão (tombstones) existentes

As coleções abaixo são declaradas como dados brutos armazenados na bridge:

- `clientesExcluidos`
- `destinosExcluidos`
- `motoristasExcluidos`
- `rhExcluidos`
- `despesasEmpresaExcluidas`
- `rotasExcluidas`
- `seqItensExcluidos`
- `seqRotasExcluidas`
- `fotosExcluidas`
- `despesasExcluidas`

O novo modelo deve importar e respeitar essas lápides. A conversão para tombstones normalizados só ocorre após contagem, validação e comparação entre origem e destino.

### 2.3 Campos de clientes identificados em `salvarCliente`

`id` (preservado no objeto existente), `tipoPessoa`, `doc`, `nome`, `apelido`, `telefone`, `whatsapp`, `email`, `pagamento`, `endereco`, `enderecoObj`, `cep`, `logradouro`, `numero`, `bairro`, `cidadeUf`, `responsavel`, `obs`, `ultimaModificacao`, `updatedAt`.

Regras legadas observadas: validação de CPF/CNPJ quando o documento é novo/alterado, validação de e-mail, prevenção de duplicidade, normalização de telefone, lápide ao renomear e propagação do novo nome para rotas e Rotas do Dia.

### 2.4 Campos de motoristas identificados em `salvarMotorista`

`id`, `nome`, `cpf`, `rg`, `cnh`, `cnhCategoria`, `cnhValidade`, `rntrc`, `telefone`, `email`, `nascimento`, `status`, `placa`, `renavam`, `veiculo`, `ano`, `cor`, `endereco`, `enderecoObj`, `cep`, `logradouro`, `numero`, `bairro`, `cidadeUf`, `obs`, além de `dataCadastro` na inclusão.

Regra legada observada: CPF e e-mail são validados; CPF duplicado é bloqueado. A exclusão cria lápide por ID. Rotas já atribuídas conservam o nome histórico do motorista.

### 2.5 RH

O formulário `formRh` contém ficha trabalhista extensa. Os campos visíveis no trecho auditado incluem nome, sexo, data de nascimento, nacionalidade, naturalidade, estado civil, nomes dos pais, RG, órgão expedidor, CPF, título eleitoral, zona/seção, cartão SUS, CTPS, série, UF, PIS/PASEP/NIT, CNH, categoria, reservista, endereço, número, complemento, bairro, CEP e cidade. A lista completa de campos deve ser extraída e validada antes de definir schema normalizado.

Atenção especial à restrição de acesso: documentos e dados pessoais de funcionários não devem ser acessíveis a todos os usuários autenticados.

### 2.6 Despesas da empresa

A edição do legado manipula: `id`, `descricao`, `fornecedor`, `fornecedorDoc`, `numDoc`, `data`, `vencimento`, `pagamento`, `tipoDespesa`, `categoria`, `natureza`, `centroCusto`, `departamento`, `projeto`, `valor`, `desconto`, `multa`, `valorTotal`, `formaPagamento`, `status`, `recorrencia`, `contaOrigem`, `responsavel`, `aprovadoPor`, `numComprovante`, `temNf`, `chaveNfe`, `reembolsavel` e `obs`.

O cadastro e a edição precisam ser comparados campo a campo. A edição atualmente atualiza o estado local e chama `salvarStorage()`; os testes da nova versão devem confirmar também a gravação remota e a recuperação após recarregar ou trocar de dispositivo.

### 2.7 Rotas, despesas operacionais e Rotas do Dia

Os conversores legados mapeiam rotas para a tabela `rotas`, despesas operacionais para `despesas` e itens de execução diária para `sequencias_itens`.

A tabela `sequencias_itens` carrega dados além do resumo da rota: `data_seq`, `rota_id`, `cliente`, `origem`, `destino`, `status`, `obs`, `foto`, `fotos`, `extras`, `motorista`, `motorista_id`, `chegada_em`, `valor`, `data_conclusao` e `updated_at`. O JSON `extras` inclui metadados de agrupamento, itens/rotas originais, fotos excluídas, quantidade, campo de agrupamento e ordem. Esses metadados não podem ser descartados na migração.

### 2.8 Fotos e Google Drive

O legado:
- mantém fila local de fotos pendentes;
- envia arquivos ao Supabase Storage;
- troca referências locais `idb:`/`file:` por URLs remotas;
- consulta `fotos_drive` para reconhecer arquivos já enviados;
- organiza o Drive em `CLIENTE / DATA / DESTINO`;
- nomeia arquivos com data, destino e número da foto;
- mantém tombstones de fotos excluídas.

A migração deve preservar binários, referências, pastas, nomes, metadados, ordem e exclusões. Não apagar duplicatas durante a importação; primeiro gerar relatório de duplicidade e revisão.

## 3. Contratos operacionais existentes a preservar

| Domínio | Tabelas/estruturas observadas no código |
|---|---|
| Rotas | `rotas` |
| Despesas operacionais | `despesas` |
| Execução diária | `sequencias_itens` |
| Clientes | `clientes` ou bridge `FAST SERVICOS` |
| Motoristas | `motoristas` ou bridge `FAST SERVICOS` |
| RH | `rh` ou bridge `FAST SERVICOS` |
| Despesas empresariais | `despesas_empresa` ou bridge `FAST SERVICOS` |
| Empresa | `dados_empresa` |
| Destinos | `destinos` |
| Rastreamento | `rastreamento` |
| Acesso do motorista | `motorista_acessos` |
| Fotos do motorista | `motorista_fotos` |
| Referências Drive | `fotos_drive` |
| Outras estruturas citadas | `usuarios_permissoes`, `biometria`, `funcionarios` |

A presença de um nome no código não comprova que a tabela exista no banco atual. Fazer inventário real somente leitura, com colunas, tipos, constraints, índices, políticas, triggers, contagens e amostras mascaradas.

## 4. Arquitetura de destino — proposta, ainda não implantada

A estrutura abaixo é uma proposta de domínio, não uma declaração de tabelas existentes:

- Identidade e acesso: perfis, funções, permissões por módulo, sessões e auditoria.
- Cadastros: clientes, destinos, motoristas e funcionários.
- Operação: rotas, itens de rota, execução diária e eventos de rastreamento.
- Financeiro: despesas operacionais, despesas empresariais, pagamentos, categorias e centros de custo.
- Arquivos: anexos, metadados de fotos, vínculos com Drive e fila de upload.
- Sincronização: operações idempotentes, versões, conflitos, tombstones e checkpoints.
- Integrações: eventos de WhatsApp, e-mail/Brevo, Drive e notificações.

### Requisitos de sincronização

- IDs estáveis e chaves de idempotência.
- `created_at`, `updated_at`, `deleted_at`, `version` e origem da alteração.
- Registro de operações pendentes e confirmação de aplicação.
- Conflitos detectados explicitamente; nenhuma sobrescrita silenciosa.
- Paginação completa e checkpoints; nunca assumir que uma página ou limite contém todos os registros.
- Tombstones append-only com retenção definida.
- Reprocessamento seguro após falha ou perda de conexão.
- Sincronização nunca elimina registros por não encontrá-los no cache local.

## 5. Riscos técnicos identificados

1. O sincronizador legado possui lógica de comparação entre IDs locais e remotos que pode produzir exclusões quando o cache local está incompleto. O novo sync não deve reproduzir esse comportamento.
2. A tabela bridge guarda coleções serializadas em uma linha; isso limita concorrência e aumenta risco de sobrescrita entre dispositivos.
3. O código legado detecta tabela versus bridge em tempo de execução. A migração precisa registrar explicitamente a origem de cada conjunto e evitar importar duas vezes o mesmo cadastro.
4. O SQL versionado no legado contém políticas que liberam operações para usuários autenticados sem demonstrar separação por usuário, setor ou empresa. Revisar RLS com matriz de permissões antes de habilitar módulos novos.
5. O projeto visual `meu-app` contém fallback de demonstração. Em qualquer ambiente com dados reais, falha de conexão deve exibir erro/indisponibilidade, não substituir silenciosamente os dados por amostras.
6. A camada atual do `meu-app` ainda não cobre todos os cinco aplicativos nem os fluxos operacionais completos. Não é substituta pronta do legado.

## 6. Sequência de execução e critérios de aceite

### Fase 0 — Inventário e proteção
- Exportar backup verificável de banco e Storage.
- Inventariar tabelas, colunas, tipos, índices, constraints, RLS, triggers e funções.
- Contar registros por tabela e bridge; medir anexos e arquivos.
- Identificar duplicidades sem removê-las.
- Gerar manifesto de IDs e checksums por domínio.
- Documentar restauração e rollback testados.

**Aceite:** inventário reproduzível, backup restaurável e diferenças explicadas.

### Fase 1 — Segurança e fundação
- Desenhar matriz de permissões por perfil e módulo.
- Revisar autenticação, sessão, expiração e recuperação de senha.
- Projetar RLS por usuário/empresa/setor.
- Criar camada de acesso ao banco no servidor, sem segredo privilegiado no navegador.
- Separar ambientes de desenvolvimento, homologação e produção.

**Aceite:** testes positivos e negativos de autorização, sem exposição de dados entre perfis.

### Fase 2 — Cadastros de referência
- Migrar clientes, destinos e motoristas preservando IDs.
- Importar tombstones e vínculos.
- Validar CPF/CNPJ, duplicidades, nomes e endereços sem descartar valores legados.
- Testar criar, editar, renomear, excluir, restaurar e sincronizar em dois dispositivos.

**Aceite:** igualdade de contagens/IDs, campos e relacionamentos, com divergências justificadas.

### Fase 3 — Rotas e execução diária
- Migrar rotas e itens de sequência.
- Preservar estados, histórico, motorista, valores, agrupamentos, fotos e metadados.
- Validar deduplicação apenas com regras explícitas e relatório antes/depois.

**Aceite:** amostras de ponta a ponta e reconciliação total de IDs, valores e estados.

### Fase 4 — Financeiro e RH
- Migrar despesas operacionais e empresariais.
- Migrar fichas completas de RH e anexos.
- Restringir acesso a dados pessoais e financeiros.
- Validar totais, vencimentos, descontos, multas, comprovantes e relatórios.

**Aceite:** totais reconciliados e acesso validado por perfil.

### Fase 5 — Arquivos e integrações
- Migrar fotos e metadados sem remover originais.
- Verificar referências do Supabase Storage e Google Drive.
- Validar hierarquia `CLIENTE / DATA / DESTINO`.
- Testar fila offline, retomada, deduplicação segura e reenvio idempotente.
- Validar Brevo e WhatsApp em homologação.

**Aceite:** nenhum arquivo órfão sem relatório, nenhum arquivo perdido e integrações verificadas.

### Fase 6 — Interface e distribuição
- Consolidar a nova interface FAST Log e os cinco aplicativos.
- Implementar fluxos reais, estados vazios, carregamento, erro e confirmação.
- Testar desktop, Android, PWA e instaladores.
- Executar homologação com usuários e plano de rollback.
- Liberar por módulo, com feature flags e monitoramento.

**Aceite:** paridade funcional aprovada, métricas de erro estáveis e rollback ensaiado.

## 7. Testes obrigatórios por entidade

- Criar registro com todos os campos.
- Editar cada campo e confirmar persistência após reload.
- Renomear e confirmar propagação dos vínculos.
- Excluir em um dispositivo e confirmar que não reaparece em outro.
- Testar dois dispositivos editando simultaneamente.
- Testar offline → online, repetição de requisição e falha no meio do envio.
- Testar registros acima do limite de paginação.
- Conferir IDs, contagens, totais e anexos antes/depois.
- Confirmar que erro de rede não é apresentado como sucesso.
- Confirmar que dados de demonstração não aparecem em ambiente real.

## 8. Estado desta entrega

- [x] Branch isolada criada a partir de `main`.
- [x] Contratos legados iniciais documentados.
- [x] Campos principais de clientes, motoristas e despesas empresariais mapeados.
- [x] Estruturas de RH, rotas, fotos e Drive registradas.
- [ ] Schema real do Supabase inspecionado em modo somente leitura.
- [ ] Backup e restauração verificados.
- [ ] Matriz de permissões concluída.
- [ ] Modelo de dados de destino validado.
- [ ] Migração executada em homologação.
- [ ] Testes de equivalência aprovados.

**Nenhuma alteração de banco, dado de produção ou deploy foi executada nesta etapa.**


## 9. Complemento da auditoria — ficha RH completa

A leitura de `salvarRh` confirma que a ficha não é apenas cadastral. O objeto persistido contém os seguintes grupos e campos:

- Pessoais: `nome`, `sexo`, `dataNasc`, `nacionalidade`, `naturalidade`, `estadoCivil`, `nomeMae`, `nomePai`.
- Identificação: `rg`, `rgOrgao`, `cpf`, `tituloEleitor`, `zonaSecao`, `cartaoSus`, `ctps`, `ctpsSerie`, `ctpsUf`, `pis`, `cnh`, `cnhCategoria`, `reservista`.
- Endereço e contato: `endereco`, `numero`, `complemento`, `bairro`, `cep`, `cidade`, `uf`, `telefone`, `celular`, `email`.
- Vínculo laboral: `cargo`, `matricula`, `departamento`, `centroCusto`, `admissao`, `demissao`, `tipoContrato`, `jornada`, `horario`, `escala`, `situacao`, `sindicato`.
- Remuneração e benefícios: `salario`, `salarioVariavel`, `valeTransporte`, `qtdeVt`, `vr`, `valorVr`, `planoSaude`, `escolaridade`, `pcd`.
- Dados bancários: `bancoTitular`, `bancoNome`, `bancoAgencia`, `bancoConta`, `bancoTipo`, `pix`.
- Família e emergência: `dependentes`, `dependentesLista`, `qtdeDepIr`, `qtdeDepSf`, `emergenciaNome`, `emergenciaTel`, `emergenciaParentesco`.
- Complemento: `obs`.

O campo `dependentesLista` é coletado por função própria e deve ser preservado como estrutura, não achatado em texto. A edição mantém o ID original, mas o salvamento reconstrói o objeto a partir do formulário; portanto, testes precisam incluir edição parcial e campos não exibidos/legados para garantir que nada seja perdido.

## 10. Próxima trilha de implementação

1. Fechar inventário de todos os IDs de formulários e funções de leitura/edição/exclusão.
2. Executar somente leitura no Supabase para confrontar o contrato acima com o schema implantado.
3. Criar mapa de transformação versionado por entidade, com conversão reversível e relatório de campos não mapeados.
4. Criar ambiente isolado de homologação e fixtures mascaradas.
5. Implementar migração idempotente em lotes com checkpoint, log e relatório de reconciliação.
6. Implementar uma entidade por vez na nova interface, começando pelos cadastros de referência; manter o legado disponível.
7. Só depois de aceite formal de cada domínio, planejar o corte gradual de leitura/escrita.


## 11. Auditoria somente leitura do Supabase — 25/12/2026

### Projeto correto identificado pelo conteúdo

Foram encontrados dois projetos na conta:
- `yhxuplhohhetzloxvgku` (`fastservicos`, região us-east-2): contém o conjunto de tabelas FAST e corresponde à URL gravada no legado.
- `whtbzermbyuxicswyvsy` (`mmibnm`, região us-west-2): contém 80 tabelas voltadas ao IBNM/música/igreja, sem as tabelas operacionais FAST identificadas.

Por isso, esta auditoria considerou `yhxuplhohhetzloxvgku` como banco atual do FAST. O projeto `mmibnm` não foi alterado nem tratado como destino da migração. Antes de qualquer troca de URL no aplicativo, confirmar formalmente qual projeto é o destino final escolhido para o FAST Log 4.0.

### Contagens exatas lidas no banco atual

Consulta somente `COUNT(*)`, sem alteração:

| Tabela | Registros |
|---|---:|
| `rotas` | 1.517 |
| `despesas` | 255 |
| `sequencias_itens` | 1.228 |
| `destinos` | 691 |
| `clientes` | 201 |
| `fotos_drive` | 2.834 |
| `fast_apagados` | 1.581 |
| `dados_empresa` | 1 |
| `motoristas` | 0 |
| `rh` | 0 |
| `despesas_empresa` | 0 |
| `funcionarios` | 0 |
| `usuarios_permissoes` | 0 |
| `biometria` | 0 |

As tabelas `clientes`, `motoristas`, `rh` e `despesas_empresa` possuem também o padrão `dados` JSONB observado no código. A contagem zero não autoriza concluir que os dados correspondentes não existam em outros dispositivos ou backups: é necessário conferir bridges, backups, arquivos e fontes locais antes da migração.

### Achado de segurança prioritário

A leitura de `pg_policies` no projeto FAST identificou políticas permissivas com escopo `PUBLIC` e predicados `true`, incluindo:

- `rotas`: política `anon_write_rotas` para `ALL`, além de políticas públicas de leitura.
- `despesas`: política `anon_write_despesas` para `ALL`, além de leitura pública.
- `clientes`: política `anon_write_clientes` para `ALL`, além de leitura pública.
- `motoristas`: política `anon_write_motoristas` para `ALL`, leitura pública e políticas adicionais de escrita/atualização.
- `sequencias_itens`: leitura pública e política de atualização com predicado `true`.
- `rastreamento`: leitura, inserção e atualização aceitas para `anon,authenticated` com predicados `true`.
- `motorista_acessos`: política de leitura para `anon,authenticated` com predicado `true`.
- `motorista_fotos`: inserção permitida para `anon,authenticated` com predicado `true`.

Isso representa risco elevado de exposição e/ou alteração não autorizada caso os privilégios SQL correspondentes estejam concedidos aos papéis da API, como é comum em tabelas expostas pelo Data API. A existência de RLS habilitado não neutraliza políticas permissivas: políticas permissivas se combinam por OR. O impacto efetivo deve ser confirmado com grants e testes controlados de acesso anônimo, sem fazer escrita ou exclusão em produção.

**Não corrigi essas políticas nesta etapa.** Alterá-las sem mapear os fluxos de login dos cinco aplicativos pode interromper operações em produção; a correção precisa ser desenhada com matriz de acesso, usuários de teste e plano de reversão.

### Resultado dos Supabase Advisors

O Security Advisor retornou, entre outros:
- 17 tabelas com RLS habilitado e sem políticas, incluindo `biometria`, `funcionarios`, `usuarios_permissoes`, `google_drive_tokens` e `fast_usuarios_autorizados`.
- 9 funções com `search_path` mutável.
- 8 funções `SECURITY DEFINER` executáveis por `anon`.
- 11 funções `SECURITY DEFINER` executáveis por `authenticated`.
- Proteção contra senhas vazadas desativada.

O Performance Advisor também apontou chaves estrangeiras sem índice e muitas políticas permissivas sobrepostas. Esses achados devem ser priorizados e corrigidos em uma frente própria, com validação de dependências e testes.

Referências oficiais atuais:
- Mudança do Data API: novas tabelas podem exigir GRANT explícito para exposição; RLS e GRANT são camadas distintas. https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically
- Guia oficial de segurança do Data API: https://supabase.com/docs/guides/api/securing-your-api

### Limites desta auditoria

- Não foram feitas operações INSERT, UPDATE, DELETE, DDL ou mudanças de políticas.
- Não foram lidos valores pessoais de clientes, motoristas ou funcionários.
- Contagens e metadados foram consultados; os backups do schema `copias` precisam de inventário separado.
- Os Advisors são alertas automatizados e exigem análise contextual antes de aplicar correções.


### Confirmação de privilégios efetivos e Storage

A consulta de `information_schema.role_table_grants` confirmou que o papel `anon` possui privilégios de leitura e escrita em várias tabelas FAST, incluindo `SELECT, INSERT, UPDATE, DELETE` em `rotas`, `despesas`, `clientes`, `motoristas`, `destinos`, `sequencias_itens` e outras. Em conjunto com as políticas permissivas `PUBLIC/anon` observadas, isso confirma exposição efetiva pela camada SQL/Data API, não apenas um alerta teórico de RLS.

No Storage, as políticas atuais do bucket `rotas-fotos` permitem:
- leitura a `PUBLIC`;
- upload a `anon,authenticated`;
- atualização a `anon,authenticated`;
- exclusão a `anon,authenticated`.

O bucket `suporte` também possui leitura e upload para `anon,authenticated`. O impacto deve ser avaliado com urgência, especialmente para fotos de comprovantes e entregas. Não foi baixado nem aberto qualquer arquivo pessoal durante esta auditoria.

### Backups existentes no banco

Foi encontrado o schema `copias` com 12 tabelas de backup de `rotas` e `sequencias_itens`, datadas entre 13/11/2026 e 24/11/2026. Elas têm RLS habilitado sem políticas, segundo o Advisor. A existência dessas cópias é positiva, mas não substitui um backup completo e uma restauração testada; não se deve remover ou modificar essas tabelas durante a migração.


## 12. Auditoria da nova aplicação e Vercel

### Next.js disponível

Foi localizada uma versão recente do `nextapp` na branch de trabalho `arena/55ce0da7-fastservicosapp`, com Next.js 16.4.6, React 19 e Tailwind 4. O histórico de deploy registra uma entrega descrita como paridade de funcionalidades com o PWA: CRUD de rotas, agrupamento/desmembramento, múltiplos destinos, pagamentos/execução, recibos/PIX, rastreamento, relatórios, clientes, motoristas, despesas, área protegida e configurações da empresa.

Isso torna o `nextapp` um candidato funcional importante para a base do FAST Log 4.0, mas ainda não está aprovado para substituir o legado.

### Bloqueio de segurança na implementação atual

O arquivo `nextapp/src/lib/supabase.ts` da revisão analisada contém chave pública publishable e chave legacy anon no servidor, e suas funções de escrita executam INSERT/PATCH/DELETE usando explicitamente a chave anon. O comentário do código reconhece que a escrita depende de políticas RLS que permitam escrita com anon.

A chave pública em si não é segredo; o problema é a combinação com permissões abertas de produção. A nova aplicação não deve perpetuar esse modelo. A camada de escrita precisa operar com sessão do usuário e RLS restritiva, ou com backend privilegiado que valide autorização por operação. Nunca colocar service-role/secret key em navegador.

Também há limites fixos nas consultas (por exemplo, totais limitados a 20.000 e pendências a 1.000) que precisam ser removidos ou substituídos por agregação/paginação confiável para que dashboards não apresentem totais incompletos.

### Estado Vercel observado

O projeto Vercel `fastlog` foi encontrado com framework Next.js, mas `live=false`. O deployment mais recente desse projeto, associado à branch desta documentação, foi cancelado; deployments anteriores da branch `arena/55ce0da7-fastservicosapp` aparecem como READY, porém sem alvo `production` (`target=null`). Portanto, esses registros não comprovam que o FAST Log 4.0 esteja publicado em produção.

A branch de documentação gerou previews cancelados e não foi promovida nem publicada em produção. Nenhuma configuração do projeto Vercel foi alterada.

### Diretriz para escolha da base

- `nextapp`: candidato principal para auditoria de paridade funcional e reaproveitamento dos fluxos já implementados.
- `meu-app`: referência visual alternativa, mas não deve ser escolhida apenas pela aparência sem comprovar funcionalidades reais, autenticação, dados e integrações.
- `index.html`: fonte de verdade funcional até cada domínio migrado ser homologado.

A escolha final deve ser feita por matriz comparativa de cobertura funcional, segurança, integridade de dados, experiência visual, testes e capacidade de rollback — não por preferência de framework ou aparência isolada.


### Origem do modelo de escrita anônima no código novo

O arquivo `nextapp/sql/rls-writes.sql` da branch `arena` confirma a origem da configuração: ele concede `INSERT, UPDATE, DELETE` em todas as tabelas do schema `public` ao papel `anon` e cria políticas `FOR ALL USING (true) WITH CHECK (true)` para clientes, motoristas, despesas, rotas, pagamentos e PIX. O próprio comentário do arquivo explica que o app usa a chave anon e que as políticas abertas foram criadas para permitir o CRUD.

Essa decisão não é aceitável como arquitetura final do FAST Log 4.0. A chave anon/publishable é pública por definição; esconder seu uso no servidor Next.js não transforma o papel `anon` em identidade confiável. O modelo correto deve autenticar o usuário final e aplicar autorização por perfil, módulo e registro, com RLS restritiva e validação no servidor. As permissões de banco devem ser mínimas e concedidas tabela a tabela.

**Prioridade de correção:** preparar uma matriz de acesso e uma migração de políticas substitutas em homologação, testar os cinco aplicativos e os fluxos de clientes/solicitações antes de retirar as políticas abertas de produção. A mudança deve ser coordenada para não quebrar o app legado nem deixar janela de acesso indevido.


### Confirmação de buckets públicos e estado de autorização

A consulta somente leitura a `storage.buckets` confirmou que os buckets `rotas-fotos` e `suporte` estão marcados como `public=true`. Somado às políticas abertas de Storage já registradas, isso confirma que os arquivos desses buckets devem ser tratados como publicamente acessíveis até que uma revisão de classificação e acesso seja concluída.

Contagens adicionais, sem leitura de conteúdo:
- `fast_usuarios_autorizados`: 1 registro.
- `suporte_admins`: 1 registro.
- `usuarios_permissoes`: 0 registros.
- `funcionarios`: 0 registros.
- `motorista_acessos`: 0 registros.
- `dispositivos`: 17 registros.

O sistema atual, portanto, depende de uma lista pequena de usuários autorizados e não apresenta ainda uma matriz populada de permissões por funcionário/módulo nas tabelas consultadas. A nova matriz de autorização deve ser desenhada sem assumir que esses cadastros vazios representam ausência de usuários ou de acessos locais.


## 13. Schema físico conferido no Supabase (consulta somente leitura)

### Tabelas públicas encontradas

O schema `public` do projeto FAST contém 32 tabelas:

`rotas`, `despesas`, `sequencias_itens`, `dados_empresa`, `destinos`, `clientes`, `motoristas`, `rh`, `despesas_empresa`, `funcionarios`, `usuarios_permissoes`, `biometria`, `google_drive_tokens`, `fast_usuarios_autorizados`, `fotos_drive`, `fast_config`, `suporte_admins`, `suporte_conteudo`, `suporte_chamados`, `suporte_mensagens`, `motorista_fotos`, `rastreamento`, `motorista_acessos`, `solicitacoes`, `cadastros_clientes`, `pagamento_config`, `pagamentos_clientes`, `precos_publicos`, `dispositivos`, `fast_eventos`, `pix_cobrancas`, `fast_apagados`.

**Não existe atualmente uma tabela pública chamada `FAST SERVICOS`** no projeto consultado. O código legado contém fallback/bridge com esse nome lógico; a migração precisa localizar de onde os dados dessa bridge ainda podem vir (backup, dispositivo, exportação ou versão antiga) antes de assumir que as coleções vazias estão perdidas. As tabelas `fast_config` e `fast_eventos` existem, mas não devem ser tratadas como substitutas sem verificar o contrato e os registros.

### Contagens exatas repetidas

Consulta `COUNT(*)` repetida no banco:

| Tabela | Total |
|---|---:|
| `rotas` | 1.517 |
| `sequencias_itens` | 1.228 |
| `clientes` | 201 |
| `destinos` | 691 |
| `despesas` | 255 |
| `fotos_drive` | 2.834 |
| `fast_apagados` | 1.581 |
| `dados_empresa` | 1 |
| `solicitacoes` | 8 |
| `cadastros_clientes` | 1 |
| `motoristas` | 0 |
| `rh` | 0 |
| `despesas_empresa` | 0 |
| `funcionarios` | 0 |
| `usuarios_permissoes` | 0 |
| `biometria` | 0 |
| `motorista_acessos` | 0 |
| `motorista_fotos` | 0 |
| `rastreamento` | 0 |
| `pagamentos_clientes` | 0 |
| `pix_cobrancas` | 0 |

A contagem estimada retornada pelo catálogo em `sequencias_itens` difere da contagem exata; para reconciliação e aceite, usar sempre `COUNT(*)` ou contagem por lotes com snapshot consistente, nunca a estimativa do catálogo.

### Colunas físicas que precisam entrar no mapa de transformação

- `rotas`: `id`, `cliente`, `origem`, `destino`, `data`, `tipovolume`, `qtdmercadorias`, `pagamento`, `status`, `statusexecucao`, `valor`, `descricao`, `whatsapp_message_id`, `origem_importacao`, `updated_at`, `fotos_refs`, `codigo_rastreio`, `tipo`, `destinofinal`, `solicitado_em`, `canal_solicitacao`, `pagamento_em`, `origem_endereco`, `servico`, `coleta_ordem`.
- `sequencias_itens`: `id`, `data_seq`, `rota_id`, `cliente`, `origem`, `destino`, `status`, `obs`, `foto`, `fotos` JSONB, `extras` JSONB, `updated_at`, `valor`, `motorista`, `motorista_id`, `chegada_em`, `data_conclusao`, `codigo_rastreio`, `tipo`, `destinofinal`, `origem_endereco`, `servico`, `coleta_ordem`.
- `clientes`: `id`, `dados` JSONB, `updated_at`, `nome` e `telefone` gerados a partir do JSON.
- `motoristas`, `rh`, `despesas_empresa`: `id`, `dados` JSONB, `updated_at`.
- `destinos`: `id`, `destino`, `endereco`, `bairro`, `telefone`, `endereco_obj` JSONB, `usado_em`, `ultima_uso`, `updated_at`, `nome`, `local`.
- `despesas`: `id`, `descricao`, `local`, `categoria`, `data`, `valor`, `updated_at`, `forma_pgto`, `nome_cartao`.
- `dados_empresa`: `id`, dados cadastrais/fiscais e contatos em colunas `emp_*`, `emp_logourl`, `updated_at`.
- `fotos_drive`: `ref` (PK), `drive_id`, `item_id`, `nome`, `created_at`.
- `fast_apagados`: `id`, `tabela`, `registro_id`, `nome`, `apagado_em`.

A tabela `despesas` tem também `forma_pgto` e `nome_cartao`, que precisam ser preservados mesmo que o conversor antigo não os inclua em todas as rotas de escrita. A tabela `rotas` contém campos adicionais de rastreio, solicitação, pagamento e ordem de coleta; o conversor deve ser confrontado com a tabela física para evitar perda de colunas que não aparecem no objeto básico.

### Relacionamentos físicos

A consulta de chaves estrangeiras encontrou somente três vínculos no schema público:
- `biometria.funcionario_id → funcionarios.id`
- `usuarios_permissoes.funcionario_id → funcionarios.id`
- `suporte_mensagens.chamado_id → suporte_chamados.id`

Não há FK física entre `sequencias_itens.rota_id` e `rotas.id`, nem entre `sequencias_itens.motorista_id` e `motoristas.id`. Esses vínculos são mantidos pela aplicação e precisam de reconciliação por ID antes de criar constraints no novo modelo. Não adicionar FKs em produção sem relatório de órfãos e plano de reparo.

### Consequência para a migração

O banco atual é parcialmente normalizado: parte dos domínios está em colunas e parte em JSONB, enquanto vários relacionamentos operacionais são lógicos e não garantidos por constraints. A nova arquitetura deve introduzir integridade referencial gradualmente, primeiro medindo órfãos e duplicidades e depois validando constraints em homologação.


## 14. Auditoria ampliada de privilégios e funções RPC

### Grants amplos

A consulta a `information_schema.role_table_grants` encontrou privilégios extensos para `anon` e `authenticated` em praticamente todas as tabelas públicas: em diversos casos `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE`. Isso amplia o impacto potencial de uma policy permissiva e exige revisar também grants de schema, sequências, funções e Storage. RLS não é substituto para privilégio mínimo.

### Funções SECURITY DEFINER

Foram identificadas funções `SECURITY DEFINER` com execução permitida a `anon`, entre elas:
- `cliente_atualizar_dados`: verifica `auth.uid()` e e-mail antes de atualizar cadastro próprio; o guard deve ser mantido e testado.
- `fast_eh_admin`: retorna booleano com base no e-mail do JWT e na tabela `suporte_admins`; não retorna a lista de administradores, mas precisa ser usada somente como verificação auxiliar.
- `fast_registrar_apagado`: trigger que registra exclusões em `fast_apagados` e remove tombstones com mais de 45 dias. A retenção de 45 dias precisa ser revista, pois pode ser curta para reconciliação de migração e recuperação.
- `rastrear`: expõe estado de rota/entrega por código de rastreio. A consulta pública pode ser uma funcionalidade desejada, mas a resposta deve revelar apenas os dados mínimos e o código deve ter entropia suficiente.
- `suporte_abrir`, `suporte_enviar`, `suporte_lidas`, `suporte_meus`: RPCs públicas de suporte baseadas em chave de chamado.

**Risco específico no suporte:** `suporte_enviar` e `suporte_lidas` localizam o chamado somente pela chave recebida; não verificam identidade do autor. `suporte_meus` aceita uma lista de chaves fornecida pelo cliente. A chave precisa ser tratada como segredo de capacidade, gerada com entropia criptográfica, armazenada com proteção e nunca exposta em logs/URLs. A revisão deve incluir rate limiting, expiração/rotação, comparação em tempo constante quando aplicável, limites de tentativas e autorização do canal. Não mudar a experiência do suporte antes de testar os aplicativos Cliente e Motorista.

### Storage

Políticas confirmadas:
- `rotas-fotos`: SELECT público; INSERT, UPDATE e DELETE para `anon,authenticated`.
- `suporte`: SELECT e INSERT para `anon,authenticated`.

Ambos os buckets estão com `public=true`. Para fotos operacionais, a proposta é bucket privado com URLs assinadas e políticas por usuário/empresa/rota. Para anexos de suporte, leitura deve ser autorizada pela chave do chamado ou identidade autenticada, sem listagem ampla. A migração deve manter os objetos e URLs antigos até validar todos os consumidores.

### Plano de correção de segurança — sem execução em produção

1. Congelar a ampliação de grants e políticas abertas; não adicionar novas tabelas com escrita para `anon`.
2. Inventariar todas as operações de cada app (FAST, Rotas, Despesas, Cliente e Motorista), inclusive telas públicas de solicitação, rastreio e suporte.
3. Definir identidades: usuário interno autenticado, motorista, cliente, visitante público e integração de serviço.
4. Criar políticas substitutas em homologação, com testes negativos por papel e por tabela.
5. Migrar fotos para acesso privado por etapas, com URL assinada e fallback temporário controlado.
6. Retirar grants e policies abertas somente depois que todas as versões suportadas dos apps estiverem usando autenticação e autorização compatíveis.
7. Monitorar falhas 401/403, uploads, solicitações e suporte; manter rollback testado.

Não executar revogação global de privilégios, remoção de políticas ou mudança de bucket diretamente em produção sem essa sequência.


## 15. Triggers, índices e geração de IDs

### Triggers encontrados

- `clientes`: carimbo manual em UPDATE; grava tombstone após DELETE; bloqueio adicional de exclusão em massa.
- `destinos`: carimbo manual em UPDATE; normalização/compatibilidade de nome em INSERT/UPDATE; política de “mais novo vence” em UPDATE; grava tombstone após DELETE; bloqueio de exclusão em massa.
- `rotas`: atualiza `updated_at` em INSERT/UPDATE; protege alteração de pagamento em UPDATE; bloqueio de exclusão em massa.
- `sequencias_itens`: atualiza `updated_at` em INSERT/UPDATE; bloqueio de exclusão em massa.
- `despesas`: atualiza carimbo de data em INSERT/UPDATE.

Os triggers de proteção são parte do comportamento de produção e precisam ser reproduzidos ou substituídos por regras explícitas e testadas. Não removê-los na migração inicial.

### Tombstones e retenção

A função `fast_registrar_apagado` grava `tabela`, `registro_id`, `nome` e `apagado_em` em `fast_apagados`, mas elimina automaticamente registros com mais de 45 dias. Como há 1.581 tombstones atualmente, é necessário exportar e reconciliar esse histórico antes de qualquer mudança. Para o novo sistema, a retenção deve ser longa o suficiente para cobrir dispositivos offline, restauração de backup e janela de rollback; definir prazo com operação e política de dados.

### Índices observados

Os índices operacionais específicos identificados incluem:
- `rotas_codigo_rastreio_uk`: único em `upper(codigo_rastreio)` quando não nulo.
- `seq_codigo_rastreio_ix`: índice em `upper(codigo_rastreio)` de `sequencias_itens`.
- Índices por `updated_at` em `rotas`, `sequencias_itens`, `despesas` e `destinos`.
- `fast_apagados_em_idx`: índice por data de exclusão.

Não criar índices únicos em cliente/destino por nome antes de classificar duplicidades reais, homônimos e variações legítimas.

### Sequências e IDs

O catálogo de sequências públicas mostrou somente `fast_apagados_id_seq`, `suporte_chamados_id_seq` e `suporte_mensagens_id_seq`. As tabelas principais de rotas, clientes, destinos, despesas, motoristas e RH têm PK bigint sem default de sequência no schema consultado. Portanto, os IDs são fornecidos pela aplicação ou por mecanismo externo; a migração não pode assumir que são IDs SERIAL/IDENTITY convencionais. Preservar os IDs existentes e identificar o algoritmo gerador no código antes de criar novos registros ou alterar PKs.


## 16. Primeira validação de integridade referencial e cadastros (somente leitura)

Foram executadas consultas de diagnóstico sem alterar registros:

| Verificação | Resultado |
|---|---:|
| Itens de Rotas do Dia sem `rota_id` | 13 |
| Itens com `rota_id` sem rota correspondente | 44 |
| Total de itens sem rota correspondente | 57 |
| Itens órfãos com status concluído/concluída | 53 |
| Itens órfãos com status `EM ROTA` | 4 |
| Rotas sem código de rastreio | 5 |
| Clientes sem nome nos campos JSON conhecidos | 0 |
| Destinos sem nome nos campos conhecidos | 0 |
| Referências Drive sem `drive_id` | 0 |
| Tombstones sem `registro_id` | 0 |

Os 57 itens sem rota correspondente apresentam `updated_at` entre 24/11/2026 e 24/12/2026. A distribuição de status é: 47 `CONCLUÍDA`, 6 `Concluído` e 4 `EM ROTA`. Nenhum dos 44 itens com `rota_id` ausente da tabela `rotas` encontrou tombstone de rota correspondente ainda retido em `fast_apagados`.

**Interpretação:** não é possível concluir que sejam registros descartáveis. A retenção automática de tombstones por 45 dias pode explicar parte da ausência de correspondência; os 4 itens `EM ROTA` merecem conciliação prioritária com o histórico operacional e dispositivos antes de qualquer ação. Os 13 itens sem `rota_id` podem representar fluxos válidos do legado, registros importados ou inconsistência; precisam ser classificados individualmente.

### Duplicidades por nome

- `destinos`: nenhum grupo repetido pelo nome normalizado nos campos `destino/nome/local` nessa consulta.
- `clientes`: 6 grupos com nome normalizado repetido, totalizando 6 registros excedentes em relação a um por nome.

Nome igual não prova duplicidade: clientes podem ser homônimos, filiais ou cadastros distintos. Não mesclar nem excluir. Próxima etapa é comparar documento, telefone, e-mail, endereço e vínculos de rota, com os valores mascarados no relatório.

### Registros adicionais de autoatendimento

O banco contém 8 `solicitacoes` e 1 `cadastros_clientes`. Esses registros devem ser incluídos na migração e associados aos respectivos usuários por `user_id`; não misturar automaticamente `cadastros_clientes` com a coleção operacional `clientes` sem regra de reconciliação.

### Ações de correção permitidas nesta fase

Somente classificar, reconciliar e gerar relatórios. Não:
- apagar os 57 itens órfãos;
- criar rotas artificiais para satisfazer FK;
- mesclar clientes com nomes repetidos;
- remover códigos de rastreio vazios;
- alterar estados de execução.

A integridade do legado deve ser preservada exatamente antes de normalizar as relações no modelo novo.


## 17. Inventário de arquivos no Supabase Storage

Consulta somente metadados de `storage.objects`, sem abrir ou baixar arquivos:

| Bucket | Arquivos | Tamanho total |
|---|---:|---:|
| `rotas-fotos` | 2.632 imagens | 909.817.253 bytes (aprox. 0,91 GB) |
| `suporte` | 2 imagens | 270.534 bytes |

Verificações:
- Nenhum objeto sem metadado de tamanho.
- Nenhum objeto com tamanho zero.
- Nenhum nome repetido dentro do mesmo bucket.
- `fotos_drive` contém 2.834 referências; 105 valores de `drive_id` aparecem em mais de uma referência.

A diferença entre 2.834 referências Drive e 2.632 objetos Storage não prova perda: são sistemas e chaves diferentes. Os 105 IDs repetidos podem ser reutilização legítima do mesmo arquivo ou duplicidade de cadastro. A migração deve produzir uma tabela de reconciliação por referência/arquivo e nunca remover arquivos com base apenas nessa diferença.

O tamanho aproximado de 0,91 GB precisa ser considerado em backup, custo, tempo de migração e janela de sincronização. O plano de arquivos deve usar lotes, checksums, retomada, registro de origem/destino e validação de download após cópia. Não tornar buckets privados nem mover objetos antes de atualizar os consumidores e testar URLs assinadas em homologação.


## 18. Verificação complementar de Vercel — 25/12/2026

Correção e refinamento do diagnóstico de deploy:

- O projeto Vercel `fastlog` continua retornando `live=false` no campo do projeto, e seu deployment mais recente da branch documental foi cancelado pelo Ignored Build Step (exit code 0). Isso é esperado para uma alteração somente de documentação e não representa falha de build da aplicação.
- Existe, porém, um deployment de produção READY associado ao projeto: nome `fast-next`, alias `fast-next-eight.vercel.app`, branch `arena/55ce0da7-fastservicosapp`, commit `28bd93a680ccf52295217d41a754359cd9d781f6`. Portanto, não se deve afirmar que não existe deployment de produção; há uma publicação de produção anterior/atual com nome `fast-next`.
- A configuração do projeto informa SSO Protection habilitada para todos os deployments exceto domínios customizados. O domínio alias listado deve ser testado em navegador real e em sessão anônima antes de concluir como clientes e motoristas acessam o aplicativo.
- O deployment documental `fast-log-4/migration-foundation` ficou CANCELED porque o comando de Ignored Build Step retornou 0; nenhuma compilação do novo código foi iniciada.
- O Vercel Runtime Errors não retornou clusters de erros nos últimos 7 dias. A consulta de logs individuais para 30 minutos também não retornou warnings/errors. No plano atual, logs individuais têm retenção curta; ausência de logs não comprova ausência de falhas em todo o período.

**Ação pendente:** auditar o deployment `fast-next` em produção (login, API, permissões, módulos e navegação) sem realizar operações de escrita. O deployment não foi alterado nem promovido nesta etapa.


## 13. Auditoria aprofundada de autorização — segunda leitura somente leitura

### Modelo de autorização que existe hoje

O banco tem:
- `fast_usuarios_autorizados`: 1 registro; coluna `email`.
- `suporte_admins`: 1 registro; coluna `email`.
- `usuarios_permissoes`: 0 registros; colunas `funcionario_id`, `modulo`, `permissao`, `ativo`.
- `funcionarios`: 0 registros; colunas de identificação, setor, matrícula, cargo e status.
- `motorista_acessos`: 0 registros; contém `username`, `salt`, `hash`, `motorista_id` e `active`.
- `dispositivos`: 17 registros; possui identificação do usuário/aplicativo, plataforma, informações do dispositivo, último acesso e revogação.

As funções `fast_autorizado()` e `fast_eh_admin()` são `SECURITY DEFINER` e consultam listas de e-mail para validar usuário autorizado/admin. `fast_autorizado()` exige `auth.uid()` e e-mail presente em `fast_usuarios_autorizados`. `fast_eh_admin()` verifica o e-mail do JWT contra `suporte_admins`.

A função `fast_cliente_nome()` relaciona o e-mail autenticado ao campo `dados.email` do cliente. A função `cliente_atualizar_dados()` atualiza o cadastro do cliente autenticado em `cadastros_clientes` e também em `clientes`, procurando o mesmo e-mail. Essa é uma integração importante do portal Cliente e deve ser preservada na nova autorização.

### Grants excessivos encontrados

A consulta de privilégios confirma que:
- `anon` possui 197 concessões de privilégio em 32 tabelas públicas.
- `authenticated` possui 210 concessões em 30 tabelas públicas.
- Os privilégios incluem `TRUNCATE`, além de INSERT/UPDATE/DELETE/SELECT em objetos que não devem ser presumidos como necessários a todos os perfis.

A presença de GRANT não significa que toda operação passe pela RLS: privilégios como TRUNCATE não são limitados por políticas de linha. Por isso, a revisão de grants é tão importante quanto a revisão das policies. O papel `anon` não deve ter permissões de escrita em tabelas operacionais ou administrativas.

### Mapa de políticas abertas (resumo)

A consulta de `pg_policies` identificou condições `true` em políticas de tabelas como clientes, despesas, dispositivos, eventos, acessos/fotos de motorista, motoristas, pagamentos, PIX, rastreamento, itens de sequência e conteúdo de suporte. Em outras tabelas, as políticas são restritas a `authenticated`, mas isso não garante por si só autorização por setor ou por registro.

### Direção de segurança do FAST Log 4.0

1. Usuários internos devem autenticar-se individualmente por Supabase Auth; o e-mail autorizado é um atributo de vínculo, não a única barreira de segurança.
2. Perfis, funções e permissões por módulo devem ser explícitos e auditáveis.
3. O administrador pode conceder/revogar acesso por módulo; o sistema deve negar por padrão.
4. O portal Cliente deve acessar apenas seu próprio cadastro, solicitações, cobranças e rastreio permitido.
5. O portal Motorista deve acessar apenas as rotas/itens atribuídos ao seu vínculo autenticado e os próprios arquivos.
6. RH deve ser isolado de usuários sem permissão de RH; documentos pessoais e dados bancários exigem acesso mínimo.
7. Financeiro deve ser isolado por permissões específicas, com trilha de auditoria.
8. Rotas e operação devem separar leitura, criação, edição, conclusão e exclusão; exclusão em massa deve exigir papel elevado e confirmação adicional.
9. Rastreamento público deve retornar somente os campos necessários ao código de rastreio, por função controlada, sem expor tabelas de localização.
10. Storage deve usar buckets privados por padrão, URLs assinadas com expiração e políticas por proprietário/registro. A alteração para privado precisa ocorrer em janela planejada e após testar todos os aplicativos.
11. `service_role`/secret key nunca deve chegar ao browser; operações privilegiadas ficam no servidor e validam identidade/permissão.
12. Todas as operações sensíveis registram ator, ação, entidade, ID, horário, resultado e correlação, sem armazenar segredos nos logs.

### Plano de endurecimento em fases

- **A0 — Contenção planejada:** inventariar chamadas públicas legítimas (portal cliente, rastreio, solicitação, suporte), testar acesso com usuários dedicados e desenhar policies substitutas. Não remover acesso ainda.
- **A1 — Autenticação:** criar usuários de homologação para admin, operação, financeiro, RH, motorista e cliente; mapear cada identidade a um perfil e vínculo.
- **A2 — RLS:** criar policies restritivas e grants mínimos em ambiente isolado; testar cada endpoint e fluxo dos cinco aplicativos.
- **A3 — Storage:** classificar arquivos, migrar para buckets privados, testar URLs assinadas e compatibilidade offline/Drive.
- **A4 — Corte controlado:** ativar as novas policies por módulo em janela monitorada, com plano de rollback e teste pós-implantação.
- **A5 — Remoção de privilégios antigos:** retirar permissões anon e policies abertas somente após provar que não há dependência de produção.

**Nenhuma dessas fases foi aplicada no banco de produção.** Esta seção é diagnóstico e desenho, não uma migração executada.
