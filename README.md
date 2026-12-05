# Meow Pack

Paczka modów dla [Meow Launchera](https://github.com/luki2428/Meow-Launcher). Launcher pobiera `manifest.json` z najnowszego wydania tego repozytorium i przy uruchomieniu doinstalowuje to, co się zmieniło.

## Co tu jest

- `manifest.json`: wersja paczki, Minecraft, loader i lista modów. Każdy mod to adres pliku (np. na `cdn.modrinth.com`) z sumą kontrolną.
- `overrides/`: pliki trzymane w repo: `config/`, `defaultconfigs/`, `kubejs/` oraz `mods/` dla modów spoza Modrinth. Trafiają do paczki bez zmian.
- `scripts/build.mjs`: sprawdza paczkę według zasad launchera, pobiera każdy plik i porównuje sumy, a potem zapisuje gotowy `dist/manifest.json`.
- `.github/workflows/release.yml`: po wypchnięciu na `main` buduje paczkę i publikuje wydanie `vX.Y.Z`.

## Nowa wersja paczki

1. W launcherze naciśnij **Ctrl+Shift+M**, potem **Ustawienia → Dla twórcy paczki → Generuj i włącz**.
2. Dodaj mody, np. przez Claude Code albo Codex ([opis w launcherze](https://github.com/luki2428/Meow-Launcher/blob/main/docs/mcp.md)), i sprawdź grę przyciskiem **GRAJ**.
3. Skopiuj `developer/manifest.json` z folderu instalacji launchera do tego repo jako `manifest.json`.
4. Ustaw w nim `version` na kolejną wersję, np. `0.2.0`.
5. Zmienione pliki konfiguracji z `instances/developer/` przenieś do `overrides/` (ta sama ścieżka, np. `overrides/config/create-client.toml`).
6. Opcjonalnie sprawdź lokalnie (Node 22): `node scripts/build.mjs`.
7. Zrób commit i push na `main`. Po kilku minutach w zakładce Releases pojawi się nowa wersja, a gracze dostaną ją przy następnym uruchomieniu launchera.

## Zasady

Workflow odrzuca paczkę, która ich nie spełnia:

- `version` w postaci `X.Y.Z`. Każda zmiana w `manifest.json` albo `overrides/` wymaga wyższej wersji, bo launcher porównuje tylko numer.
- Pliki wyłącznie przez HTTPS z `github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `raw.githubusercontent.com` albo `cdn.modrinth.com`, każdy z `sha256` lub `sha512`.
- Ścieżki tylko w `mods/`, `config/`, `defaultconfigs/` i `kubejs/`.
- Bez źródeł `curseforge`: wymagałyby klucza API u każdego gracza.

Pełny format manifestu, razem z grupami opcjonalnych modów: [docs/modpack.md](https://github.com/luki2428/Meow-Launcher/blob/main/docs/modpack.md).

## Podłączenie do launchera

Po pierwszym wydaniu ustaw w repozytorium launchera, w `launcher-config/config.json`:

```json
{
  "modpack": {
    "manifestUrl": "https://github.com/luki2428/meow-pack/releases/latest/download/manifest.json"
  }
}
```
