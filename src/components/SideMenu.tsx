import { X, Home, MapPin, Grid3X3, LogIn, PlusCircle, User, Briefcase, CreditCard, Settings, Users, Clock, FolderTree, Tags, LogOut, ChevronRight } from 'lucide-react';
import { useLang } from '@/lib/langContext';
import { t } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export type MenuAction =
  | 'home' | 'radius' | 'category' | 'auth' | 'addService' | 'profile'
  | 'services' | 'tariff' | 'main' | 'contractors' | 'review'
  | 'categories' | 'tariffs' | 'users' | 'logout';

interface SideMenuProps {
  open: boolean;
  onClose: () => void;
  onAction: (a: MenuAction) => void;
}

export function SideMenu({ open, onClose, onAction }: SideMenuProps) {
  const { lang } = useLang();
  const { profile } = useSession();
  const role = profile?.role ?? null;

  const isUser = !!profile && role === 'user';
  const isContractor = !!profile && role === 'contractor';
  const isAdmin = !!profile && (role === 'admin' || role === 'super_admin');
  const isAnyAuth = !!profile;

  const item = (action: MenuAction, label: string, Icon: React.ElementType, show = true) => {
    if (!show) return null;
    return (
      <button
        key={action}
        onClick={() => { onClose(); onAction(action); }}
        className="flex items-center gap-3 w-full px-4 py-3 text-left rounded-xl hover:bg-forest-50 transition-colors group"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-100 text-forest-700 group-hover:bg-forest-200 transition-colors">
          <Icon size={17} />
        </span>
        <span className="flex-1 text-sm font-medium text-slate-700">{label}</span>
        <ChevronRight size={15} className="text-slate-300 group-hover:text-slate-400" />
      </button>
    );
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      <div
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-2xl flex flex-col transition-transform duration-300 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between px-4 py-4 bg-forest-700 text-white">
          <div>
            <p className="font-bold text-base">Активный Отдых</p>
            {profile && (
              <p className="text-xs text-forest-200 mt-0.5">{profile.email}</p>
            )}
          </div>
          <button onClick={onClose} className="rounded-full p-1.5 text-white/70 hover:bg-white/15 transition-colors">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {item('home', t('menuHome', lang), Home)}
          {item('radius', t('menuSearchRadius', lang), MapPin)}
          {item('category', t('menuCategory', lang), Grid3X3)}
          {item('auth', t('menuAuth', lang), LogIn, !isAnyAuth)}
          {item('addService', t('menuAddService', lang), PlusCircle, isUser || isAnyAuth)}
          {item('profile', t('menuProfile', lang), User, isAnyAuth)}
          {item('services', t('menuServices', lang), Briefcase, isContractor || isAdmin)}
          {item('tariff', t('menuTariff', lang), CreditCard, isContractor)}
          {item('main', t('menuMain', lang), Settings, isAdmin)}
          {item('contractors', t('menuContractors', lang), Users, isAdmin)}
          {item('review', t('menuReview', lang), Clock, isAdmin)}
          {item('categories', t('menuCategories', lang), FolderTree, isAdmin)}
          {item('tariffs', t('menuTariffs', lang), Tags, isAdmin)}
          {item('users', t('menuUsers', lang), Users, isAdmin)}

          {isAnyAuth && (
            <div className="pt-2 mt-2 border-t border-slate-100">
              {item('logout', t('menuLogout', lang), LogOut)}
            </div>
          )}
        </nav>
      </div>
    </>
  );
}
