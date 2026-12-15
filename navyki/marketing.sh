#!/usr/bin/env bash
# Навык «Маркетолог» для Claude Code и Codex.
# Что делает: скачивает файлы навыка с https://artfcts.ru/navyki/artefakty-marketing/ и кладёт папку artefakty-marketing
# в ~/.claude/skills (Claude Code) и в ~/.agents/skills (Codex). Больше ничего не трогает.
# Повторный запуск обновляет навык. Удалить: rm -rf ~/.claude/skills/artefakty-marketing ~/.agents/skills/artefakty-marketing
set -euo pipefail
BASE="https://artfcts.ru/navyki/artefakty-marketing"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/artefakty-marketing" "$TMP/artefakty-marketing/metody" "$TMP/artefakty-marketing/zadaniya"
for f in SKILL.md metody/four-part-request.md metody/stp.md metody/4p-7p.md metody/cjm.md metody/jtbd.md metody/positioning-dunford.md metody/category-entry-points.md metody/brand-stages.md metody/brand-availability.md metody/aarrr.md metody/see-think-do-care.md metody/growth-loops.md metody/plg.md metody/geo-visibility.md metody/brand-activation.md metody/aida.md metody/messaging-house.md metody/storybrand.md metody/rfm.md metody/ltv-cac.md metody/bowtie.md metody/rule-95-5.md metody/incrementality.md metody/mmm.md zadaniya/u-marketing-why-buy.md zadaniya/u-marketing-segment.md zadaniya/u-marketing-positioning.md zadaniya/u-marketing-offer.md zadaniya/u-marketing-entry-points.md zadaniya/u-marketing-funnel.md zadaniya/u-marketing-channel.md zadaniya/u-marketing-intent.md zadaniya/u-marketing-loops.md zadaniya/u-marketing-hypotheses.md zadaniya/u-marketing-message-house.md zadaniya/u-marketing-homepage.md zadaniya/u-marketing-copy.md zadaniya/u-marketing-repurpose.md zadaniya/u-marketing-ltv-cac.md zadaniya/u-marketing-incrementality.md zadaniya/u-marketing-mmm-data.md zadaniya/u-marketing-rfm.md; do
  curl -fsSL "$BASE/$f" -o "$TMP/artefakty-marketing/$f"
done
TARGETS=()
[ -d "$HOME/.claude" ] && TARGETS+=("$HOME/.claude/skills")
{ [ -d "$HOME/.codex" ] || [ -d "$HOME/.agents" ]; } && TARGETS+=("$HOME/.agents/skills")
[ ${#TARGETS[@]} -eq 0 ] && TARGETS+=("$HOME/.claude/skills" "$HOME/.agents/skills")
for d in "${TARGETS[@]}"; do
  mkdir -p "$d"; rm -rf "$d/artefakty-marketing"; cp -R "$TMP/artefakty-marketing" "$d/artefakty-marketing"
  echo "Навык поставлен: $d/artefakty-marketing"
done
echo "Готово. Claude Code: /artefakty-marketing, Codex: \$artefakty-marketing. Или просто опишите задачу: агент найдёт этап и следующий шаг."
