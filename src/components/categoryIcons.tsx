import { Bike, Waves, Mountain, Fish, Tent, MapPin, Star, Compass } from 'lucide-react';
import type { Category } from '@/lib/types';

export const categoryIcon = (name: string, className = 'h-4 w-4') => {
  const icons: Record<string, React.ReactNode> = {
    Bike: <Bike className={className} />,
    Waves: <Waves className={className} />,
    Mountain: <Mountain className={className} />,
    Fish: <Fish className={className} />,
    Tent: <Tent className={className} />,
  };
  return icons[name] ?? <Compass className={className} />;
};

export const CATEGORY_ICONS: Record<string, typeof MapPin> = {
  Bike,
  Waves,
  Mountain,
  Fish,
  Tent,
};

export const RATING_STAR = Star;

export type { Category };
