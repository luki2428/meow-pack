// MeowSMP: losowa awaria przy ładowaniu gry (ArrayIndexOutOfBoundsException w PhantomSpriteManager.renderTick).
// Steam 'n' Rails wysyła tekstury torów widmo do karty graficznej, gdy gra jeszcze je wczytuje. Zwykle kończy się to
// błędem GL_INVALID_VALUE w logu, a gdy tekstury nie mają jeszcze mniejszych wersji (mipmap), gra się wywala.
//
// Mod ustawia hasChanged na początku taktu (ClientTickEvent.Pre), a tekstury wysyła chwilę później w tym samym takcie.
// Pomiędzy tymi krokami, tylko na ekranie ładowania, zerujemy hasChanged. Gdy ekran zniknie, firstRun = true
// każe modowi wysłać tekstury jeszcze raz, już do gotowego atlasu. Dotyczy też przeładowania zasobów (F3+T).

if (Platform.isClientEnvironment() && Platform.isLoaded('railways')) {
  // console.warn zamiast błędu: po zmianie w modzie gra ma się uruchomić bez tej poprawki
  try {
    let RailsMinecraft = Java.loadClass('net.minecraft.client.Minecraft')
    let RailsPhantoms = Java.loadClass('com.railwayteam.railways.content.custom_tracks.phantom.PhantomSpriteManager')
    let RailsPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
    let railsState = { held: false, broken: false }

    // LOWEST: po obsłudze tego samego zdarzenia w Steam 'n' Rails
    NativeEvents.onEvent(RailsPriority.LOWEST, 'net.neoforged.neoforge.client.event.ClientTickEvent$Pre', event => {
      if (railsState.broken) return
      try {
        if (RailsMinecraft.getInstance().getOverlay() != null) {
          if (RailsPhantoms.hasChanged) {
            RailsPhantoms.hasChanged = false
            if (!railsState.held) console.info('MeowSMP: tekstury torów widmo poczekają na koniec ładowania')
            railsState.held = true
          }
        } else if (railsState.held) {
          railsState.held = false
          RailsPhantoms.firstRun = true
        }
      } catch (e) {
        railsState.broken = true
        console.warn("MeowSMP: poprawka do Steam 'n' Rails przestała działać: " + e)
      }
    })
  } catch (e) {
    console.warn("MeowSMP: poprawka do Steam 'n' Rails nie pasuje do tej wersji moda: " + e)
  }
}
