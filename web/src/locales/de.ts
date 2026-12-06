/* de: dictionary. Keys left out fall back to English. */
const nav = {
  groups: [
    { title: 'Lernen starten', items: [{ label: 'Start', to: '/' }, { label: 'Lektionen', to: '/learn' }, { label: 'Üben', to: '/learn/train' }, { label: 'Punkte', to: '/points' }] },
    { title: 'Verbinden und entdecken', items: [{ label: 'Community', to: '/communities' }, { label: 'Spiele', to: '/games' }, { label: 'Nachrichten', to: '/messages' }] },
    { title: 'Dein Bereich', items: [{ label: 'Profil', to: '/profile' }, { label: 'Mitteilungen', to: '/notifications' }, { label: 'Einstellungen', to: '/settings' }] },
  ],
  tabs: [{ label: 'Start', to: '/' }, { label: 'Lektionen', to: '/learn' }, { label: 'Community', to: '/communities' }, { label: 'Spiele', to: '/games' }, { label: 'Nachrichten', to: '/messages' }],
  aria: 'Navigation',
  more: 'Mehr',
};

export const de = {
  app: { search: 'Personen, Spiele oder Themen suchen...', account: 'Dein Konto', notifications: 'Mitteilungen' },
  nav,
  notifications: { title: 'Mitteilungen' },
  lesson: { title: 'Dein Lernweg' },
  profile: {
    settings: {
      title: 'Einstellungen',
      theme: { title: 'Darstellung', sub: 'Schaltet die ganze Seite zwischen dunkel und hell', dark: 'Dunkel', light: 'Hell' },
      email: { title: 'Deine E-Mail', private: 'Für niemanden sichtbar' },
      password: { title: 'Passwort', sub: 'Vor 3 Monaten geändert' },
      devices: { title: 'Angemeldete Geräte' },
      browser: { title: 'Browser-Mitteilungen auf diesem Gerät' },
      sections: { account: 'Konto', appearance: 'Darstellung', notifications: 'Mitteilungen', privacy: 'Privatsphäre', sound: 'Ton und Vibration' },
      lang: { title: 'Sprache', sub: 'Sprache der Oberfläche und Seitenrichtung' },
    },
  },
};
