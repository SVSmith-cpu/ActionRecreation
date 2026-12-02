import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

interface SessionCtx {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, phone: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  deleteProfile: () => Promise<void>;
  changePassword: (newPassword: string) => Promise<string | null>;
  manageAccount: (targetId: string, changes: { email?: string; password?: string }) => Promise<string | null>;
  refreshProfile: () => Promise<void>;
}

const Ctx = createContext<SessionCtx>({
  user: null,
  profile: null,
  loading: true,
  signIn: async () => null,
  signUp: async () => null,
  signOut: async () => {},
  deleteProfile: async () => {},
  changePassword: async () => null,
  manageAccount: async () => null,
  refreshProfile: async () => {},
});

export const SA_EMAIL = 'prilognin@mail.ru';

async function fetchProfile(id: string): Promise<Profile | null> {
  const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  return data as Profile | null;
}

async function upsertProfile(user: User, phone?: string): Promise<Profile | null> {
  const { data } = await supabase
    .from('profiles')
    .upsert({ id: user.id, email: user.email ?? '', phone: phone ?? '', role: 'user' }, { onConflict: 'id', ignoreDuplicates: true })
    .select()
    .maybeSingle();
  if (data) return data as Profile;
  return fetchProfile(user.id);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    if (!user) return;
    const p = await fetchProfile(user.id);
    setProfile(p);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      (async () => {
        const u = data.session?.user ?? null;
        setUser(u);
        if (u) setProfile(await fetchProfile(u.id));
        setLoading(false);
      })();
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session: Session | null) => {
      (async () => {
        const u = session?.user ?? null;
        setUser(u);
        if (u) {
          const p = await fetchProfile(u.id);
          if (!p) {
            const created = await upsertProfile(u);
            setProfile(created);
          } else {
            setProfile(p);
          }
        } else {
          setProfile(null);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string): Promise<string | null> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message;
    return null;
  };

  const signUp = async (email: string, password: string, phone: string): Promise<string | null> => {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: undefined } });
    if (error) return error.message;
    if (data.user) await upsertProfile(data.user, phone);
    return null;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const manageAccount = async (targetId: string, changes: { email?: string; password?: string }): Promise<string | null> => {
    const { error } = await supabase.functions.invoke('manage-user-account', {
      body: { targetId, ...changes },
    });
    if (error) return 'Не удалось обновить данные учётной записи.';
    return null;
  };

  const deleteProfile = async () => {
    if (!user) return;
    await supabase.from('profiles').delete().eq('id', user.id);
    await supabase.auth.signOut();
  };

  const changePassword = async (newPassword: string): Promise<string | null> => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return error.message;
    return null;
  };

  return (
    <Ctx.Provider value={{ user, profile, loading, signIn, signUp, signOut, deleteProfile, changePassword, manageAccount, refreshProfile }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  return useContext(Ctx);
}
