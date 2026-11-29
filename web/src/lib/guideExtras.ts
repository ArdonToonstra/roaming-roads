import { Beer, Landmark, ShoppingBag, Utensils, type LucideIcon } from 'lucide-react'
import type { GuideExtraType } from '@/types/content'

/** Label and icon per kind of loose tip; shared by the map, its legend and the "Also nearby" list. */
export const EXTRA_META: Record<GuideExtraType, { label: string; Icon: LucideIcon }> = {
  eat: { label: 'Eat', Icon: Utensils },
  drink: { label: 'Drink', Icon: Beer },
  shop: { label: 'Shop', Icon: ShoppingBag },
  see: { label: 'See', Icon: Landmark },
}

export const EXTRA_TYPES = Object.keys(EXTRA_META) as GuideExtraType[]
