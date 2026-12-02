import { supabase } from '@/lib/supabase';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;

export const serviceImageUrl = (imageUrl: string | null): string | null => {
  if (!imageUrl) return null;

  try {
    const parsed = new URL(imageUrl);
    const isPexelsImage =
      parsed.protocol === 'https:' &&
      parsed.hostname === 'images.pexels.com' &&
      parsed.pathname.startsWith('/photos/');

    return isPexelsImage
      ? `${supabaseUrl}/functions/v1/service-image?url=${encodeURIComponent(parsed.toString())}`
      : imageUrl;
  } catch {
    return supabase.storage.from('service-photos').getPublicUrl(imageUrl).data.publicUrl;
  }
};
