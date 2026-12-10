#!/usr/bin/env bash
# Навык «Продакт и проджект» для Claude Code и Codex.
# Что делает: скачивает файлы навыка с https://artfcts.ru/navyki/artefakty-product/ и кладёт папку artefakty-product
# в ~/.claude/skills (Claude Code) и в ~/.agents/skills (Codex). Больше ничего не трогает.
# Повторный запуск обновляет навык. Удалить: rm -rf ~/.claude/skills/artefakty-product ~/.agents/skills/artefakty-product
set -euo pipefail
BASE="https://artfcts.ru/navyki/artefakty-product"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/artefakty-product" "$TMP/artefakty-product/metody" "$TMP/artefakty-product/zadaniya"
for f in SKILL.md metody/four-part-request.md metody/lean-canvas.md metody/value-proposition-canvas.md metody/double-diamond.md metody/opportunity-solution-tree.md metody/continuous-discovery.md metody/pmf-40.md metody/rice.md metody/moscow.md metody/kano.md metody/impact-mapping.md metody/user-story-mapping.md metody/north-star.md metody/heart.md metody/cohorts.md metody/evals.md metody/pre-mortem.md metody/okr.md metody/raci-daci.md metody/shape-up.md metody/minto-pyramid.md zadaniya/u-product-one-page.md zadaniya/u-product-value.md zadaniya/u-product-pmf.md zadaniya/u-product-interview.md zadaniya/u-product-rice.md zadaniya/u-product-moscow.md zadaniya/u-product-kano.md zadaniya/u-product-slice.md zadaniya/u-product-north-star.md zadaniya/u-product-heart.md zadaniya/u-product-cohorts.md zadaniya/u-product-evals.md zadaniya/u-product-okr.md zadaniya/u-project-raci.md zadaniya/u-project-cycles.md zadaniya/u-project-memo.md zadaniya/u-project-premortem.md zadaniya/u-work-process-scheme.md; do
  curl -fsSL "$BASE/$f" -o "$TMP/artefakty-product/$f"
done
TARGETS=()
[ -d "$HOME/.claude" ] && TARGETS+=("$HOME/.claude/skills")
{ [ -d "$HOME/.codex" ] || [ -d "$HOME/.agents" ]; } && TARGETS+=("$HOME/.agents/skills")
[ ${#TARGETS[@]} -eq 0 ] && TARGETS+=("$HOME/.claude/skills" "$HOME/.agents/skills")
for d in "${TARGETS[@]}"; do
  mkdir -p "$d"; rm -rf "$d/artefakty-product"; cp -R "$TMP/artefakty-product" "$d/artefakty-product"
  echo "Навык поставлен: $d/artefakty-product"
done
echo "Готово. Claude Code: /artefakty-product, Codex: \$artefakty-product. Или просто опишите задачу: агент найдёт этап и следующий шаг."
