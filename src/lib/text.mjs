// Petits utilitaires de texte français.

const WORDS = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];

/** « Deux éditions », « Une édition » (nom féminin), chiffres au-delà de dix. */
export function countFem(n, singular, plural = singular + 's') {
  const word = n <= 10 ? WORDS[n] : String(n);
  return `${word} ${n > 1 ? plural : singular}`;
}

export const ucfirst = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** Première lettre en minuscule, sauf sigle (« UK garage », « DJ ») laissé tel quel. */
export const lcfirst = s => (!s || /^\p{Lu}{2}/u.test(s) ? s : s[0].toLowerCase() + s.slice(1));

/** « a, b et c » */
export function listFr(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;
}
