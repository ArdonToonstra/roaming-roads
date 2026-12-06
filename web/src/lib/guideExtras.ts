import type { GuideExtraType } from '@/types/content'

// ponytail: extras are still validated in content but no longer shown anywhere; drop them from the YAML and types if they stay unused.
export const EXTRA_TYPES: GuideExtraType[] = ['eat', 'drink', 'shop', 'see']
