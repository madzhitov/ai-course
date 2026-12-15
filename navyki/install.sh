#!/usr/bin/env bash
# Навык «Артефакты» для Claude Code и Codex.
# Что делает: скачивает файлы навыка с https://artfcts.ru/navyki/artefakty/ и кладёт папку artefakty
# в ~/.claude/skills (Claude Code) и в ~/.agents/skills (Codex). Больше ничего не трогает.
# Повторный запуск обновляет навык. Удалить: rm -rf ~/.claude/skills/artefakty ~/.agents/skills/artefakty
set -euo pipefail
BASE="https://artfcts.ru/navyki/artefakty"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/artefakty" "$TMP/artefakty/metody"
for f in SKILL.md metody/aarrr.md metody/aida.md metody/stp.md metody/4p-7p.md metody/cjm.md metody/jtbd.md metody/rfm.md metody/ltv-cac.md metody/see-think-do-care.md metody/positioning-dunford.md metody/messaging-house.md metody/storybrand.md metody/north-star.md metody/growth-loops.md metody/bowtie.md metody/plg.md metody/category-entry-points.md metody/rule-95-5.md metody/incrementality.md metody/mmm.md metody/lean-canvas.md metody/value-proposition-canvas.md metody/double-diamond.md metody/opportunity-solution-tree.md metody/pmf-40.md metody/pre-mortem.md metody/rice.md metody/moscow.md metody/kano.md metody/impact-mapping.md metody/user-story-mapping.md metody/heart.md metody/cohorts.md metody/hook-model.md metody/evals.md metody/okr.md metody/raci-daci.md metody/shape-up.md metody/minto-pyramid.md metody/ecom-pnl.md metody/unit-economics-sku.md metody/contribution-margin-channels.md metody/drr-romi.md metody/listing-funnel.md metody/abc-xyz.md metody/assortment-matrix.md metody/stock-turnover.md metody/listing-as-landing.md metody/reputation-reviews.md metody/four-part-request.md metody/reverse-interview.md metody/dear.md metody/ai-decision-5-steps.md metody/edge.md metody/voice.md metody/own-draft.md metody/idea-batches.md metody/content-pipeline.md metody/verb-or-profession.md metody/assign-check-repeat.md metody/progressive-trust.md metody/jagged-frontier.md metody/answer-check.md metody/six-hats.md metody/review-board.md metody/adversarial-validation.md metody/hard-reviewer.md metody/ephemeral-html.md metody/alter.md metody/socratic.md metody/geo-visibility.md metody/brand-stages.md metody/brand-activation.md metody/brand-availability.md metody/agent-patterns.md metody/context-engineering.md metody/price-architecture.md; do
  curl -fsSL "$BASE/$f" -o "$TMP/artefakty/$f"
done
TARGETS=()
[ -d "$HOME/.claude" ] && TARGETS+=("$HOME/.claude/skills")
{ [ -d "$HOME/.codex" ] || [ -d "$HOME/.agents" ]; } && TARGETS+=("$HOME/.agents/skills")
[ ${#TARGETS[@]} -eq 0 ] && TARGETS+=("$HOME/.claude/skills" "$HOME/.agents/skills")
for d in "${TARGETS[@]}"; do
  mkdir -p "$d"; rm -rf "$d/artefakty"; cp -R "$TMP/artefakty" "$d/artefakty"
  echo "Навык поставлен: $d/artefakty"
done
echo "Готово. Claude Code: /artefakty, Codex: \$artefakty. Или просто опишите задачу: агент сам предложит метод."
