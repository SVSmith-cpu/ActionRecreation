import { useState } from 'react';
import { UserApp } from '@/apps/UserApp';
import { ContractorApp } from '@/apps/ContractorApp';
import { AdminApp } from '@/apps/AdminApp';
import { RolePicker } from '@/apps/RolePicker';
import { ConnectionError } from '@/components/ConnectionError';
import { connectionError } from '@/lib/supabase';

type Role = 'picker' | 'user' | 'contractor' | 'admin';

export default function App() {
  const [role, setRole] = useState<Role>('picker');

  if (connectionError) return <ConnectionError message={connectionError} />;

  return (
    <div className="min-h-screen bg-forest-50">
      {role === 'picker' && <RolePicker onPick={setRole} />}
      {role === 'user' && <UserApp onOpenRole={() => setRole('picker')} />}
      {role === 'contractor' && <ContractorApp onOpenRole={() => setRole('picker')} />}
      {role === 'admin' && <AdminApp onOpenRole={() => setRole('picker')} />}
    </div>
  );
}
