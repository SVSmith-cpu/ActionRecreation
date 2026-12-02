import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const connectionError: string | null = !supabaseUrl || !supabaseAnonKey
  ? 'Не заданы настройки подключения к базе данных'
  : null;

export const supabase: SupabaseClient = !supabaseUrl || !supabaseAnonKey
  ? (null as unknown as SupabaseClient)
  : createClient(supabaseUrl, supabaseAnonKey);
