// MeowSMP: questy proszące o "dowolny przedmiot z tagu" (np. dowolna sztabka stali, dowolna ryba).
// W książce questów takie zadanie to Smart Filter z FTB Filter System. FTB Quests sam nie wie, że to filtr,
// i czeka na sam przedmiot Smart Filter. Zwykle łączy je mod FTB XMod Compat, którego nie ma w paczce,
// więc robi to ten skrypt. Działa u gracza i na serwerze; gdy XMod Compat się pojawi, skrypt nic nie robi.

if (Platform.isLoaded('ftbquests') && Platform.isLoaded('ftbfiltersystem') && !Platform.isLoaded('ftbxmodcompat')) {
  // console.warn zamiast błędu: błąd skryptu startowego zatrzymałby cały serwer
  try {
    let QuestItemMatching = Java.loadClass('dev.ftb.mods.ftbquests.integration.item_filtering.ItemMatchingSystem')
    let QuestFilterApi = Java.loadClass('dev.ftb.mods.ftbfiltersystem.api.FTBFilterSystemAPI')

    // po /kubejs reload startup-scripts nie dokładaj drugiego
    if (QuestItemMatching.INSTANCE.adapters().isEmpty()) {
      QuestItemMatching.INSTANCE.registerFilterAdapter({
        getName: () => 'FTB Filter System (MeowSMP)',
        isFilterStack: stack => QuestFilterApi.api().isFilterItem(stack),
        doesItemMatch: (filter, stack, registries) => QuestFilterApi.api().doesFilterMatch(filter, stack, registries),
        getMatcher: (filter, registries) => {
          try {
            let parsed = QuestFilterApi.api().parseFilter(filter, registries)
            return stack => parsed.test(stack)
          } catch (e) {
            console.warn('MeowSMP: nieprawidłowy filtr w queście: ' + e)
            return stack => false
          }
        },
        hasItemTagFilter: () => true,
        makeTagFilterStack: tag => QuestFilterApi.api().makeTagFilter(tag)
      })
      console.info('MeowSMP: questy rozpoznają filtry przedmiotów')
    }
  } catch (e) {
    console.warn('MeowSMP: questy nie rozpoznają filtrów przedmiotów (zmieniła się wersja modów FTB?): ' + e)
  }
}
