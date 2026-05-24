#!/usr/bin/env bash
# Claude Code + CCR + OpenRouter Budget Mode Setup
# Usage:
#   ./setup.sh                          # prompts for OpenRouter API key
#   ./setup.sh sk-or-v1-YOUR_KEY_HERE   # key as argument (for scripted deploys)

set -e

BLUE='\033[0;34m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info()    { echo -e "${BLUE}[INFO]${NC} $1"; }
success() { echo -e "${GREEN}[OK]${NC}   $1"; }
warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
error()   { echo -e "${RED}[ERR]${NC}  $1"; exit 1; }

DOTFILES_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║   Claude Code + CCR + OpenRouter — Setup Script     ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""

# ── 1. OpenRouter API key ─────────────────────────────────────────────────────
if [[ -n "$1" ]]; then
    OR_KEY="$1"
    info "Using OpenRouter key from argument: ${OR_KEY:0:12}..."
else
    echo -n "Enter your OpenRouter API key (sk-or-v1-...): "
    read -r OR_KEY
fi
[[ "$OR_KEY" != sk-or-v1-* ]] && error "Key must start with 'sk-or-v1-'"
success "OpenRouter key accepted"

# ── 2. Prerequisites ──────────────────────────────────────────────────────────
info "Checking prerequisites..."

command -v node >/dev/null 2>&1 || error "Node.js not found. Install it first: https://nodejs.org (or use nvm)"
command -v npm  >/dev/null 2>&1 || error "npm not found."
command -v claude >/dev/null 2>&1 || error "Claude Code CLI not found. Install it first: npm install -g @anthropic-ai/claude-code"
command -v jq >/dev/null 2>&1 || error "jq not found. Install it first: apt-get install -y jq (or brew install jq)"

NODE_VER=$(node --version)
NPM_VER=$(npm --version)
CLAUDE_VER=$(claude --version 2>/dev/null | head -1 || echo "unknown")
success "Node $NODE_VER | npm $NPM_VER | Claude Code $CLAUDE_VER"

# ── 3. Install CCR ────────────────────────────────────────────────────────────
info "Installing Claude Code Router (CCR)..."
npm install -g @musistudio/claude-code-router >/dev/null 2>&1
command -v ccr >/dev/null 2>&1 || error "CCR install failed"
CCR_VER=$(ccr -v 2>/dev/null | grep -oP 'version: \K.*' || echo "installed")
success "CCR $CCR_VER"

# ── 4. Copy Claude config files ───────────────────────────────────────────────
info "Installing Claude config files to ~/.claude/..."

mkdir -p ~/.claude/agents ~/.claude/skills ~/.claude/commands ~/.claude/templates

cp "$DOTFILES_DIR/claude/CLAUDE.md"              ~/.claude/CLAUDE.md
cp "$DOTFILES_DIR/claude/agents/"*.md            ~/.claude/agents/
cp "$DOTFILES_DIR/claude/skills/"*.md            ~/.claude/skills/
cp "$DOTFILES_DIR/claude/commands/"*.md          ~/.claude/commands/
cp "$DOTFILES_DIR/claude/templates/"*.md         ~/.claude/templates/

success "Claude config files installed"

# ── 4b. Build budget-bridge MCP server ───────────────────────────────────────
info "Building budget-bridge MCP server..."
MCP_DIR="$DOTFILES_DIR/mcp/budget-bridge"
( cd "$MCP_DIR" && npm install --silent && npm run build --silent ) \
    || error "budget-bridge build failed — check $MCP_DIR"
MCP_ENTRY="$MCP_DIR/dist/index.js"
[[ -f "$MCP_ENTRY" ]] || error "budget-bridge build produced no dist/index.js"
success "budget-bridge built"

# ── 4c. Register MCP in ~/.claude.json ───────────────────────────────────────
info "Registering budget-bridge in ~/.claude.json..."
CLAUDE_JSON="$HOME/.claude.json"
[[ -f "$CLAUDE_JSON" ]] || echo '{}' > "$CLAUDE_JSON"
cp "$CLAUDE_JSON" "$CLAUDE_JSON.backup.$(date +%s)"
jq --arg entry "$MCP_ENTRY" \
   '.mcpServers = (.mcpServers // {}) | .mcpServers["budget-bridge"] = {"type":"stdio","command":"node","args":[$entry]}' \
   "$CLAUDE_JSON" > "$CLAUDE_JSON.tmp" && mv "$CLAUDE_JSON.tmp" "$CLAUDE_JSON" \
   || error "Failed to update ~/.claude.json"
success "budget-bridge registered in ~/.claude.json (node $MCP_ENTRY)"

# ── 5. CCR config ─────────────────────────────────────────────────────────────
info "Creating CCR config with your API key..."

mkdir -p ~/.claude-code-router
sed "s/OPENROUTER_API_KEY_PLACEHOLDER/$OR_KEY/" \
    "$DOTFILES_DIR/ccr/config.template.json" \
    > ~/.claude-code-router/config.json

success "CCR config written to ~/.claude-code-router/config.json"

# ── 6. .bashrc additions ──────────────────────────────────────────────────────
info "Adding claude-budget function to ~/.bashrc..."

BASHRC="$HOME/.bashrc"
[[ ! -f "$BASHRC" ]] && touch "$BASHRC"

# Remove any previous version of these blocks to avoid duplicates
sed -i '/# === CLAUDE BUDGET MODE START ===/,/# === CLAUDE BUDGET MODE END ===/d' "$BASHRC"

cat >> "$BASHRC" << BASHRC_BLOCK

# === CLAUDE BUDGET MODE START ===
export OPENROUTER_API_KEY="$OR_KEY"

# Normal usage : claude   → Anthropic Pro direct (full quality)
# Budget usage : cb       → CCR → OpenRouter (Qwen3 Coder, ~\$0.00001/req)
claude-budget() {
  if ! ccr status >/dev/null 2>&1; then
    echo "Starting CCR..."
    ccr start >/dev/null
    sleep 1
  fi
  echo ""
  echo "╔══════════════════════════════════════════════════════════════╗"
  echo "║  🪙  BUDGET MODE — all calls route to free OpenRouter models  ║"
  echo "║      Default: Qwen3 Coder 480B   |   Think: GLM 4.5 Air      ║"
  echo "║      Long ctx: DeepSeek V3       |   Pro subscription: BYPASS ║"
  echo "╚══════════════════════════════════════════════════════════════╝"
  echo ""
  ( eval "\$(ccr activate)" && claude "\$@" )
}
alias cb='claude-budget'
# === CLAUDE BUDGET MODE END ===
BASHRC_BLOCK

success ".bashrc updated"

# ── 7. Start CCR ──────────────────────────────────────────────────────────────
info "Starting CCR server..."
ccr start >/dev/null 2>&1 || true
sleep 1
ccr status 2>&1 | grep -E "Status|Port" | sed 's/^/        /'

# ── 8. Verify routing ─────────────────────────────────────────────────────────
info "Testing OpenRouter connection..."
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST https://openrouter.ai/api/v1/chat/completions \
    -H "Authorization: Bearer $OR_KEY" \
    -H "Content-Type: application/json" \
    -d '{"model":"qwen/qwen3-coder","max_tokens":5,"messages":[{"role":"user","content":"OK"}]}')

if [[ "$HTTP_CODE" == "200" ]]; then
    success "OpenRouter API key valid, Qwen3 Coder responds ✅"
else
    warn "OpenRouter test returned HTTP $HTTP_CODE — check key or credit balance"
fi

# ── Done ──────────────────────────────────────────────────────────────────────
echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║   Setup complete! Run: source ~/.bashrc              ║"
echo "╠══════════════════════════════════════════════════════╣"
echo "║   claude    → Pro session (Anthropic direct)        ║"
echo "║   cb        → Budget session (OpenRouter, cheap)    ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""
echo "  Next: source ~/.bashrc && claude"
echo ""
