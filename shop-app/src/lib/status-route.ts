export type ShopStatus =
  'PENDING_DOCUMENTS' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export function getRouteForShopStatus(status: ShopStatus): string {
  switch (status) {
    case 'PENDING_DOCUMENTS':
      return '/(onboarding)/documents';
    case 'PENDING_REVIEW':
      return '/(onboarding)/pending-review';
    case 'REJECTED':
      return '/(onboarding)/rejected';
    case 'APPROVED':
      return '/(shop)/home';
    case 'SUSPENDED':
      return '/(onboarding)/suspended';
  }
}
