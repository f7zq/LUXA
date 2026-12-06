/* zh: dictionary. Keys left out fall back to English. */
const nav = {
  groups: [
    { title: '开始学习', items: [{ label: '首页', to: '/' }, { label: '课程', to: '/learn' }, { label: '练习', to: '/learn/train' }, { label: '积分', to: '/points' }] },
    { title: '连接与探索', items: [{ label: '社区', to: '/communities' }, { label: '游戏', to: '/games' }, { label: '消息', to: '/messages' }] },
    { title: '你的空间', items: [{ label: '个人资料', to: '/profile' }, { label: '通知', to: '/notifications' }, { label: '设置', to: '/settings' }] },
  ],
  tabs: [{ label: '首页', to: '/' }, { label: '课程', to: '/learn' }, { label: '社区', to: '/communities' }, { label: '游戏', to: '/games' }, { label: '消息', to: '/messages' }],
  aria: '导航',
  more: '更多',
};

export const zh = {
  app: { search: '搜索用户、游戏或话题...', account: '你的账户', notifications: '通知' },
  nav,
  notifications: { title: '通知' },
  lesson: { title: '你的学习路径' },
  profile: {
    settings: {
      title: '设置',
      theme: { title: '外观', sub: '在整个网站切换深色和浅色', dark: '深色', light: '浅色' },
      email: { title: '你的邮箱', private: '任何人都看不到' },
      password: { title: '密码', sub: '3 个月前修改' },
      devices: { title: '已登录设备' },
      browser: { title: '此设备上的浏览器通知' },
      sections: { account: '账户', appearance: '外观', notifications: '通知', privacy: '隐私', sound: '声音与振动' },
      lang: { title: '语言', sub: '界面语言与页面方向' },
    },
  },
};
