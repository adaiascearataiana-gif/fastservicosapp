# Sessão FAST Log 4.0 — renovação segura

## Fluxo implementado

1. O login chama Supabase Auth no servidor.
2. A aplicação grava access token, refresh token e expiração em cookies separados, todos `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
3. O proxy Next.js verifica as páginas protegidas. Com menos de 60 segundos restantes, envia o refresh token ao endpoint oficial do Supabase Auth.
4. A resposta deve conter um novo access token, um novo refresh token e uma expiração válida. Os três cookies são atualizados na mesma resposta.
5. Refresh revogado/inválido encerra os cookies locais. Falhas temporárias de rede ou serviço não limpam os cookies.
6. Logout tenta revogar a sessão remota e sempre remove os três cookies locais.

## Cookies

| Cookie | Conteúdo | Finalidade |
|---|---|---|
| `fast_token` | Access token | Consultas server-side |
| `fast_refresh` | Refresh token rotacionável | Renovação server-side |
| `fast_expira_em` | Timestamp de expiração | Evitar refresh em toda navegação |

Nenhum token é colocado em `localStorage`, HTML, query string ou resposta visível ao cliente.

## Compatibilidade

Sessões antigas que possuem somente `fast_token` continuam funcionando até o token expirar. Como não existe refresh token disponível para essas sessões, o usuário precisará entrar novamente uma vez após a atualização.

## Risco de concorrência identificado

O proxy atual faz uma renovação independente por requisição. Duas abas ou duas requisições serverless podem ler o mesmo `fast_refresh` antes de qualquer resposta atualizar o cookie. Isso cria uma corrida de rotação:

1. Requisições A e B enviam o refresh token R0 quase ao mesmo tempo.
2. O Auth pode aceitar uma renovação e emitir R1; o tratamento da segunda chamada depende da política de reutilização configurada no projeto.
3. Respostas podem chegar ao navegador fora de ordem. Uma resposta atrasada pode gravar um conjunto de cookies mais antigo sobre um conjunto mais novo.
4. Um refresh token perdido/invalidado pode provocar novo login ou encerrar uma sessão que parecia válida.

Não foi demonstrado que essa corrida ocorre em todas as configurações do Supabase; é um risco técnico que precisa ser reproduzido em homologação. Um mutex em memória não é correção suficiente, pois requisições Vercel podem executar em instâncias diferentes.

## Estratégia de correção a validar

- Reproduzir concorrência com duas chamadas simultâneas usando o mesmo refresh token em um projeto Supabase isolado e registrar status, rotação e ordem das respostas sem expor tokens nos logs.
- Avaliar coordenação compartilhada e atômica por sessão, com armazenamento durável/compartilhado e expiração de lock, ou um broker de sessão server-side que serializa renovações. A escolha depende da configuração real e não deve armazenar tokens em texto aberto em logs.
- Garantir que uma resposta antiga não sobrescreva uma rotação mais recente; definir comportamento de retry e recuperação quando a resposta de Auth se perde após a rotação.
- Cobrir com testes de integração duas abas, duas instâncias, resposta fora de ordem, timeout após rotação, refresh revogado e logout concorrente.
- Não implementar lock local como se resolvesse concorrência distribuída, nem alterar configuração de produção para contornar o teste.

## Validação necessária antes da publicação

- Confirmar no projeto Supabase de homologação o comportamento de rotação, reutilização e expiração de refresh tokens.
- Testar duas abas simultâneas e duas requisições concorrentes perto da expiração.
- Testar refresh inválido, Auth indisponível, logout, sessão revogada e troca de senha.
- Confirmar que todas as páginas protegidas e futuras rotas de API passam pela mesma política de sessão.

A implementação ainda não foi validada end-to-end em uma prévia Vercel ou em um projeto Supabase isolado. Não considerar a renovação homologada em produção.


## Decisão técnica — coordenação entre instâncias (30/12/2026)

A inspeção do código confirma que `src/proxy.ts` chama `renovarSessaoSupabase(refresh)` diretamente em cada requisição que chega perto da expiração. Não existe lock, identificador de sessão, versão de rotação ou coordenação compartilhada no repositório. O timeout de 10 segundos limita a espera, mas não evita duas chamadas simultâneas.

### Por que não adicionar um mutex em memória

A Vercel pode atender requisições do mesmo navegador em instâncias diferentes. Um `Map`, variável global, promise compartilhada ou mutex dentro do processo só serializaria chamadas na mesma instância; não garante exclusão mútua distribuída. Portanto, não é uma correção aceitável.

### Requisitos mínimos para uma solução distribuída

1. Identificar cada sessão com um ID aleatório não derivado de access/refresh token e não exposto ao navegador.
2. Guardar o estado de coordenação em armazenamento compartilhado e durável, com TTL/lease, versão monotônica e operação atômica de adquirir/renovar/liberar.
3. Apenas o detentor do lease pode usar o refresh token corrente; as demais requisições aguardam ou recebem estado recuperável, sem reutilizar o token antigo.
4. Persistir a nova geração antes de disponibilizar o novo cookie ao navegador. Impedir que uma resposta atrasada grave cookies de geração anterior.
5. Definir recuperação quando o Supabase rotaciona o token, mas a resposta se perde ou a gravação compartilhada falha. Não assumir que repetir o refresh antigo é seguro.
6. Nunca registrar tokens, armazená-los em texto aberto sem avaliação de risco, ou devolver refresh token em JSON/HTML/logs.
7. Fazer logout/revogação invalidar a geração e impedir que um refresh em andamento ressuscite a sessão.
8. Ter testes de integração com duas instâncias independentes, duas abas, respostas fora de ordem, timeout pós-rotação, lease expirado, logout concorrente e falha do armazenamento.

### Alternativas a avaliar em homologação

- **Broker server-side de sessão:** mantém refresh token no servidor, em armazenamento protegido, e entrega ao navegador apenas cookie opaco HttpOnly. É a opção arquitetural mais robusta, mas requer migração coordenada de login, proxy, logout, APIs e gestão de sessão.
- **Coordenador compartilhado de rotação:** mantém cookies atuais e usa armazenamento compartilhado com operação atômica para serializar o refresh. Exige desenho cuidadoso para não persistir tokens em claro nem deixar a resposta antiga sobrescrever a nova.
- **Sem coordenação:** manter como está não resolve a corrida; não deve ser declarado homologado para uso concorrente.

Nenhuma dessas opções foi implementada nesta etapa porque o repositório não contém um armazenamento compartilhado apropriado nem um ambiente Supabase isolado para validar rotação/reutilização. Não é seguro escolher e introduzir um serviço pago ou alterar o banco de produção por inferência.

### Próxima sequência segura

1. Confirmar se há armazenamento compartilhado já contratado e disponível para o projeto, sem expor credenciais.
2. Se não houver, documentar custo e impacto antes de propor serviço novo.
3. Implementar primeiro o contrato de sessão e os testes com adaptador falso/armazenamento local de teste.
4. Homologar a semântica real de rotação no projeto isolado.
5. Só então ativar o coordenador no fluxo de login, proxy e logout.
