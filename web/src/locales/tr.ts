/* tr: dictionary. Keys left out fall back to English. */
const nav = {
  groups: [
    { title: 'Öğrenmeye başla', items: [{ label: 'Ana sayfa', to: '/' }, { label: 'Dersler', to: '/learn' }, { label: 'Alıştırma', to: '/learn/train' }, { label: 'Puanlar', to: '/points' }] },
    { title: 'Bağlan ve keşfet', items: [{ label: 'Topluluk', to: '/communities' }, { label: 'Oyunlar', to: '/games' }, { label: 'Mesajlar', to: '/messages' }] },
    { title: 'Senin alanın', items: [{ label: 'Profil', to: '/profile' }, { label: 'Bildirimler', to: '/notifications' }, { label: 'Ayarlar', to: '/settings' }] },
  ],
  tabs: [{ label: 'Ana sayfa', to: '/' }, { label: 'Dersler', to: '/learn' }, { label: 'Topluluk', to: '/communities' }, { label: 'Oyunlar', to: '/games' }, { label: 'Mesajlar', to: '/messages' }],
  aria: 'Gezinme',
  more: 'Daha fazla',
};

export const tr = {
  app: { search: 'Kişi, oyun veya konu ara...', account: 'Hesabın', notifications: 'Bildirimler' },
  nav,
  notifications: { title: 'Bildirimler' },
  lesson: { title: 'Öğrenme yolun' },
  profile: {
    settings: {
      title: 'Ayarlar',
      theme: { title: 'Görünüm', sub: 'Tüm siteyi koyu ve açık arasında değiştirir', dark: 'Koyu', light: 'Açık' },
      email: { title: 'E-postan', private: 'Kimse göremez' },
      password: { title: 'Şifre', sub: '3 ay önce değiştirildi' },
      devices: { title: 'Oturum açmış cihazlar' },
      browser: { title: 'Bu cihazda tarayıcı bildirimleri' },
      sections: { account: 'Hesap', appearance: 'Görünüm', notifications: 'Bildirimler', privacy: 'Gizlilik', sound: 'Ses ve titreşim' },
      lang: { title: 'Dil', sub: 'Arayüz dili ve sayfa yönü' },
    },
  },
};
