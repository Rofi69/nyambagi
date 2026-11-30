import type { FoodItem } from '@/types/food-item';

export type FoodCategory = 'Siap santap' | 'Roti & kue' | 'Buah & sayur';

export interface FoodListing extends FoodItem {
  category: FoodCategory;
  donorName: string;
  pickupArea: string;
  distanceKm: number;
  illustration: string;
  illustrationColor: string;
}
