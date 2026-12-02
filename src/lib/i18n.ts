export type Lang = 'ru' | 'en' | 'zh';

export const LANG_FLAGS: Record<Lang, string> = {
  ru: '🇷🇺',
  en: '🇬🇧',
  zh: '🇨🇳',
};

export const LANG_LABELS: Record<Lang, string> = {
  ru: 'RU',
  en: 'EN',
  zh: 'ZH',
};

export function detectLang(): Lang {
  const saved = localStorage.getItem('app_lang') as Lang | null;
  if (saved && (saved === 'ru' || saved === 'en' || saved === 'zh')) return saved;
  const nav = (navigator.language || '').toLowerCase();
  if (nav.startsWith('zh')) return 'zh';
  if (nav.startsWith('ru')) return 'ru';
  return 'en';
}

export function saveLang(lang: Lang) {
  localStorage.setItem('app_lang', lang);
}

const T = {
  appTitle: { ru: 'Активный Отдых', en: 'Active Rest', zh: '积极休息' },
  appSubtitle: { ru: 'услуги рядом с вами', en: 'services near you', zh: '附近的服务' },
  menu: { ru: 'Меню', en: 'Menu', zh: '菜单' },
  menuHome: { ru: 'Главная', en: 'Home', zh: '首页' },
  menuSearchRadius: { ru: 'Радиус поиска', en: 'Search radius', zh: '搜索半径' },
  menuCategory: { ru: 'Категория', en: 'Category', zh: '类别' },
  menuAuth: { ru: 'Авторизация', en: 'Sign in', zh: '登录' },
  menuAddService: { ru: 'Добавить услугу', en: 'Add service', zh: '添加服务' },
  menuProfile: { ru: 'Профиль', en: 'Profile', zh: '个人资料' },
  menuServices: { ru: 'Услуги', en: 'Services', zh: '服务' },
  menuTariff: { ru: 'Тариф', en: 'Tariff', zh: '资费' },
  menuMain: { ru: 'Основные', en: 'Main settings', zh: '主要设置' },
  menuContractors: { ru: 'Контрагенты', en: 'Contractors', zh: '承包商' },
  menuReview: { ru: 'На рассмотрение', en: 'Under review', zh: '待审核' },
  menuCategories: { ru: 'Категории Услуг', en: 'Service categories', zh: '服务类别' },
  menuTariffs: { ru: 'Тарифы', en: 'Tariffs', zh: '资费列表' },
  menuUsers: { ru: 'Пользователи', en: 'Users', zh: '用户' },
  menuLogout: { ru: 'Выйти', en: 'Log out', zh: '退出' },
  allCategories: { ru: 'Все', en: 'All', zh: '全部' },
  searchRadius: { ru: 'Радиус поиска', en: 'Search radius', zh: '搜索半径' },
  searchRadiusKm: { ru: 'км', en: 'km', zh: '公里' },
  upToKm: { ru: 'до {r} км', en: 'up to {r} km', zh: '距离 {r} 公里以内' },
  noServices: { ru: 'В радиусе {r} км пока нет услуг.', en: 'No services within {r} km.', zh: '方圆 {r} 公里内暂无服务。' },
  loading: { ru: 'Загрузка…', en: 'Loading…', zh: '加载中…' },
  authTitle: { ru: 'Авторизация', en: 'Sign in', zh: '登录' },
  authEmail: { ru: 'E-mail', en: 'E-mail', zh: '电子邮件' },
  authPhone: { ru: 'Телефон', en: 'Phone', zh: '电话' },
  authPassword: { ru: 'Пароль', en: 'Password', zh: '密码' },
  authSignIn: { ru: 'Войти', en: 'Sign in', zh: '登录' },
  authSignUp: { ru: 'Зарегистрироваться', en: 'Create account', zh: '注册' },
  authViaGoogle: { ru: 'Войти через Google', en: 'Sign in with Google', zh: '通过Google登录' },
  authViaYandex: { ru: 'Войти через Yandex', en: 'Sign in with Yandex', zh: '通过Yandex登录' },
  authPrivacy: { ru: 'Политика конфиденциальности', en: 'Privacy policy', zh: '隐私政策' },
  authNoAccount: { ru: 'Нет аккаунта?', en: 'No account?', zh: '没有账户？' },
  authHaveAccount: { ru: 'Уже есть аккаунт?', en: 'Already have an account?', zh: '已有账户？' },
  authSocialNote: { ru: 'Вход через Google и Yandex — в разработке', en: 'Google/Yandex sign-in — coming soon', zh: 'Google/Yandex登录 — 即将推出' },
  profileTitle: { ru: 'Профиль', en: 'Profile', zh: '个人资料' },
  profileDelete: { ru: 'Удалить профиль', en: 'Delete profile', zh: '删除个人资料' },
  profileDeleteConfirm: { ru: 'Вы уверены? Данные авторизации будут удалены.', en: 'Are you sure? Sign-in data will be removed.', zh: '确定吗？登录数据将被删除。' },
  addServiceTitle: { ru: 'Добавление услуги', en: 'Add service', zh: '添加服务' },
  addServiceName: { ru: 'Наименование услуги *', en: 'Service name *', zh: '服务名称 *' },
  addServicePhone: { ru: 'Контактный телефон *', en: 'Contact phone *', zh: '联系电话 *' },
  addServiceAddress: { ru: 'Адрес предоставления услуги *', en: 'Service address *', zh: '服务地址 *' },
  addServiceMap: { ru: 'Указать на карте', en: 'Pick on map', zh: '在地图上标注' },
  addServicePhoto: { ru: 'Добавить фото (до 3)', en: 'Add photos (up to 3)', zh: '添加照片（最多3张）' },
  addServiceSend: { ru: 'Отправить', en: 'Submit', zh: '提交' },
  addServiceAlreadySent: { ru: 'По этому адресу услуга уже добавлена', en: 'A service at this address already exists', zh: '该地址已添加服务' },
  callAndOrder: { ru: 'Позвонить и заказать', en: 'Call and order', zh: '致电预订' },
  pricePerUnit: { ru: '{price} ₽ / {unit}', en: '{price} ₽ / {unit}', zh: '{price} ₽ / {unit}' },
  contractorTitle: { ru: 'Кабинет контрагента', en: 'Contractor cabinet', zh: '承包商账户' },
  tabProfile: { ru: 'Профиль', en: 'Profile', zh: '资料' },
  tabServices: { ru: 'Услуги', en: 'Services', zh: '服务' },
  tabTariff: { ru: 'Тариф', en: 'Tariff', zh: '资费' },
  qrCode: { ru: 'QR-код контрагента', en: 'Contractor QR code', zh: '承包商二维码' },
  uploadQr: { ru: 'Загрузить QR-код', en: 'Upload QR code', zh: '上传二维码' },
  saveProfile: { ru: 'Сохранить профиль', en: 'Save profile', zh: '保存资料' },
  saved: { ru: 'Сохранено', en: 'Saved', zh: '已保存' },
  adminTitle: { ru: 'Администратор', en: 'Administrator', zh: '管理员' },
  superAdminTitle: { ru: 'Супер Администратор', en: 'Super Admin', zh: '超级管理员' },
  close: { ru: 'Закрыть', en: 'Close', zh: '关闭' },
  save: { ru: 'Сохранить', en: 'Save', zh: '保存' },
  add: { ru: 'Добавить', en: 'Add', zh: '添加' },
  edit: { ru: 'Редактировать', en: 'Edit', zh: '编辑' },
  delete: { ru: 'Удалить', en: 'Delete', zh: '删除' },
  cancel: { ru: 'Отмена', en: 'Cancel', zh: '取消' },
  block: { ru: 'Заблокировать', en: 'Block', zh: '封锁' },
  unblock: { ru: 'Разблокировать', en: 'Unblock', zh: '解封' },
  blocked: { ru: 'заблокирован', en: 'blocked', zh: '已封锁' },
  tariffExpired: { ru: 'просрочка', en: 'expired', zh: '已到期' },
  tariffDaysLeft: { ru: 'осталось {n} дн.', en: '{n} days left', zh: '剩余 {n} 天' },
  payPhone: { ru: 'Телефон для оплат (СБП)', en: 'Payment phone (SBP)', zh: '支付电话 (SBP)' },
  payPhoneNote: { ru: 'Оплата через СБП по номеру:', en: 'Pay via SBP to:', zh: '通过SBP支付至:' },
  pendingTitle: { ru: 'На рассмотрение', en: 'Under review', zh: '待审核' },
  approve: { ru: 'Принять', en: 'Approve', zh: '批准' },
  reject: { ru: 'Отклонить', en: 'Reject', zh: '拒绝' },
  usersTitle: { ru: 'Пользователи', en: 'Users', zh: '用户' },
  submissionsCount: { ru: 'отправок', en: 'submissions', zh: '提交' },
  roleUser: { ru: 'Пользователь', en: 'User', zh: '用户' },
  roleContractor: { ru: 'Контрагент', en: 'Contractor', zh: '承包商' },
  roleAdmin: { ru: 'Администратор', en: 'Administrator', zh: '管理员' },
  roleSuperAdmin: { ru: 'Супер администратор', en: 'Super Admin', zh: '超级管理员' },
  instruction: { ru: 'Инструкция', en: 'Instructions', zh: '使用说明' },
  commercialCheck: { ru: 'Коммерческие', en: 'Commercial only', zh: '仅商业' },
  sortByCategory: { ru: 'По категории', en: 'By category', zh: '按类别' },
  sortByRating: { ru: 'По рейтингу', en: 'By rating', zh: '按评分' },
  sortByCalls: { ru: 'По звонкам', en: 'By call count', zh: '按通话数' },
  uploadFromLink: { ru: 'Загрузить по ссылке', en: 'Load from URL', zh: '从链接加载' },
  uploadFromDisk: { ru: 'Загрузить с диска', en: 'Upload from device', zh: '从设备上传' },
  imageRequirements: { ru: 'JPG/PNG/WebP · до 5 МБ · пропорции 4:3 (например 1200×900)', en: 'JPG/PNG/WebP · max 5 MB · ratio 4:3 (e.g. 1200×900)', zh: 'JPG/PNG/WebP · 最大5MB · 比例4:3（例如1200×900）' },
  loginRequired: { ru: 'Необходима авторизация', en: 'Sign in required', zh: '需要登录' },
  extend: { ru: '+ Продлить', en: '+ Extend', zh: '+ 续期' },
  purchase: { ru: 'Приобрести', en: 'Purchase', zh: '购买' },
  sbpNote: { ru: 'Оплата по СБП (Система быстрых платежей). Переведите оплату по номеру телефона:', en: 'Pay via SBP (Fast Payment System) to phone number:', zh: '通过SBP（快速支付系统）支付至手机号:' },
  pushSentNote: { ru: 'Уведомление отправлено администратору', en: 'Notification sent to admin', zh: '通知已发送给管理员' },
  callsCount: { ru: 'звонков', en: 'calls', zh: '通话' },
  rating: { ru: 'Рейтинг', en: 'Rating', zh: '评分' },
  unitRuble: { ru: '₽ / {unit}', en: '₽ / {unit}', zh: '₽ / {unit}' },
  cardDiscount: { ru: 'Скидка', en: 'Discount', zh: '折扣' },
  detailAddress: { ru: 'Адрес:', en: 'Address:', zh: '地址：' },
  detailTime: { ru: 'Время:', en: 'Time:', zh: '时间：' },
  detailCompany: { ru: 'Предприятие:', en: 'Company:', zh: '企业：' },
  detailPhone: { ru: 'Телефон:', en: 'Phone:', zh: '电话：' },
  rateTitle: { ru: 'Оцените услугу', en: 'Rate the service', zh: '为服务评分' },
  rateHint: { ru: 'Нажмите на звёздочку: 1 — плохо, 5 — отлично', en: 'Tap a star: 1 — poor, 5 — excellent', zh: '点击星标：1 — 差，5 — 优秀' },
  rateSubmit: { ru: 'Отправить оценку', en: 'Submit rating', zh: '提交评分' },
  rateButton: { ru: 'Оценить', en: 'Rate', zh: '评分' },
  qrMismatch: { ru: 'QR-код не совпадает с QR-кодом контрагента этой услуги. Попросите контрагента показать код ещё раз.', en: 'The QR code does not match the contractor\u0027s QR code for this service. Please ask the contractor to show the code again.', zh: '二维码与该服务承包商的二维码不符。请让承包商再次出示二维码。' },
};

export type TKey = keyof typeof T;

export function t(key: TKey, lang: Lang, vars?: Record<string, string | number>): string {
  const tmpl = T[key]?.[lang] ?? T[key]?.ru ?? key;
  if (!vars) return tmpl;
  return Object.entries(vars).reduce(
    (s, [k, v]) => s.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
    tmpl
  );
}
