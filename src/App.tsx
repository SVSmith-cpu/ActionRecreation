import { useEffect, useState } from 'react';
import { UserApp } from '@/apps/UserApp';
import { ContractorApp } from '@/apps/ContractorApp';
import { AdminApp } from '@/apps/AdminApp';
import { ConnectionError } from '@/components/ConnectionError';
import { connectionError } from '@/lib/supabase';
import { useSession } from '@/lib/session';

type Screen = 'user' | 'contractor' | 'admin';

export default function App() {
  const [screen, setScreen] = useState<Screen>('user');
  const { profile, loading } = useSession();

  useEffect(() => {
    if (!profile) { setScreen('user'); return; }
    if (profile.role === 'admin' || profile.role === 'super_admin') setScreen('admin');
    else if (profile.role === 'contractor') setScreen('contractor');
    else setScreen('user');
  }, [profile]);

  if (connectionError) return <ConnectionError message={connectionError} />;
  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">Загрузка…</div>;

  return (
    <div className="min-h-screen bg-forest-50">
      {screen === 'user' && (
        <UserApp
          onEnterAdmin={() => setScreen('admin')}
          onEnterContractor={() => setScreen('contractor')}
        />
      )}
      {screen === 'contractor' && (
        <ContractorApp
          onEnterAdmin={() => setScreen('admin')}
          onBack={() => setScreen('user')}
        />
      )}
      {screen === 'admin' && (
        <AdminApp
          onBack={() => setScreen('user')}
        />
      )}
    </div>
  );
}
