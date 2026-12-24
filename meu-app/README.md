# FAST Serviços — App Next.js (nova interface)

Reformulação total do app FAST Serviços em **Next.js 16 + React 19 + Tailwind 4 + TypeScript**,
com integração ao **Supabase** para dados reais (rotas, despesas, clientes, motoristas).

## Estrutura

```
src/
├── app/
│   ├── page.tsx            # Início (dashboard com stats reais)
│   ├── rotas/page.tsx      # Rotas do Dia (filtros interativos)
│   ├── despesas/page.tsx   # Despesas (tabela + totais)
│   ├── clientes/page.tsx   # Clientes
│   ├── motoristas/page.tsx # Motoristas
│   ├── configuracoes/page.tsx
│   └── api/                # API Routes (rotas, despesas, clientes, motoristas, dashboard)
├── components/
│   ├── layout/             # AppShell, Sidebar, Header
│   └── ui/                 # Botao, Card, Badge, Input
└── lib/
    ├── supabase.ts         # Cliente PostgREST REST (server-side)
    ├── fetchData.ts        # Busca do Supabase com fallback de demonstração
    ├── data.ts             # Tipos e normalização
    └── sample.ts           # Dados de demonstração (fallback)
```

## Como rodar localmente

```bash
npm install
cp .env.example .env.local   # e preencha com suas credenciais do Supabase
npm run dev                  # http://localhost:3000
```

> Quando o Supabase não está acessível, o app exibe **dados de demonstração** com um
> badge "Dados de demonstração". Com acesso ao Supabase, os dados reais aparecem.

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `SUPABASE_URL` | URL do PostgREST, no formato `https://<projeto>.supabase.co/rest/v1` |
| `SUPABASE_ANON_KEY` | Chave publishable (anon) do projeto Supabase |

## Como publicar no Vercel

1. **Faça login** em [vercel.com](https://vercel.com) e clique em **Add New → New Project**.
2. **Conecte o repositório** do GitHub (o repo que contém este `meu-app`).
3. **Raiz do diretório:** defina como **`meu-app`** (o projeto Next.js está nesta subpasta).
4. **Framework preset:** Next.js (Vercel detecta automaticamente).
5. **Variáveis de ambiente:** em **Project Settings → Environment Variables**, adicione:
   - `SUPABASE_URL` = `https://<projeto>.supabase.co/rest/v1`
   - `SUPABASE_ANON_KEY` = `<sua chave publishable>`
6. Clique em **Deploy**. O Vercel compila e publica sozinho.
7. Quando a concluir, o app estará no endereço `https://<seu-projeto>.vercel.app`.

### (Opcional) Comunicar um domínio próprio

Em **Project Settings → Domains**, adicione seu domínio (ex.: `app.suaempresa.com`).
O Vercel configura o HTTPS automaticamente.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm start` | Rodar build de produção |
| `npm run lint` | ESLint |
