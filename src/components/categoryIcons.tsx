import {
  Bike, Waves, Mountain, Fish, Tent, MapPin, Star, Compass,
  Backpack, Home, Scissors, UtensilsCrossed, Route, Plane, Camera,
  Car, HeartPulse, Sparkles, Landmark, PartyPopper, ShoppingBag,
} from 'lucide-react';
import type { Category } from '@/lib/types';

export const CATEGORY_ICONS: Record<string, React.ElementType> = {
  Bike,
  Waves,
  Mountain,
  Fish,
  Tent,
  Backpack,
  Home,
  Scissors,
  UtensilsCrossed,
  Route,
  Plane,
  Camera,
  Car,
  HeartPulse,
  Sparkles,
  Landmark,
  PartyPopper,
  ShoppingBag,
  MapPin,
  Compass,
};

export const categoryIcon = (name: string, className = 'h-4 w-4') => {
  const Icon = CATEGORY_ICONS[name];
  if (Icon) return <Icon className={className} />;
  return <Compass className={className} />;
};

export const RATING_STAR = Star;

export type { Category };
