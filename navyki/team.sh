#!/usr/bin/env bash
# Навык «ИИ-практика для команды» для Claude Code и Codex.
# Что делает: скачивает файлы навыка с https://artfcts.ru/navyki/artefakty-team/ и кладёт папку artefakty-team
# в ~/.claude/skills (Claude Code) и в ~/.agents/skills (Codex). Больше ничего не трогает.
# Повторный запуск обновляет навык. Удалить: rm -rf ~/.claude/skills/artefakty-team ~/.agents/skills/artefakty-team
set -euo pipefail
BASE="https://artfcts.ru/navyki/artefakty-team"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/artefakty-team" "$TMP/artefakty-team/metody"
for f in SKILL.md metody/four-part-request.md metody/goal-acceptance-criteria.md metody/reverse-interview.md metody/dear.md metody/answer-check.md metody/own-draft.md metody/voice.md metody/hard-reviewer.md metody/adversarial-validation.md metody/verb-or-profession.md metody/rule-1995.md metody/progressive-trust.md metody/assign-check-repeat.md metody/content-pipeline.md; do
  curl -fsSL "$BASE/$f" -o "$TMP/artefakty-team/$f"
done
TARGETS=()
[ -d "$HOME/.claude" ] && TARGETS+=("$HOME/.claude/skills")
{ [ -d "$HOME/.codex" ] || [ -d "$HOME/.agents" ]; } && TARGETS+=("$HOME/.agents/skills")
[ ${#TARGETS[@]} -eq 0 ] && TARGETS+=("$HOME/.claude/skills" "$HOME/.agents/skills")
for d in "${TARGETS[@]}"; do
  mkdir -p "$d"; rm -rf "$d/artefakty-team"; cp -R "$TMP/artefakty-team" "$d/artefakty-team"
  echo "Навык поставлен: $d/artefakty-team"
done
echo "Готово. Claude Code: /artefakty-team, Codex: \$artefakty-team. Или просто опишите задачу: агент найдёт этап и следующий шаг."
