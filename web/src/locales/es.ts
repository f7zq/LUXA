/* es: dictionary. Keys left out fall back to English. */
const nav = {
  groups: [
    { title: 'Empieza a aprender', items: [{ label: 'Inicio', to: '/' }, { label: 'Lecciones', to: '/learn' }, { label: 'Práctica', to: '/learn/train' }, { label: 'Puntos', to: '/points' }] },
    { title: 'Conecta y explora', items: [{ label: 'Comunidad', to: '/communities' }, { label: 'Juegos', to: '/games' }, { label: 'Mensajes', to: '/messages' }] },
    { title: 'Tu espacio', items: [{ label: 'Perfil', to: '/profile' }, { label: 'Notificaciones', to: '/notifications' }, { label: 'Ajustes', to: '/settings' }] },
  ],
  tabs: [{ label: 'Inicio', to: '/' }, { label: 'Lecciones', to: '/learn' }, { label: 'Comunidad', to: '/communities' }, { label: 'Juegos', to: '/games' }, { label: 'Mensajes', to: '/messages' }],
  aria: 'Navegación',
  more: 'Más',
};

export const es = {
  app: { search: 'Busca personas, juegos o temas...', account: 'Tu cuenta', notifications: 'Notificaciones' },
  nav,
  notifications: { title: 'Notificaciones' },
  lesson: { title: 'Tu ruta de aprendizaje' },
  profile: {
    settings: {
      title: 'Ajustes',
      theme: { title: 'Apariencia', sub: 'Cambia todo el sitio entre oscuro y claro', dark: 'Oscuro', light: 'Claro' },
      email: { title: 'Tu correo', private: 'No lo ve nadie' },
      password: { title: 'Contraseña', sub: 'Cambiada hace 3 meses' },
      devices: { title: 'Dispositivos conectados' },
      browser: { title: 'Notificaciones del navegador en este dispositivo' },
      sections: { account: 'Cuenta', appearance: 'Apariencia', notifications: 'Notificaciones', privacy: 'Privacidad', sound: 'Sonido y vibración' },
      lang: { title: 'Idioma', sub: 'Idioma de la interfaz y dirección de la página' },
    },
  },
};
