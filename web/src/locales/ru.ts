/* ru: dictionary. Keys left out fall back to English. */
const nav = {
  groups: [
    { title: 'Начать обучение', items: [{ label: 'Главная', to: '/' }, { label: 'Уроки', to: '/learn' }, { label: 'Практика', to: '/learn/train' }, { label: 'Баллы', to: '/points' }] },
    { title: 'Общение и открытия', items: [{ label: 'Сообщество', to: '/communities' }, { label: 'Игры', to: '/games' }, { label: 'Сообщения', to: '/messages' }] },
    { title: 'Ваше пространство', items: [{ label: 'Профиль', to: '/profile' }, { label: 'Уведомления', to: '/notifications' }, { label: 'Настройки', to: '/settings' }] },
  ],
  tabs: [{ label: 'Главная', to: '/' }, { label: 'Уроки', to: '/learn' }, { label: 'Сообщество', to: '/communities' }, { label: 'Игры', to: '/games' }, { label: 'Сообщения', to: '/messages' }],
  aria: 'Навигация',
  more: 'Ещё',
};

export const ru = {
  app: { search: 'Поиск людей, игр или тем...', account: 'Ваш аккаунт', notifications: 'Уведомления' },
  nav,
  notifications: { title: 'Уведомления' },
  lesson: { title: 'Ваш учебный путь' },
  profile: {
    settings: {
      title: 'Настройки',
      theme: { title: 'Оформление', sub: 'Переключает весь сайт между тёмной и светлой темой', dark: 'Тёмная', light: 'Светлая' },
      email: { title: 'Ваша почта', private: 'Никто не видит' },
      password: { title: 'Пароль', sub: 'Изменён 3 месяца назад' },
      devices: { title: 'Устройства со входом' },
      browser: { title: 'Уведомления браузера на этом устройстве' },
      sections: { account: 'Аккаунт', appearance: 'Оформление', notifications: 'Уведомления', privacy: 'Конфиденциальность', sound: 'Звук и вибрация' },
      lang: { title: 'Язык', sub: 'Язык интерфейса и направление страницы' },
    },
  },
};
