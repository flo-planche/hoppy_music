// Tous les mouvements sont périodiques sur la durée de la composition : la dernière image
// s'enchaîne avec la première, la vidéo peut tourner en boucle sans saut.

/** Phase 0..1 d'un cycle qui se répète `cycles` fois sur la durée totale. */
export const phase = (frame: number, duration: number, cycles = 1) => ((frame / duration) * cycles) % 1;

/** Sinus bouclé : amplitude `amp`, `cycles` périodes sur la durée, décalage `offset` (0..1). */
export const wave = (frame: number, duration: number, cycles = 1, amp = 1, offset = 0) =>
  Math.sin((phase(frame, duration, cycles) + offset) * Math.PI * 2) * amp;

/** Pas de « tremblement » : change toutes les `every` images, `variants` versions, bouclé. */
export const boilStep = (frame: number, every = 3, variants = 4) => Math.floor(frame / every) % variants;
