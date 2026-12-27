export interface TickerInput {
  id: string;
  symbol: string;
  weight: number;
}

export interface Portfolio {
  tickers: TickerInput[];
  initialValue: number;
  startDate: string;
  endDate: string;
}

export interface HistoricalDataPoint {
  date: string;
  price: number;
}

export interface PortfolioDataPoint {
    date: string;
    value: number;
}

export interface CorrelationMatrix {
  headers: string[];
  values: (number | string)[][];
}

export interface BacktestResults {
  startDate: string;
  endDate: string;
  warning?: string;
  annualReturn: number;
  annualVolatility: number;
  maxDrawdown: number;
  sharpeRatio: number;
  portfolioHistory: PortfolioDataPoint[];
  correlationMatrix: CorrelationMatrix;
  benchmarkHistory: PortfolioDataPoint[];
}

export interface SavedPortfolio {
  id: string;
  name: string;
  savedAt: string;
  portfolio: Portfolio; // The configuration
  results: BacktestResults; // The results from that run
}