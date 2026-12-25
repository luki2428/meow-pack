// MeowSMP: wiadomość na czacie, jak otworzyć questy. Pokazuje się chwilę po każdym wejściu do świata albo na serwer, dopóki
// gracz pierwszy raz nie otworzy książki questów klawiszem. Podaje klawisz, który gracz naprawdę ma przypisany (paczka daje K,
// patrz meowsmp_klawisze.js), a gdy nie ma żadnego, kieruje przez ekwipunek.
//
// - Teksty: kubejs/assets/kubejs/lang/{pl_pl,en_us}.json, klucze meowsmp.questy.*; język taki, jaki gracz ma w grze.
// - Kto już otworzył questy klawiszem, ma plik config/meowsmp-questy.json. Po usunięciu pliku wiadomość wraca.
// - Działa tylko u gracza. Serwer nie potrzebuje tego skryptu.

if (Platform.isClientEnvironment() && Platform.isLoaded('ftbquests')) {
  let TIP_FILE = 'config/meowsmp-questy.json'
  let TIP_DELAY = 60   // 3 sekundy z widocznym światem, żeby wiadomość nie zginęła w ekranie ładowania

  let TipMinecraft = Java.loadClass('net.minecraft.client.Minecraft')
  let TipQuests = Java.loadClass('dev.ftb.mods.ftbquests.client.ClientQuestFile')

  let tip = { active: false, shown: false, ticks: 0, hadScreen: true }

  let questKey = game => {
    let keys = game.options.keyMappings
    for (let i = 0; i < keys.length; i++) if (String(keys[i].getName()) == 'key.ftbquests.quests') return keys[i]
    return null
  }
  let hasKey = game => {
    let key = questKey(game)
    return key != null && !key.isUnbound()
  }
  let tipText = game => {
    if (!hasKey(game)) return Text.translate('meowsmp.questy.ekwipunek').yellow()
    let name = String(questKey(game).getTranslatedKeyMessage().getString())
    return Text.translate('meowsmp.questy.klawisz', Text.of(name).white().bold()).yellow()
  }
  let isQuestBook = screen => screen.getGui ? String(screen.getGui()) == 'QuestScreen' : false

  NativeEvents.onEvent('net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent$LoggingIn', event => {
    tip.shown = false
    tip.ticks = 0
    tip.hadScreen = true
    try {
      tip.active = JsonIO.read(TIP_FILE) == null
    } catch (e) {
      tip.active = true
    }
  })

  NativeEvents.onEvent('net.neoforged.neoforge.client.event.ClientTickEvent$Post', event => {
    if (!tip.active) return
    try {
      let game = TipMinecraft.getInstance()
      let screen = game.screen
      if (!tip.shown) {
        // exists(): serwer przysłał questy, więc jest co otwierać
        if (screen == null && game.player != null && TipQuests.exists() && ++tip.ticks >= TIP_DELAY) {
          tip.shown = true
          game.player.displayClientMessage(tipText(game), false)
        }
      } else if (screen != null && isQuestBook(screen) && (!tip.hadScreen || !hasKey(game))) {
        // książka prosto ze świata, czyli klawiszem (z ekwipunku najpierw widać ekwipunek)
        tip.active = false
        JsonIO.write(TIP_FILE, { opis: 'Gracz otworzył już questy klawiszem, więc wiadomość po wejściu się nie pokazuje. Usuń ten plik, żeby wróciła.' })
      }
      tip.hadScreen = screen != null
    } catch (e) {
      tip.active = false
      console.warn('MeowSMP: nie udało się pokazać wiadomości o questach: ' + e)
    }
  })
}
