# Claude Code Dotfiles

Config global pentru Claude Code cu budget mode via CCR + OpenRouter.

## Ce include

- `~/.claude/CLAUDE.md` — politica globală (model strategy, agenți, budget workflow)
- `~/.claude/agents/` — advisor (Opus), executor (Sonnet), tester, reviewer, security-auditor
- `~/.claude/skills/` — multi-agent-workflow, advisor skill
- `~/.claude/commands/` — /implement, /review, /test, /audit
- `~/.claude/templates/budget-spec.md` — template pentru delegarea task-urilor la budget mode
- `~/.claude-code-router/config.json` — CCR routes (Qwen3 Coder / GLM 4.5 Air / DeepSeek V3)
- `~/.bashrc` additions — `claude-budget()` function + alias `cb`

## Setup pe VPS nou

### Prerequisite pe VPS-ul nou

```bash
# 1. Node.js (dacă nu e instalat)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc
nvm install 20

# 2. Claude Code CLI
npm install -g @anthropic-ai/claude-code

# 3. Autentifică-te în Claude Code
claude  # urmează flow-ul de login cu Claude Pro
```

### Rulează setup

```bash
git clone git@github.com:YOUR_USER/dotfiles-claude.git
cd dotfiles-claude
chmod +x setup.sh

# Varianta 1: key ca argument
./setup.sh sk-or-v1-NOUA_TA_CHEIE

# Varianta 2: prompt interactiv
./setup.sh

source ~/.bashrc
```

## Utilizare zilnică

```bash
claude        # → Pro session (Anthropic direct, Sonnet/Opus, Pro $20/lună)
cb            # → Budget session (OpenRouter, Qwen3 Coder 480B, ~$0.00001/req)
```

## Workflow budget delegation

1. **Pro session** planifică → scrie spec folosind `~/.claude/templates/budget-spec.md`
2. Deschizi al doilea terminal → `cb` → lipești spec-ul
3. Qwen3 Coder execută mecanic
4. Returnezi rezultatul în Pro session
5. Pro session verifică (citește fișierele real, re-rulează comenzile)
6. Loop max 3 ori → dacă eșuează, execuți în Pro session

## Modele în budget mode

| Rută | Model | Când |
|---|---|---|
| Default / Background | `qwen/qwen3-coder` (480B) | Tot codul |
| Think | `z-ai/glm-4.5-air` | Reasoning |
| Long Context | `deepseek/deepseek-chat-v3-0324` | Input >180k tokens |

## Schimbi cheia OpenRouter

```bash
./setup.sh sk-or-v1-NOUA_CHEIE
source ~/.bashrc
```

Scriptul detectează și șterge blocul vechi din `.bashrc` înainte să îl rescrie.
