export type EvidenceLevel = "weak" | "medium" | "strong";

export interface GrowthWindow {
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  followers: number | null;
  growth: number | null;
  hours: number;
  like_rate?: number | null;
  engagement_rate?: number | null;
  like_to_audience?: number | null;
}

export interface InstagramReel {
  id: string;
  title: string;
  published: number;
  duration: number | null;
  url: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  reach: number | null;
  avg_seconds: number | null;
  skip_rate: number | null;
  gain24: number | null;
  trail: [string, number][];
  like_rate: number | null;
  engagement_rate: number | null;
  like_to_audience: number | null;
  cover?: string | null;
}

export interface MatchedPiece {
  id: string;
  slug: string;
  titleBn: string;
  kind: string;
  reelUrl: string | null;
  series: { id: string; slug: string; titleBn: string } | null;
}

export interface EnrichedReel extends InstagramReel {
  shortcode: string | null;
  piece: MatchedPiece | null;
}

export interface AudienceTiming {
  full_days: number;
  evidence: EvidenceLevel;
  busiest_three: { hours: number[]; avg_views: number } | null;
  hourly: Array<{ hour: number; views: number | null; likes: number | null; comments: number | null }>;
  upload_hours: Array<{ hour: number; typical: number | null; n: number }>;
  best_upload_hour: { hour: number; typical: number; n: number } | null;
}

export interface WeekdayStat {
  weekday: string;
  typical: number | null;
  n: number;
  evidence: EvidenceLevel;
}

export interface AdviceItem {
  title: string;
  why: string;
  action: string;
  evidence: EvidenceLevel;
  n: number;
  disprove: string;
}

export interface InstagramReportPayload {
  kind: "instagram-report";
  sent: number;
  at: number;
  from: number;
  account: {
    ok: boolean;
    note: string;
    read_at: number | null;
    videos?: number;
    followers?: number | null;
    totals?: {
      views: number | null;
      likes: number | null;
      comments: number | null;
      shares: number | null;
      saves: number | null;
      like_rate: number | null;
      engagement_rate: number | null;
      like_to_audience: number | null;
    };
    typical?: number | null;
    recent_typical?: number | null;
    recent_n?: number;
    earlier_typical?: number | null;
    earlier_n?: number;
    trend?: number | null;
    uploads?: Array<{ id: string; title: string; published: number; url: string }> | null;
    window?: GrowthWindow;
    periods?: {
      half_day: GrowthWindow;
      day: GrowthWindow;
      week: GrowthWindow;
      month: GrowthWindow;
    };
  };
  audience_insights?: {
    online_followers?: Record<string, number> | null;
    demographics?: Record<string, Array<{ dimension_values: string[]; value: number }>> | null;
    reason?: string | null;
  } | null;
  timing: AudienceTiming;
  weekdays: WeekdayStat[];
  recommendations: AdviceItem[];
  reels: InstagramReel[];
  daily: [string, number][];
  totals: [string, number | null, number | null, number][];
  weeks: [string, number, number][];
  hours: [string, number, number, number, number][];
  reports: Array<{
    at: number;
    from: number;
    ok: boolean;
    uploads: number | null;
    window: GrowthWindow | null;
  }>;
}

export interface InstagramLivePayload {
  kind: "instagram-live";
  sent: number;
  at: number;
  ok: boolean;
  read_at: number | null;
  views: number | null;
  videos: number | null;
  five: number | null;
  hour: number | null;
  today: number | null;
  since: number | null;
  followers?: number | null;
  followers_hour?: number | null;
  followers_today?: number | null;
  follow_rate?: number | null;
  comments?: number | null;
  comments_five?: number | null;
  comments_hour?: number | null;
  comments_today?: number | null;
  comment_rate?: number | null;
  likes?: number | null;
  likes_hour?: number | null;
  likes_today?: number | null;
  buckets: [number, number | null][];
  rising: Array<{
    id: string;
    title: string;
    url: string;
    views: number | null;
    hour: number;
  }>;
}
