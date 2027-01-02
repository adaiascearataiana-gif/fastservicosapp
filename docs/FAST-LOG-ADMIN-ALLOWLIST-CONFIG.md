# FAST Log 4.0 — configuração da allowlist administrativa

Status: instrução operacional para o proprietário. Nenhum segredo ou ambiente foi alterado por este documento.

## Como a autorização funciona

A área protegida não usa mais uma senha fixa embutida no navegador. A rota valida a sessão autenticada no servidor e compara o e-mail retornado pelo provedor de autenticação com uma allowlist privada do servidor.

A variável esperada é `FAST_ADMIN_EMAILS`. Ela aceita endereços completos separados por vírgula, ponto e vírgula ou quebra de linha. A comparação ignora maiúsculas/minúsculas e espaços externos, mas exige correspondência integral do endereço. Wildcards, domínios parciais e correspondência por substring não são aceitos.

## Configuração pelo proprietário

1. No painel de hospedagem do ambiente pretendido, abra as variáveis privadas do servidor.
2. Cadastre `FAST_ADMIN_EMAILS` com um ou mais endereços completos que já tenham conta autenticada no Supabase Auth do projeto.
3. Não use prefixo `NEXT_PUBLIC_`; a variável não deve ser exposta ao navegador.
4. Não coloque o valor em arquivos versionados, issues, logs, screenshots ou mensagens.
5. Aplique a variável somente no ambiente desejado e faça o procedimento de reinicialização/rebuild exigido pelo provedor.
6. Confirme o acesso com a conta autorizada e confirme que uma conta fora da lista recebe negação.

Exemplo meramente ilustrativo de formato (não é uma conta autorizada):
```text
FAST_ADMIN_EMAILS=operador1@example.invalid;operador2@example.invalid
```

## Comportamento fail-closed

Se a variável estiver ausente, vazia, malformada ou não contiver o e-mail autenticado, o acesso administrativo permanece negado. Isso é intencional. Não contorne a proteção reintroduzindo senha fixa no frontend.

## Limites desta entrega

- Nenhum valor real foi fornecido, criado ou alterado.
- Nenhuma variável de ambiente, credencial, conta ou permissão foi modificada.
- O documento não habilita o acesso por si só.
- A configuração real continua pendente de ação do proprietário no ambiente correto.
- A validação automatizada cobre correspondência exata, comparação sem distinção de caixa, lista múltipla e rejeição de substring/sufixo/wildcard.
