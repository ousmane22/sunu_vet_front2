import { DestroyRef, WritableSignal, effect, inject } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/**
 * Mémorise l'état d'une vue (filtres, onglet, recherche…) pour le retrouver au retour sur la page
 * ou après un rechargement. Stocké en sessionStorage, vidé à la déconnexion (`clearViewState`).
 * À appeler dans un contexte d'injection (initialiseur de champ ou constructeur).
 */
const PREFIX = 'sv.view.';

function read<T>(key: string): T | undefined {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    return raw === null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* stockage indisponible : on continue sans mémoire */
  }
}

export function persistSignal<T>(key: string, state: WritableSignal<T>): WritableSignal<T> {
  const saved = read<T>(key);
  if (saved !== undefined) state.set(saved);
  effect(() => write(key, state()));
  return state;
}

export function persistControl<T extends AbstractControl>(key: string, control: T): T {
  const saved = read<unknown>(key);
  if (saved !== undefined) control.patchValue(saved, { emitEvent: false });
  const sub = control.valueChanges.subscribe(() => write(key, control.getRawValue()));
  inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  return control;
}

export function clearViewState(): void {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* ignoré */
  }
}
