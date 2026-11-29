/**
 * Libellé affiché pour un dossier animal. Les libellés de repli sont traduits par l'appelant
 * (TranslocoService.translate) pour rester dans la langue active.
 */
export function animalDisplayName(animal: {
  name?: string | null;
  species_name?: string | null;
  id?: number;
}, translate: (key: string, params?: Record<string, unknown>) => string = (key) => key): string {
  const trimmed = animal.name?.trim();
  if (trimmed) return trimmed;
  if (animal.species_name) return `${animal.species_name} (${translate('clinic.animals.unnamed')})`;
  if (animal.id) return translate('clinic.animals.record_number', { id: animal.id });
  return translate('clinic.animals.unnamed');
}
