import { Compass, Building2, ShieldCheck, ChevronRight } from 'lucide-react';

interface RolePickerProps {
  onPick: (role: 'user' | 'contractor' | 'admin') => void;
}

const roles = [
  {
    id: 'user' as const,
    icon: Compass,
    title: 'Пользователь',
    desc: 'Поиск услуг активного отдыха рядом с вами, оценка услуг по QR-коду',
    bg: 'bg-forest-600',
  },
  {
    id: 'contractor' as const,
    icon: Building2,
    title: 'Контрагент',
    desc: 'Личный кабинет предприятия: услуги, скидки, рейтинг и тарифы',
    bg: 'bg-amber-500',
  },
  {
    id: 'admin' as const,
    icon: ShieldCheck,
    title: 'Администратор',
    desc: 'Настройки приложения, контрагенты, тарифы и оплаты',
    bg: 'bg-slate-700',
  },
];

export function RolePicker({ onPick }: RolePickerProps) {
  return (
    <div className="min-h-screen flex flex-col justify-center px-6 py-10 bg-gradient-to-b from-forest-700 via-forest-600 to-forest-800">
      <div className="mx-auto w-full max-w-sm space-y-6">
        <div className="text-center text-white space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 backdrop-blur">
            <Compass size={30} className="text-forest-100" />
          </div>
          <h1 className="text-2xl font-bold">Активный Отдых</h1>
          <p className="text-sm text-forest-100/80">Выберите роль для входа в прототип</p>
        </div>

        <div className="space-y-3">
          {roles.map((r) => (
            <button
              key={r.id}
              onClick={() => onPick(r.id)}
              className="group w-full flex items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all animate-slide-up"
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${r.bg} text-white`}>
                <r.icon size={22} />
              </span>
              <span className="flex-1">
                <span className="block font-semibold text-slate-900">{r.title}</span>
                <span className="block text-xs text-slate-500 leading-snug">{r.desc}</span>
              </span>
              <ChevronRight size={18} className="text-slate-300 group-hover:text-forest-600 transition-colors" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
