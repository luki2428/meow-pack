// MeowSMP: porządek w klawiszach. Mody przypisują ich ponad 200 i większość się gryzie, więc przy pierwszym
// uruchomieniu odpinamy wszystko poza listą KEYS_KEPT. Gracz sam przypisuje to, czego używa:
// Opcje > Sterowanie > Przypisane klawisze (przycisk Zresetuj przy klawiszu przywraca klawisz wymyślony przez mod).
//
// - Klawisza, który gracz ustawił sam, skrypt nie rusza.
// - Każdy klawisz odpina tylko raz; lista odpiętych jest w config/meowsmp-klawisze.json.
// - Klawisz nowego moda też zostanie odpięty. Jeśli ma działać od razu, dopisz jego nazwę do KEYS_KEPT
//   (nazwy są w options.txt, bez "key_" na początku). Dopisanie nazwy przywraca klawisz także obecnym graczom.
// - Po "Zresetuj wszystkie" klawisze modów wracają, a przy następnym starcie gry skrypt sprząta od nowa.
// - Questom, które nie mają klawisza od autora moda, skrypt raz nadaje wolny klawisz (KEYS_GIVEN).

if (Platform.isClientEnvironment()) {
  let KEYS_KEPT = [
    // Minecraft (bez zapisu i wczytania paska w trybie kreatywnym: C i X)
    'key.attack', 'key.use', 'key.pickItem', 'key.forward', 'key.left', 'key.back', 'key.right', 'key.jump', 'key.sneak',
    'key.sprint', 'key.drop', 'key.inventory', 'key.swapOffhand', 'key.chat', 'key.playerlist', 'key.command',
    'key.socialInteractions', 'key.screenshot', 'key.togglePerspective', 'key.smoothCamera', 'key.fullscreen',
    'key.spectatorOutlines', 'key.advancements', 'key.hotbar.1', 'key.hotbar.2', 'key.hotbar.3', 'key.hotbar.4',
    'key.hotbar.5', 'key.hotbar.6', 'key.hotbar.7', 'key.hotbar.8', 'key.hotbar.9',

    // Najważniejsze funkcje modów, opisane w questach
    'key.sophisticatedbackpacks.open_backpack',   // B: plecak
    'key.ok_zoomer.zoom',                         // C: przybliżenie
    'key.voice_chat',                             // V: czat głosowy
    'key.journeymap.map_toggle_alt',              // J: mapa JourneyMap
    'key.journeymap.minimap_toggle_alt',          // Ctrl+J: minimapa
    'key.journeymap.zoom_in', 'key.journeymap.zoom_out',   // = i -: przybliżenie minimapy
    'key.ftbchunks.map',                          // M: mapa i działki FTB Chunks
    'key.apotheosis.open_world_tier_select',      // Ctrl+T: poziomy świata
    'key.ftbultimine',                            // ` nad Tab: kopanie wielu bloków
    'ftbultimine.change_shape.next', 'ftbultimine.change_shape.prev',   // strzałki, tylko z klawiszem Ultimine
    'key.starcatcher.minigame_hit',               // spacja: łowienie
    'key.starcatcher.expand_tournament',          // Tab: zawody wędkarskie
    'key.mekanism.module_tweaker',                // \: moduły MekaPancerza

    // Ten sam klawisz co skok, działa tylko w odpowiednim sprzęcie
    'key.aether.gravitite_jump_ability.desc', 'pneumaticcraft.boots.jet_boots',

    // Przytrzymywane Shift, Ctrl i Alt: opisy przedmiotów i tryby narzędzi
    'create.keyinfo.toolmenu', 'create.keyinfo.toolbelt', 'create.keyinfo.shift_modifier', 'create.keyinfo.ctrl_modifier',
    'create.keyinfo.alt_modifier', 'key.ponder.ponder', 'key.libtooltips.expand', 'key.jade.show_details',
    'key.mekanism.details', 'key.mekanism.description', 'key.mekanism.key_boost', 'key.apotheosis.compare_equipment',
    'key.relics.research_relic', 'key.relics.active_abilities_list', 'key.ae2.mouse_wheel_item_modifier',
    'key.ae2.part_placement_opposite', 'key.hypertube.tube_escape', 'key.aeroworks.joystick.free_camera',
    'key.ars_nouveau.open_documentation',

    // Mysz: tylko z przedmiotem w ręce albo na jego maszynie
    'key.createbigcannons.fire_controlled_cannon', 'create_radar.key.binocular.fire', 'key.neovitae.blood_shield',
    'key.immersiveengineering.railgunZoom',

    // Tylko w otwartych oknach
    'key.sophisticatedcore.sort', 'key.sophisticatedcore.transfer_to_storage', 'key.sophisticatedcore.transfer_to_inventory',
    'key.trashslot.delete', 'key.trashslot.delete_all', 'key.guideme.guide', 'key.openManual', 'key.ftbquests.gui.search',
    'key.extendedae.viewpattern', 'key.extendedae.set_amount', 'key.apotheosis.link_item_to_chat',
    'key.modularrouters.moduleInfo',

    // Menu gadżetów z Building Gadgets (G), tylko z gadżetem w ręce
    'key.buildinggadgets2.settings_menu'
  ]
  // Całe mody, których klawiszy nie ruszamy: JEI działa tylko w oknach, a mapy Xaero gracz włącza sam w launcherze
  let KEYS_KEPT_GROUPS = ['key.jei.', 'gui.xaero']
  // Klawisze od paczki dla funkcji, którym mod nie dał żadnego: pierwszy wolny z listy. Nadajemy je tylko raz, a gracza, który
  // ma już własny, nie ruszamy. Wiadomość o klawiszu questów pokazuje meowsmp_questy_wiadomosc.js.
  let KEYS_GIVEN = {
    'key.ftbquests.quests': ['k', 'h', 'y', 'z', 'x']   // K jak książka questów
  }
  let KEYS_FILE = 'config/meowsmp-klawisze.json'

  let KeysMinecraft = Java.loadClass('net.minecraft.client.Minecraft')
  let KeysMapping = Java.loadClass('net.minecraft.client.KeyMapping')
  let KeysInput = Java.loadClass('com.mojang.blaze3d.platform.InputConstants')
  let KeysModifier = Java.loadClass('net.neoforged.neoforge.client.settings.KeyModifier')

  let keysTidied = false
  let tidyKeys = options => {
    let kept = {}
    KEYS_KEPT.forEach(name => { kept[name] = true })
    Object.keys(KEYS_GIVEN).forEach(name => { kept[name] = true })
    let isKept = name => kept[name] === true || KEYS_KEPT_GROUPS.some(group => name.startsWith(group))

    let saved = JsonIO.read(KEYS_FILE)
    let unbound = {}
    let given = {}
    if (saved != null && saved.odpiete != null) saved.odpiete.forEach(name => { unbound[String(name)] = true })
    if (saved != null && saved.nadane != null) saved.nadane.forEach(name => { given[String(name)] = true })

    let keys = []
    for (let i = 0; i < options.keyMappings.length; i++) keys.push(options.keyMappings[i])

    // "Zresetuj wszystkie" przywraca klawisze modów: gdy wróciła większość odpiętych, zacznij od nowa
    let ours = keys.filter(key => unbound[String(key.getName())] === true)
    let back = ours.filter(key => key.isDefault() && !key.isUnbound())
    if (ours.length >= 20 && back.length > ours.length * 0.8) {
      unbound = {}
      given = {}
    }

    let removed = 0
    let restored = 0
    keys.forEach(key => {
      let name = String(key.getName())
      if (isKept(name)) {
        // dopisany do listy dopiero w nowej wersji paczki
        if (unbound[name] === true) {
          if (key.isUnbound()) {
            key.setKeyModifierAndCode(key.getDefaultKeyModifier(), key.getDefaultKey())
            restored++
          }
          delete unbound[name]
        }
      } else if (unbound[name] !== true && key.isDefault() && !key.isUnbound()) {
        key.setKeyModifierAndCode(KeysModifier.NONE, KeysInput.UNKNOWN)
        unbound[name] = true
        removed++
      }
    })

    // po odpinaniu, bo dopiero wtedy widać, co jest wolne
    let assigned = 0
    let decided = 0
    let isTaken = code => keys.some(key => String(key.saveString()) == code && String(key.getKeyModifier()) == 'NONE')
    Object.keys(KEYS_GIVEN).forEach(name => {
      let key = keys.filter(k => String(k.getName()) == name)[0]
      if (key == null || given[name] === true) return
      given[name] = true
      decided++
      if (!key.isUnbound()) return
      let free = KEYS_GIVEN[name].map(letter => 'key.keyboard.' + letter).filter(code => !isTaken(code))[0]
      if (free == null) return
      key.setKeyModifierAndCode(KeysModifier.NONE, KeysInput.getKey(free))
      assigned++
    })

    if (removed + restored + decided == 0) return
    KeysMapping.resetMapping()
    options.save()
    JsonIO.write(KEYS_FILE, {
      opis: 'Klawisze modów odpięte (odpiete) albo nadane (nadane) raz przez paczkę MeowSMP. Zmienisz je w grze: Opcje > Sterowanie > Przypisane klawisze. Usuń ten plik, żeby posprzątać klawisze od nowa.',
      odpiete: Object.keys(unbound).sort(),
      nadane: Object.keys(given).sort()
    })
    console.info('MeowSMP: odpięte klawisze modów: ' + removed + ', przywrócone: ' + restored + ', nadane przez paczkę: ' + assigned)
  }

  // Dopiero gdy zniknie ekran ładowania: wcześniej gra nie wczytała jeszcze klawiszy z options.txt i zapisalibyśmy
  // graczowi ustawienia domyślne zamiast jego własnych.
  NativeEvents.onEvent('net.neoforged.neoforge.client.event.ClientTickEvent$Post', event => {
    if (keysTidied) return
    let game = KeysMinecraft.getInstance()
    if (game.getOverlay() != null || game.screen == null) return
    keysTidied = true
    try {
      tidyKeys(game.options)
    } catch (e) {
      console.warn('MeowSMP: nie udało się uporządkować klawiszy: ' + e)
    }
  })
}
