// MeowSMP: Epoki - przedmioty postępu.
// Rejestruje mechanizmy, które łączą epoki: każdy powstaje na maszynie poprzedniej epoki
// i jest wymagany w recepturach maszyn następnej. Nazwy są w assets/kubejs/lang, a podpowiedzi
// w języku gracza dodaje client_scripts/epoki_client.js (teksty w assets/meowsmp/lang).

StartupEvents.registry('item', event => {
  // Epoka I - Mechanika (Create, prasa nad misą)
  event.create('kinetic_mechanism')

  // Epoka III - Elektryczność (Create, montaż sekwencyjny)
  event.create('incomplete_inductive_mechanism').maxStackSize(1)
  event.create('inductive_mechanism')

  // Epoka IV - Stal i przemysł (Create, mechaniczny stół rzemieślniczy)
  event.create('industrial_mechanism')

  // Epoka V - Era cyfrowa (AE2, prasa drukująca)
  event.create('logic_mechanism')

  // Epoka VI - Wysoka energia (Powah, kula energetyzująca)
  event.create('fusion_mechanism').glow(true)

  // Magia - Ars Nouveau, aparatura zaklinająca
  event.create('arcane_mechanism')

  // Epoka VII - finał (Draconic Evolution, fuzja)
  event.create('meow_star').glow(true).maxStackSize(16)
})
