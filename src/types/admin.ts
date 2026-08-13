export type MetricResult<T> =
  | { status: "ok"; data: T }
  | { status: "error"; message: string }
  | { status: "empty"; data: T };

export type OverviewMetrics = {
  /** Source: public.profiles (count of profile rows). */
  totalUsers: number;
  newUsersToday: number;
  newUsersLast7Days: number;
  completedWalksToday: number;
  completedWalksLast7Days: number;
  /**
   * Active saved_routes count. null when public.saved_routes is missing live.
   */
  savedRoutesTotal: number | null;
  publishedSpecialTours: number;
  /** Average of non-null scenery_score on walk_activities. */
  avgSceneryScore: number | null;
  /**
   * Average Walk-Feeling (1–5) from mood_raw.
   * Encoding: Rough=1, Low=2, Okay=3, Good=4, Great=5.
   */
  avgWalkFeeling: number | null;
  timezone: string;
};

export type AdminUserRow = {
  ownerId: string;
  ownerIdShort: string;
  registeredAt: string;
  onboardingCompleted: boolean;
  completedWalks: number;
  /**
   * Active saved_routes count (deleted_at IS NULL).
   * null = Kennzahl nicht verfügbar (z. B. Tabelle fehlt live).
   */
  savedRoutes: number | null;
  lastCompletedWalkAt: string | null;
  deletionRequested: boolean;
};

export type UsersPageData = {
  rows: AdminUserRow[];
  page: number;
  pageSize: number;
  total: number;
  /** false when public.saved_routes is missing or the count query failed. */
  savedRoutesAvailable: boolean;
  savedRoutesUnavailableReason: string | null;
};

export type WalksAnalytics = {
  completedByDay: Record<string, number>;
  avgDistanceMeters: number | null;
  avgDurationSeconds: number | null;
  avgSceneryScore: number | null;
  statusDistribution: {
    completed: number;
    cancelled: number;
    interrupted: number;
  };
  feelingDistribution: Record<string, number>;
  timezone: string;
  dayKeys: string[];
};

export type RoutesAnalytics = {
  totalActive: number;
  softDeleted: number;
  savedByDay: Record<string, number>;
  avgPlannedDistanceMeters: number | null;
  avgSceneryScore: number | null;
  avgGreenPercentage: number | null;
  timezone: string;
  dayKeys: string[];
  generationNote: string;
};

export type SpecialTourRow = {
  id: string;
  title: string;
  isPublished: boolean;
  isPremium: boolean;
  distanceKm: number;
  durationMinutes: number;
  difficulty: string;
  startName: string;
  hasGpxPath: boolean;
};

export type UnavailableMetric = {
  name: string;
  reason: string;
};
