# Meow Pack

Paczka modów dla [Meow Launchera](https://github.com/luki2428/Meow-Launcher). Launcher pobiera `manifest.json` z najnowszego wydania tego repozytorium i przy uruchomieniu doinstalowuje to, co się zmieniło.

## Co tu jest

- `manifest.json`: wersja paczki, Minecraft, loader i lista modów. Każdy mod to adres pliku (np. na `cdn.modrinth.com`) z sumą kontrolną.
- `overrides/`: pliki trzymane w repo: `config/`, `defaultconfigs/`, `kubejs/` oraz `mods/` dla modów spoza Modrinth. Trafiają do paczki bez zmian.
- `overwrite.txt`: pliki z `overrides/`, które launcher przywraca do wersji z paczki przed każdą grą (opis niżej).
- `changelog.json`: co nowego w każdej wersji, dla graczy. Dopisuje go launcher przy publikacji (opis niżej).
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

- `version` w postaci `X.Y.Z`. Każda zmiana w `manifest.json`, `overrides/` albo `overwrite.txt` wymaga wyższej wersji, bo launcher porównuje tylko numer.
- Pliki wyłącznie przez HTTPS z `github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `raw.githubusercontent.com` albo `cdn.modrinth.com`, każdy z `sha256` lub `sha512`.
- Ścieżki tylko w `mods/`, `config/`, `defaultconfigs/` i `kubejs/`.
- Bez źródeł `curseforge`: wymagałyby klucza API u każdego gracza.

Pełny format manifestu, razem z grupami opcjonalnych modów: [docs/modpack.md](https://github.com/luki2428/Meow-Launcher/blob/main/docs/modpack.md).

## Changelog

Launcher przy każdej publikacji dopisuje do `changelog.json` wpis nowej wersji: notatkę twórcy i listę zmian ułożoną z różnic w paczce (nowe, usunięte i zaktualizowane mody, grupy opcjonalne, questy, KubeJS, konfiguracja). Workflow sprawdza plik i dołącza go do wydania obok `manifest.json`, a gracze widzą najnowszy wpis na ekranie głównym launchera i całą listę w zakładce Nowości.

```json
[
  {
    "id": "0.1.3",
    "date": "2026-12-21",
    "title": "Nowe mody opcjonalne",
    "body": "- Nowe mody opcjonalne do włączenia w zakładce Paczka: Xaero's Minimap\n- Zmiany w questach"
  }
]
```

`id` to wersja paczki, `date` ma postać `RRRR-MM-DD`, `body` to zwykły tekst (linie zaczynające się od `- ` stają się listą). Wpis bez któregoś z tych pól workflow pomija z ostrzeżeniem, a plik, który nie jest listą, zatrzymuje budowanie. Poprawka samego `changelog.json` (np. literówka) nie wymaga nowej wersji: workflow podmienia go w ostatnim wydaniu.

## Nadpisywanie konfiguracji

Konfiguracje z `overrides/` trafiają do gracza przy pierwszej instalacji i przy aktualizacji, ale tylko jeśli nie zmienił ich lokalnie. Część modów przepisuje swoje pliki przy starcie, więc takie konfiguracje przestałyby się aktualizować. Ścieżki, które mają być zawsze takie jak w paczce, wpisz do `overwrite.txt`, po jednej w linii, względem `overrides/`:

```
config/create-server.toml
defaultconfigs/*.toml
kubejs/**
```

`*` pasuje w obrębie jednego folderu, `**` także w podfolderach, `#` zaczyna komentarz. Wzorzec, który nie pasuje do żadnego pliku, zatrzymuje budowanie. Te pliki dostają w manifeście `"overwrite": true` i launcher przywraca je przed każdym uruchomieniem gry, nadpisując zmiany gracza. Wymaga to launchera 1.0.2 lub nowszego: starsze odrzucą taką paczkę.

## Podłączenie do launchera

Po pierwszym wydaniu ustaw w repozytorium launchera, w `launcher-config/config.json`:

```json
{
  "modpack": {
    "manifestUrl": "https://github.com/luki2428/meow-pack/releases/latest/download/manifest.json"
  }
}
```
