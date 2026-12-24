# Comandos completos — Termux (app FastServiços Next.js)

Guia para baixar, descompactar, rodar e subir a **nova versão (Next.js)** no Termux (Android).

## 0. Pré-requisitos

- Termux instalado no celular (F-Droid ou Play Store).
- Celular com internet (o app conecta ao Supabase).

## 1. Atualizar o Termux e instalar ferramentas

```bash
pkg update && pkg upgrade -y
pkg install git curl unzip bash
```

## 2. Instalar Node.js 22 (via nvm)

O app usa **Next.js 16**, que precisa de Node 22+.

```bash
# Instalar o nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash

# Recarregar o terminal e instalar Node 22
source ~/.bashrc
nvm install 22
nvm use 22

# Verificar (deve aparecer v22.x.x)
node -v
npm -v
```

## 3. Baixar o app (zip)

```bash
# Entrar na pasta de trabalho
cd ~

# Baixar o zip do app (link do repositório)
curl -L -o meu-app.zip https://raw.githubusercontent.com/adaiascearataiana-gif/fastservicosapp/arena/122bc272-fastservicosapp/meu-app.zip

# Ou, se você já tem o arquivo no celular, apenas copie para o Termux:
#   Termux: termux-setup-storage
#   depois acesse ~/storage/... e mova o zip para ~
```

## 4. Descompactar

```bash
cd ~
unzip meu-app.zip
cd meu-app

# Conferir o que entrou
ls -la
# Deve aparecer: package.json, src/, .env.local, README.md
```

## 5. Instalar as dependências

```bash
cd ~/meu-app
npm install
```

> Se demorar ou der erro, verifique que o Node está no 22 (`node -v`).
> Se `nvm` não estiver ativo, rode `nvm use 22` antes.

## 6. Rodar o app (dev)

```bash
cd ~/meu-app
npm run dev
```

O app vai subir na porta **3000**. Para acessar:

- **No próprio celular:** abra o navegador e digite `http://localhost:3000`
- **De outro computador na mesma rede:** use o IP do celular:

```bash
ip addr show
# copie o IP (ex.: 192.168.1.10) e acesse http://<IP>:3000
```

> Para permitir acesso de outros dispositivos, rode com o host aberto:

```bash
npm run dev -- -H 0.0.0.0
```

## 7. Rodar em produção (mais leve)

```bash
cd ~/meu-app
npm run build
npm start
# acessar http://localhost:3000
```

## 8. Variáveis de ambiente (Supabase)

O zip já contém `.env.local` com as credenciais do Supabase, então **não precisa configurar nada** para rodar localmente.

Se precisar conferir/alterar:

```bash
cat ~/meu-app/.env.local
# SUPABASE_URL=https://yhxuplhohhetzloxvgku.supabase.co/rest/v1
# SUPABASE_ANON_KEY=sb_publishable_jlsorkXci3_0Hla7gt8z1g_pe6zOT19
```

## 9. Subir o app no Vercel (opcional — para ter online)

```bash
# Instalar o CLI do Vercel
npm install -g vercel

# Autenticar (vai abrir um link no navegador para login)
vercel login

# Iniciar o deploy (na pasta do app)
cd ~/meu-app
vercel
# responda os campos: Vercel SKU (Hobby), Project Name, Root Directory = .
```

> Depois do deploy, adicione as variáveis de ambiente no painel do Vercel
> (Project Settings → Environment Variables) e faça Redeploy.

## 10. Comandos de depuração

```bash
# Verificar se o servidor está rodando
curl -s http://localhost:3000 | head -20

# Verificar a versão do Node
node -v

# Verificar se as chaves do Supabase estão no arquivo
grep SUPABASE ~/meu-app/.env.local

# Verificar se o build passa
cd ~/meu-app && npm run build
```

## 11. Resumo rápido

```bash
pkg update && pkg upgrade -y
pkg install git curl unzip bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc && nvm install 22 && nvm use 22
cd ~
curl -L -o meu-app.zip https://raw.githubusercontent.com/adaiascearataiana-gif/fastservicosapp/arena/122bc272-fastservicosapp/meu-app.zip
unzip meu-app.zip && cd meu-app
npm install
npm run dev
# Abra http://localhost:3000 no navegador do celular
```
