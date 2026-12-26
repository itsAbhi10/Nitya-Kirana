export interface DashboardSummary {
  activeOrders: number;
  totalOrders: number;
}

export interface DashboardData {
  greeting: string;
  customer: {
    fullName: string;
  };
  summary: DashboardSummary;
  nearbyShops: unknown[];
  recentOrders: unknown[];
  notices: string[];
}
