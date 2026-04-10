export type Sentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE";
export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH";
export type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";

export interface DashboardSummary {
  totalMentions: number;
  positiveMentions: number;
  neutralMentions: number;
  negativeMentions: number;
  openAlerts: number;
}

export interface Mention {
  id: number;
  keyword: string;
  source: string;
  author: string;
  title: string;
  content: string;
  sourceUrl: string | null;
  publishedAt: string;
  collectedAt: string;
  sentiment: Sentiment | null;
  reputationScore: number | string | null;
  trending: boolean | null;
}

export interface SearchHistoryEntry {
  id: number;
  keyword: string;
  resultsFound: number;
  searchedAt: string;
}

export interface SearchResponse {
  searchId: number;
  keyword: string;
  resultsFound: number;
  searchedAt: string;
  mentions: Mention[];
}

export interface AlertItem {
  id: number;
  title: string;
  description: string;
  severity: AlertSeverity;
  status: AlertStatus;
  createdAt: string;
}

export interface MarketQuote {
  symbol: string;
  open: number | string | null;
  high: number | string | null;
  low: number | string | null;
  price: number | string | null;
  volume: number | null;
  latestTradingDay: string | null;
  previousClose: number | string | null;
  change: number | string | null;
  changePercent: string | null;
}
