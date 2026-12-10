#!/usr/bin/env bash
# Навык «Продавец маркетплейса» для Claude Code и Codex.
# Что делает: скачивает файлы навыка с https://artfcts.ru/navyki/artefakty-seller/ и кладёт папку artefakty-seller
# в ~/.claude/skills (Claude Code) и в ~/.agents/skills (Codex). Больше ничего не трогает.
# Повторный запуск обновляет навык. Удалить: rm -rf ~/.claude/skills/artefakty-seller ~/.agents/skills/artefakty-seller
set -euo pipefail
BASE="https://artfcts.ru/navyki/artefakty-seller"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/artefakty-seller" "$TMP/artefakty-seller/metody" "$TMP/artefakty-seller/zadaniya"
for f in SKILL.md metody/four-part-request.md metody/ecom-pnl.md metody/listing-funnel.md metody/drr-romi.md metody/contribution-margin-channels.md metody/rfm.md metody/abc-xyz.md metody/stock-turnover.md metody/reputation-reviews.md metody/unit-economics-sku.md zadaniya/u-unit-economics-channels.md zadaniya/u-seller-competitors.md zadaniya/u-seller-pains.md zadaniya/u-seller-description.md zadaniya/u-seller-reviews.md zadaniya/u-seller-social.md zadaniya/u-seller-repeat.md zadaniya/u-seller-competitors-pro.md zadaniya/u-seller-stock.md zadaniya/u-seller-weekly.md zadaniya/u-seller-assistant.md; do
  curl -fsSL "$BASE/$f" -o "$TMP/artefakty-seller/$f"
done
TARGETS=()
[ -d "$HOME/.claude" ] && TARGETS+=("$HOME/.claude/skills")
{ [ -d "$HOME/.codex" ] || [ -d "$HOME/.agents" ]; } && TARGETS+=("$HOME/.agents/skills")
[ ${#TARGETS[@]} -eq 0 ] && TARGETS+=("$HOME/.claude/skills" "$HOME/.agents/skills")
for d in "${TARGETS[@]}"; do
  mkdir -p "$d"; rm -rf "$d/artefakty-seller"; cp -R "$TMP/artefakty-seller" "$d/artefakty-seller"
  echo "Навык поставлен: $d/artefakty-seller"
done
echo "Готово. Claude Code: /artefakty-seller, Codex: \$artefakty-seller. Или просто опишите задачу: агент найдёт этап и следующий шаг."
