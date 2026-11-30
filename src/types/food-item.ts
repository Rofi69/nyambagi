import type { Coordinates } from '@/types/coordinates';

export interface FoodItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unit: string;
  expiresAt: string;
  location: Coordinates;
}
