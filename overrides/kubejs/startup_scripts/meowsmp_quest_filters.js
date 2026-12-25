// MeowSMP: questy proszące o "dowolny przedmiot z tagu" (np. dowolna sztabka stali, dowolna ryba).
// W książce questów takie zadanie to Smart Filter z FTB Filter System. FTB Quests sam nie wie, że to filtr,
// i czeka na sam przedmiot Smart Filter. Łączy je mod FTB XMod Compat: gracze mają go w paczce i u nich ten skrypt nic nie robi.
// Skrypt jest dla serwera, na którym tego moda nie ma. Bez niego serwer nie zaliczałby takich zadań.

if (Platform.isLoaded('ftbquests') && Platform.isLoaded('ftbfiltersystem') && !Platform.isLoaded('ftbxmodcompat')) {
  // console.warn zamiast błędu: błąd skryptu startowego zatrzymałby cały serwer
  try {
    let QuestItemMatching = Java.loadClass('dev.ftb.mods.ftbquests.integration.item_filtering.ItemMatchingSystem')
    let QuestFilterApi = Java.loadClass('dev.ftb.mods.ftbfiltersystem.api.FTBFilterSystemAPI')
    let QuestMatcher = Java.loadClass('dev.ftb.mods.ftbquests.api.ItemFilterAdapter$Matcher')

    // po /kubejs reload startup-scripts nie dokładaj drugiego
    if (QuestItemMatching.INSTANCE.adapters().isEmpty()) {
      QuestItemMatching.INSTANCE.registerFilterAdapter({
        getName: () => 'FTB Filter System (MeowSMP)',
        isFilterStack: stack => QuestFilterApi.api().isFilterItem(stack),
        doesItemMatch: (filter, stack, registries) => QuestFilterApi.api().doesFilterMatch(filter, stack, registries),
        getMatcher: (filter, registries) => {
          let matches = stack => false
          try {
            let parsed = QuestFilterApi.api().parseFilter(filter, registries)
            matches = stack => parsed.test(stack)
          } catch (e) {
            console.warn('MeowSMP: nieprawidłowy filtr w queście: ' + e)
          }
          // Funkcję trzeba zamienić na obiekt Javy jeszcze tutaj. Zwrócona wprost wywala grę, gdy o filtr pyta sama gra
          // (najechanie na quest, otwarcie questa): KubeJS zamienia funkcje tylko w trakcie działania skryptu.
          return Java.cast(QuestMatcher, matches)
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
