# FAST Log 4.0 — revisão de funções SECURITY DEFINER

**Projeto consultado:** `fastservicos`  
**Método:** leitura de definições, ACLs e triggers; nenhuma função foi alterada.

## Funções e uso confirmado

| Função | EXECUTE anon | EXECUTE authenticated | Evidência/uso | Decisão de migração |
|---|---:|---:|---|---|
| `cliente_atualizar_dados(...)` | Sim | Sim | App Cliente chama RPC; corpo exige `auth.uid()` e e-mail JWT | Candidata a revogar anon; manter authenticated |
| `fast_eh_admin()` | Sim | Sim | Consulta `suporte_admins` pelo e-mail JWT | Candidata a revogar anon; manter authenticated |
| `fast_registrar_apagado()` | Sim | Sim | Trigger AFTER DELETE em `clientes` e `destinos`; sem chamada direta localizada no app | Candidata a revogar execução direta; validar trigger em homologação |
| `rastrear(p_codigo)` | Sim | Sim | Widget público de rastreamento usa a RPC com chave pública | Manter anon; resposta foi desenhada para expor só dados operacionais mínimos |
| `suporte_abrir(...)` | Sim | Sim | Cria chamado e primeira mensagem; valida chave de pelo menos 16 caracteres | Manter anon enquanto o widget público depender disso; reforçar rate limit e validação |
| `suporte_enviar(...)` | Sim | Sim | Acrescenta mensagem ao chamado identificado por chave | Manter anon enquanto o widget depender disso; validar posse/chave e limitar abuso |
| `suporte_lidas(p_chave)` | Sim | Sim | Marca mensagens do usuário como lidas | Revisar autorização por chave; não revogar sem testar o widget |
| `suporte_meus(p_chaves)` | Sim | Sim | Lista chamados por chaves fornecidas ou e-mail autenticado | Revisar exposição e limites; não revogar sem testar o widget |
| `cliente_lugares()` | Não | Sim | Lista destinos para a área Cliente | Manter authenticated; avaliar escopo/necessidade de dados |
| `fast_autorizado()` | Não | Sim | Gate de acesso ao painel FAST | Manter authenticated |
| `fast_cliente_nome()` | Não | Sim | Obtém nome do cliente autenticado pelo e-mail JWT | Manter authenticated |

## Risco de search_path

As funções listadas como `SECURITY DEFINER` estavam configuradas com `search_path=public`. O Security Advisor apontou nove funções com search_path mutável, incluindo:

- `fast_bloqueia_apagada_em_massa`
- `fast_carimbo_manual`
- `fast_destinos_mais_novo_vence`
- `fast_destinos_nome_compat`
- `fast_norm`
- `fast_rotas_pagamento_protegido`
- `fast_set_updated_at`
- `fast_trava_apagar_massa`
- `fast_trava_data_itens`

A correção deve qualificar explicitamente referências a tabelas/funções e usar um search_path restrito (por exemplo, `pg_catalog`) nas funções SECURITY DEFINER. Não basta trocar a configuração: funções que hoje referenciam tabelas sem schema precisam ter o corpo revisado.

## Plano de correção seguro

1. Preservar as RPCs públicas necessárias ao rastreamento, suporte e portal do cliente.
2. Revogar `anon` somente das funções comprovadamente autenticadas, depois de testar o fluxo.
3. Restringir a execução direta da função de trigger `fast_registrar_apagado` após confirmar o comportamento dos dois triggers em homologação.
4. Reescrever funções SECURITY DEFINER com objetos qualificados e search_path restrito.
5. Rodar advisors, testar com usuário anon, authenticated, cliente, administrador e chamadas de suporte; comparar respostas esperadas.
6. Aplicar em produção somente após homologação, backup e aprovação específica do plano de corte.

## Alertas adicionais

O Security Advisor também apontou proteção contra senhas vazadas desativada. É uma configuração de Auth que deve ser habilitada e testada em ambiente controlado, considerando o fluxo atual de redefinição de senha.

**Nenhuma ACL, função, trigger, política ou configuração Auth foi modificada durante esta revisão.**
