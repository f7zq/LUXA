/* fr: dictionary. Keys left out fall back to English. */
const nav = {
  groups: [
    { title: 'Commencer à apprendre', items: [{ label: 'Accueil', to: '/' }, { label: 'Leçons', to: '/learn' }, { label: 'Entraînement', to: '/learn/train' }, { label: 'Points', to: '/points' }] },
    { title: 'Connecter et explorer', items: [{ label: 'Communauté', to: '/communities' }, { label: 'Jeux', to: '/games' }, { label: 'Messages', to: '/messages' }] },
    { title: 'Votre espace', items: [{ label: 'Profil', to: '/profile' }, { label: 'Notifications', to: '/notifications' }, { label: 'Paramètres', to: '/settings' }] },
  ],
  tabs: [{ label: 'Accueil', to: '/' }, { label: 'Leçons', to: '/learn' }, { label: 'Communauté', to: '/communities' }, { label: 'Jeux', to: '/games' }, { label: 'Messages', to: '/messages' }],
  aria: 'Navigation',
  more: 'Plus',
};

export const fr = {
  app: { search: 'Rechercher des personnes, des jeux ou des sujets...', account: 'Votre compte', notifications: 'Notifications' },
  nav,
  notifications: { title: 'Notifications' },
  lesson: { title: 'Votre parcours' },
  profile: {
    settings: {
      title: 'Paramètres',
      theme: { title: 'Apparence', sub: 'Bascule tout le site entre sombre et clair', dark: 'Sombre', light: 'Clair' },
      email: { title: 'Votre e-mail', private: 'Visible par personne' },
      password: { title: 'Mot de passe', sub: 'Modifié il y a 3 mois' },
      devices: { title: 'Appareils connectés' },
      browser: { title: 'Notifications du navigateur sur cet appareil' },
      sections: { account: 'Compte', appearance: 'Apparence', notifications: 'Notifications', privacy: 'Confidentialité', sound: 'Son et vibration' },
      lang: { title: 'Langue', sub: "Langue de l'interface et sens de la page" },
    },
  },
};
