// Ancre stable d'un lieu sur /infos-pratiques/ (à partir de sa ligne d'adresse affichée).
export function venueAnchor(line) {
  return 'lieu-' + String(line).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
