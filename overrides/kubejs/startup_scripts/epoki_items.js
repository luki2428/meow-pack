// MeowSMP: Epoki - przedmioty postępu.
// Rejestruje mechanizmy, które łączą epoki: każdy powstaje na maszynie poprzedniej epoki
// i jest wymagany w recepturach maszyn następnej. Nazwy są w assets/kubejs/lang.

StartupEvents.registry('item', event => {
  // Epoka I - Mechanika (Create, prasa nad misą)
  event.create('kinetic_mechanism').tooltip('§7Epoka I • Mechanika')

  // Epoka III - Elektryczność (Create, montaż sekwencyjny)
  event.create('incomplete_inductive_mechanism').maxStackSize(1)
  event.create('inductive_mechanism').tooltip('§7Epoka III • Elektryczność')

  // Epoka IV - Stal i przemysł (Create, mechaniczna stolarnia)
  event.create('industrial_mechanism').tooltip('§7Epoka IV • Stal i przemysł')

  // Epoka V - Era cyfrowa (AE2, prasa drukująca)
  event.create('logic_mechanism').tooltip('§7Epoka V • Era cyfrowa')

  // Epoka VI - Wysoka energia (Powah, kula energetyzująca)
  event.create('fusion_mechanism').tooltip('§7Epoka VI • Wysoka energia').glow(true)

  // Magia - Ars Nouveau, aparatura zaklinająca
  event.create('arcane_mechanism').tooltip('§7Magia • Most między magią a techniką')

  // Epoka VII - finał (Draconic Evolution, fuzja)
  event.create('meow_star').tooltip('§6Cel końcowy MeowSMP').glow(true).maxStackSize(16)
})
