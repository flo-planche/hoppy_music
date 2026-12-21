// Charte Hoppy Music (docs/design-system-hoppy-music.md) et formats des réseaux.

export const colors = {
  bg: '#181617',
  text: '#FBFCFB',
  textSecondary: '#A0A0A0',
  overlayDark: 'rgba(24,22,23,0.50)',
};

export const fonts = {
  heading: 'Reem Kufi',
  body: 'Quattrocento Sans',
  session: 'Permanent Marker', // uniquement le mot « Session » et les éditions HMS
};

export const FPS = 30;

/**
 * Formats de sortie. safe : marges masquées par l'interface (px).
 * Story/reel Instagram : nom du compte en haut, boutons like/commentaire/partage à droite,
 * description et musique en bas. Post 4:5 : la grille du profil recadre en 3:4 (45 px haut et bas).
 */
export const formats = {
  /** Story : Meta conseille 250 px libres en haut (compte, barre de progression) et en bas (réponse). */
  story: { width: 1080, height: 1920, safe: { top: 250, bottom: 250, left: 64, right: 64 } },
  /** Reel : description en bas, boutons like/partage à droite. */
  reel: { width: 1080, height: 1920, safe: { top: 220, bottom: 420, left: 64, right: 150 } },
  post: { width: 1080, height: 1350, safe: { top: 64, bottom: 64, left: 64, right: 64 } },
  google: { width: 1200, height: 900, safe: { top: 48, bottom: 48, left: 48, right: 48 } },
  facebook: { width: 1920, height: 1005, safe: { top: 48, bottom: 48, left: 96, right: 96 } },
} as const;

export type FormatId = keyof typeof formats;
