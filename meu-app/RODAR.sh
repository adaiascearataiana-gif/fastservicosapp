#!/usr/bin/env bash
# Script de inicialização automática — app FastServiços (Next.js) no Termux
# Roda tudo sozinho: verifica ambiente, instala o que falta, baixa o app e inicia.

set -e

echo ""
echo "========================================"
echo "  FAST SERVIÇOS — INICIALIZAÇÃO AUTOMÁTICA"
echo "========================================"
echo ""

# --- 1. Ferramentas básicas do Termux ---
echo "[1/6] Verificando ferramentas básicas..."
if ! command -v curl >/dev/null 2>&1 || ! command -v unzip >/dev/null 2>&1; then
  echo "  → Instalando git, curl, unzip..."
  pkg update && pkg upgrade -y
  pkg install -y git curl unzip bash
else
  echo "  → git, curl, unzip já instalados."
fi

# --- 2. Node.js 22 ---
echo "[2/6] Verificando Node.js..."
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" 2>/dev/null || true

NODE_MAJOR=""
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR=$(node -v | sed 's/^v//' | cut -d. -f1)
fi

if [ -z "$NODE_MAJOR" ] || [ "$NODE_MAJOR" -lt 22 ]; then
  echo "  → Instalando nvm + Node 22 (versão atual: ${NODE_MAJOR:-não instalada})..."
  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
  . "$NVM_DIR/nvm.sh"
  nvm install 22
  nvm use 22
else
  echo "  → Node já instalado: $(node -v)"
fi
echo "  → Node ativo: $(node -v) / npm $(npm -v)"

# --- 3. Baixar o app (se ainda não estiver na pasta) ---
echo "[3/6] Verificando o app..."
cd ~
if [ ! -f meu-app/package.json ]; then
  echo "  → Baixando o app (zip)..."
  curl -L -o meu-app.zip https://raw.githubusercontent.com/adaiascearataiana-gif/fastservicosapp/arena/122bc272-fastservicosapp/meu-app.zip
  unzip -o meu-app.zip
  echo "  → App baixado e descompactado."
else
  echo "  → App já presente na pasta ~/meu-app."
fi

# --- 4. Dependências ---
echo "[4/6] Verificando dependências..."
cd ~/meu-app
if [ ! -d node_modules ]; then
  echo "  → Instalando dependências (npm install) — pode levar alguns minutos..."
  npm install
  echo "  → Dependências instaladas."
else
  echo "  → Dependências já instaladas."
fi

# --- 5. Verificação do build (confere que o app é o novo) ---
echo "[5/6] Verificando o app..."
if [ -f package.json ] && grep -q "next" package.json; then
  echo "  → App Next.js detectado: $(node -p "require('./package.json').name")"
  echo "  → Credenciais Supabase: $(grep -c SUPABASE .env.local 2>/dev/null || echo 0)/2 presentes"
else
  echo "  ⚠ Não encontrei o app Next.js na pasta. Cópia incompleta?"
  exit 1
fi

# --- 6. Iniciar ---
echo "[6/6] Iniciando o app..."
echo ""
echo "========================================"
echo "  PRONTO! ABRIR NO NAVEGADOR DO CELULAR:"
echo ""
echo "    http://localhost:3000"
echo ""
echo "  (Se abre a VERSÃO ANTIGA em outro endereço,"
echo "   ignore — o novo app é este localhost:3000)"
echo "========================================"
echo ""
exec npm run dev -- -H 0.0.0.0
