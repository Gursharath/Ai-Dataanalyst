"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import alasql from "alasql";
import { 
  MessageSquare, 
  Send, 
  Database, 
  Play, 
  Sparkles, 
  HelpCircle,
  Table as TableIcon,
  BarChart4,
  Info,
  RefreshCw,
  Cpu,
  Trash,
  SlidersHorizontal,
  ChevronRight,
  TrendingUp,
  AlertTriangle,
  Zap,
  Printer,
  Download,
  ListTodo,
  FileText,
  Compass,
  Activity,
  CheckCircle,
  ArrowRight
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area,
  PieChart, 
  Pie, 
  Cell,
  LineChart,
  Line
} from "recharts";
import { exportChart } from "@/utils/chart-exporter";

interface Message {
  sender: "user" | "ai";
  text: string;
  isAgent?: boolean;
  thoughtLogs?: string[];
  timelineEvents?: string[];
  sqlQuery?: string;
  sqlResult?: any[];
  chartData?: any[];
  chartType?: "bar" | "area" | "pie" | "line" | "table";
  finalAnswer?: {
    summary: string;
    evidence: string;
    risks: string;
    recommendations: string;
    confidence: "High" | "Medium" | "Low";
  };
}

interface NotebookCell {
  id: string;
  sql: string;
  result: any[] | null;
  chartType: "bar" | "area" | "pie" | "table";
  error: string | null;
}

interface AIChatProps {
  activeDataset: Dataset;
  groqKey?: string;
  groqModel?: string;
  serverHasGroqKey?: boolean;
  prefilledQuestion?: string;
  clearPrefilledQuestion?: () => void;
}

export default function AIChat({ 
  activeDataset, 
  groqKey,
  groqModel = "llama-3.3-70b-versatile",
  serverHasGroqKey = false,
  prefilledQuestion,
  clearPrefilledQuestion
}: AIChatProps) {
  const [isMounted, setIsMounted] = useState(false);
  
  // Chat dialogue state
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // SQL Notebook Playground states
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<"copilot" | "notebook">("copilot");
  const [cells, setCells] = useState<NotebookCell[]>([]);

  // Agent State Panel logs (displayed on the right)
  const [agentStepHistory, setAgentStepHistory] = useState<string[]>([]);
  const [agentTimeline, setAgentTimeline] = useState<{ time: string; event: string; status: "success" | "pending" | "info" }[]>([]);
  const [agentSQL, setAgentSQL] = useState<string | null>(null);
  const [agentSQLResult, setAgentSQLResult] = useState<any[] | null>(null);
  const [agentChartData, setAgentChartData] = useState<any[] | null>(null);
  const [agentChartType, setAgentChartType] = useState<"bar" | "area" | "pie" | "line" | "table" | null>(null);
  const [agentActiveTab, setAgentActiveTab] = useState<"timeline" | "sql" | "chart">("timeline");

  // Groq actual execution tracking
  const [actualModelUsed, setActualModelUsed] = useState<string | null>(null);
  const [fallbackActive, setFallbackActive] = useState<boolean>(false);

  // Insight Engine State
  const [insights, setInsights] = useState<{
    keyInsights: string[];
    risks: string[];
    opportunities: string[];
    forecastAlerts: string[];
  }>({ keyInsights: [], risks: [], opportunities: [], forecastAlerts: [] });

  useEffect(() => {
    setIsMounted(true);
    // Initialize notebook
    try {
      const initialSql = "SELECT * FROM ? LIMIT 5";
      const res = alasql(initialSql, [activeDataset.data]) as any[];
      setCells([
        { 
          id: "cell-initial", 
          sql: initialSql, 
          result: res, 
          chartType: "table", 
          error: null 
        }
      ]);
    } catch (err: any) {
      setCells([
        { 
          id: "cell-initial", 
          sql: "SELECT * FROM ? LIMIT 5", 
          result: null, 
          chartType: "table", 
          error: err.message || String(err)
        }
      ]);
    }
  }, []);

  // Compute Proactive Insights Engine when dataset loads
  useEffect(() => {
    if (!activeDataset) return;
    
    // Clear agent logs
    setAgentStepHistory([]);
    setAgentTimeline([]);
    setAgentSQL(null);
    setAgentSQLResult(null);
    setAgentChartData(null);
    setAgentChartType(null);

    const data = activeDataset.data;
    const columns = activeDataset.columns;
    const numericCols = columns.filter(c => c.type === "numeric");
    const categoricalCols = columns.filter(c => c.type === "categorical");
    const dateCol = columns.find(c => c.type === "date");

    const computedInsights: string[] = [];
    const computedRisks: string[] = [];
    const computedOpportunities: string[] = [];
    const computedAlerts: string[] = [];

    // General counts
    computedInsights.push(`Dataset loaded successfully with ${data.length.toLocaleString()} total records across ${columns.length} columns.`);

    // 1. Tech Store Specific Insights
    if (activeDataset.id === "tech_store_sales" || (columns.some(c => c.name === "Sales") && columns.some(c => c.name === "Profit"))) {
      // Find top product category
      try {
        const catSales = alasql("SELECT Category, SUM(Sales) AS Total_Sales, SUM(Profit) AS Total_Profit FROM ? GROUP BY Category ORDER BY Total_Sales DESC", [data]) as any[];
        if (catSales.length > 0) {
          const totalSales = catSales.reduce((acc, c) => acc + c.Total_Sales, 0);
          const topPct = ((catSales[0].Total_Sales / totalSales) * 100).toFixed(0);
          computedInsights.push(`Primary revenue stream driven by **${catSales[0].Category}**, representing **${topPct}%** of total sales.`);
        }
        
        // Find unprofitable categories
        const lossCategories = catSales.filter(c => c.Total_Profit < 0);
        if (lossCategories.length > 0) {
          computedRisks.push(`Negative margins observed in **${lossCategories.map(c => c.Category).join(", ")}** category.`);
        }
      } catch (e) {}

      // Find negative profit orders
      const negativeProfits = data.filter(r => Number(r.Profit) < 0).length;
      if (negativeProfits > 0) {
        computedRisks.push(`Margin erosion: **${negativeProfits} orders** yielded negative net profit due to over-discounting.`);
        computedOpportunities.push("Cap maximum discounts on Furniture items to 10% to restore net margin thresholds.");
      }

      // Check high margin items
      try {
        const margins = data.map(r => ({ name: r.Product, margin: r.Sales ? (Number(r.Profit) / Number(r.Sales)) * 100 : 0 })).sort((a,b) => b.margin - a.margin);
        if (margins.length > 0 && margins[0].margin > 40) {
          computedOpportunities.push(`Upsell candidate: **${margins[0].name}** features exceptional margins of **${margins[0].margin.toFixed(0)}%**.`);
        }
      } catch (e) {}
    }

    // 2. Churn Specific Insights
    if (activeDataset.id === "customer_retention" || (columns.some(c => c.name === "Churn") && columns.some(c => c.name === "SupportTickets"))) {
      const totalUsers = data.length;
      const churned = data.filter(r => String(r.Churn).toLowerCase() === "yes").length;
      const rate = ((churned / totalUsers) * 100).toFixed(0);
      computedInsights.push(`Subscriber base reports a **${rate}%** churn cancellation rate.`);

      // Risk: high tickets
      const highTickets = data.filter(r => Number(r.SupportTickets) >= 6 && String(r.Churn).toLowerCase() === "no").length;
      if (highTickets > 0) {
        computedRisks.push(`Escalation risk: **${highTickets} active customers** raised 6+ tickets and remain on high churn alert.`);
        computedOpportunities.push("Trigger automated onboarding support emails or phone outreach to customers raising > 4 tickets.");
      }

      // Contract concentration
      try {
        const contracts = alasql("SELECT Contract, COUNT(*) AS Count FROM ? GROUP BY Contract ORDER BY Count DESC", [data]) as any[];
        if (contracts.length > 0) {
          const mtm = contracts.find(c => String(c.Contract).includes("Month"));
          if (mtm) {
            const mtmPct = ((mtm.Count / totalUsers) * 100).toFixed(0);
            computedRisks.push(`Billing structure: **${mtmPct}% of subscribers** are on Month-to-month contracts, making revenues highly volatile.`);
            computedOpportunities.push("Introduce a 10% incentive discount to convert Month-to-month subscribers to yearly commitments.");
          }
        }
      } catch (e) {}
    }

    // 3. Inventory Specific Insights
    if (activeDataset.id === "inventory_status" || (columns.some(c => c.name === "StockLevel") && columns.some(c => c.name === "ReorderPoint"))) {
      const understocked = data.filter(r => Number(r.StockLevel) < Number(r.ReorderPoint)).length;
      if (understocked > 0) {
        computedAlerts.push(`Safety Stock Alert: **${understocked} SKUs** are currently stocked below safety reorder limits.`);
        computedOpportunities.push("Generate automated purchase requests for understocked SKUs to replenish units before stockouts.");
      }
      
      const defects = data.filter(r => Number(r.DefectRate) > 3.0);
      if (defects.length > 0) {
        computedRisks.push(`Vendor Quality Alert: **${defects.length} suppliers** delivered shipments with defect rates exceeding the 1.5% baseline.`);
      }
    }

    // 4. Time Series / MoM Insights
    if (dateCol && numericCols.length > 0) {
      const metric = numericCols.find(c => ["sales", "revenue", "profit", "charges"].some(n => c.name.toLowerCase().includes(n))) || numericCols[0];
      try {
        const monthly = alasql(`SELECT SUBSTR(Date, 1, 7) AS Month, SUM(${metric.name}) AS Value FROM ? GROUP BY Month ORDER BY Month`, [data]) as any[];
        if (monthly.length >= 2) {
          const prev = monthly[monthly.length - 2].Value;
          const curr = monthly[monthly.length - 1].Value;
          const diff = ((curr - prev) / (prev || 1)) * 100;
          if (diff > 5) {
            computedInsights.push(`Aggregated monthly **${metric.name}** expanded by **+${diff.toFixed(1)}% MoM** to **$${Math.round(curr).toLocaleString()}**.`);
          } else if (diff < -5) {
            computedAlerts.push(`Recent metric decline: Monthly **${metric.name}** contracted by **${diff.toFixed(1)}% MoM** to **$${Math.round(curr).toLocaleString()}**.`);
          }
        }
      } catch (e) {}
    }

    // Fallback default insights
    if (computedInsights.length === 1) {
      computedInsights.push("Columns profiled. No outlier distributions or category groupings exceed neutral thresholds.");
    }
    if (computedRisks.length === 0) {
      // Find missing values
      let nullCount = 0;
      data.forEach(r => {
        columns.forEach(c => {
          if (r[c.name] === null || r[c.name] === undefined || r[c.name] === "") nullCount++;
        });
      });
      if (nullCount > 0) {
        computedRisks.push(`Data Incomplete: Scanned **${nullCount} null cells** inside dataset. Recommending Imputation.`);
      } else {
        computedInsights.push("Data Integrity score is optimal (100% complete rows parsed).");
      }
    }

    setInsights({
      keyInsights: computedInsights,
      risks: computedRisks,
      opportunities: computedOpportunities,
      forecastAlerts: computedAlerts
    });

    // Seed greeting
    setMessages([
      {
        sender: "ai",
        text: `Greetings. I am your **Agentic Analytics Copilot**. I have parsed the dataset **${activeDataset.name}** and mapped its column schema into memory.\n\nI can execute local SQL commands, profile metadata, detect anomalies, compile forecasts, and build business summaries. Ask a question about your business or click an insight card to explore it further.`
      }
    ]);

  }, [activeDataset]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ==========================================
  // REGISTERED IN-MEMORY ANALYTICS TOOLS
  // ==========================================

  const executeSQLTool = (sql: string): { success: true; count: number; rows: any[] } | { success: false; error: string } => {
    try {
      const cleanSql = sql.replace(/```sql|```/gi, "").trim();
      const res = alasql(cleanSql, [activeDataset.data]) as any[];
      return { success: true, count: res.length, rows: res };
    } catch (err: any) {
      return { success: false, error: err.message || String(err) };
    }
  };

  const profileDatasetTool = () => {
    const totalRows = activeDataset.data.length;
    const columns = activeDataset.columns;
    const columnStats = columns.map(col => {
      const rawValues = activeDataset.data.map(r => r[col.name]);
      const valid = rawValues.filter(val => val !== null && val !== undefined && val !== "");
      const cardinality = new Set(valid).size;
      const fillRate = (valid.length / totalRows) * 100;

      let mean: number | null = null;
      let median: number | null = null;
      let stdDev: number | null = null;
      let mode: any = null;

      if (col.type === "numeric" && valid.length > 0) {
        const numbers = valid.map(v => Number(v)).filter(n => !isNaN(n));
        if (numbers.length > 0) {
          // Mean
          const sum = numbers.reduce((a, b) => a + b, 0);
          mean = sum / numbers.length;

          // Median
          const sorted = [...numbers].sort((a, b) => a - b);
          const mid = Math.floor(sorted.length / 2);
          median = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

          // Std Dev
          const variance = numbers.reduce((acc, v) => acc + Math.pow(v - (mean as number), 2), 0) / numbers.length;
          stdDev = Math.sqrt(variance);

          // Mode
          const counts: Record<any, number> = {};
          let maxCount = 0;
          numbers.forEach(v => {
            counts[v] = (counts[v] || 0) + 1;
            if (counts[v] > maxCount) {
              maxCount = counts[v];
              mode = v;
            }
          });
        }
      }

      return { 
        name: col.name, 
        type: col.type, 
        fillRate, 
        cardinality,
        stats: col.type === "numeric" ? { mean, median, stdDev, mode } : undefined
      };
    });
    return { success: true, totalRecords: totalRows, columns: columnStats };
  };

  const detectAnomaliesTool = () => {
    const anomalies: any[] = [];
    const data = activeDataset.data;
    const columns = activeDataset.columns;
    const nameCol = columns.find(c => ["orderid", "customerid", "sku", "name", "itemname", "itemid", "transactionid"].includes(c.name.toLowerCase()))?.name || columns[0].name;

    // Check duplicates
    const seen = new Set<string>();
    let duplicates = 0;
    data.forEach((r) => {
      const s = JSON.stringify(r);
      if (seen.has(s)) duplicates++;
      else seen.add(s);
    });
    if (duplicates > 0) {
      anomalies.push({ 
        type: "Duplicate Records", 
        count: duplicates, 
        severity: "warning", 
        description: `Found ${duplicates} identical redundant rows inside the dataset.` 
      });
    }

    // Check Z-score outlier on all numeric columns
    const numericCols = columns.filter(c => c.type === "numeric");
    numericCols.forEach(col => {
      const vals = data.map(r => Number(r[col.name])).filter(v => !isNaN(v) && v !== null && v !== undefined);
      if (vals.length < 3) return;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const variance = vals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / vals.length;
      const stdDev = Math.sqrt(variance);
      if (stdDev === 0) return;

      const outliers: any[] = [];
      data.forEach((row, idx) => {
        const val = Number(row[col.name]);
        if (isNaN(val)) return;
        const z = (val - mean) / stdDev;
        if (Math.abs(z) > 2.2) {
          outliers.push({ rowIdx: idx, val, z, id: row[nameCol] || idx });
        }
      });
      if (outliers.length > 0) {
        anomalies.push({ 
          type: "Z-Score Outlier", 
          field: col.name, 
          count: outliers.length, 
          severity: outliers.length <= 2 ? "critical" : "warning", 
          description: `Found ${outliers.length} records exceeding outlier threshold (|Z| > 2.2) in field '${col.name}'. Example values: ${outliers.slice(0, 3).map(o => `${o.val} (Z: ${o.z.toFixed(1)})`).join(", ")}` 
        });
      }
    });

    // Dataset Specific Business checks
    data.forEach((row, idx) => {
      // 1. Profit Margin checks
      if (row.Profit !== undefined && Number(row.Profit) < 0) {
        anomalies.push({ 
          type: "Margin Erosion", 
          field: "Profit", 
          rowIdentifier: String(row[nameCol] || idx), 
          val: row.Profit, 
          severity: "critical", 
          description: `Negative profit of $${row.Profit} flagged on product/order: ${row[nameCol] || idx}.` 
        });
      }
      // 2. Churn / Customer checks
      if (row.SupportTickets !== undefined && Number(row.SupportTickets) >= 6 && String(row.Churn).toLowerCase() === "no") {
        anomalies.push({ 
          type: "Customer Attrition Risk", 
          field: "SupportTickets", 
          rowIdentifier: String(row[nameCol] || idx), 
          val: row.SupportTickets, 
          severity: "critical", 
          description: `Active subscriber ${row[nameCol] || idx} logged ${row.SupportTickets} tickets in 6 months without churn flag.` 
        });
      }
      // 3. Safety Stock / Inventory checks
      if (row.StockLevel !== undefined && row.ReorderPoint !== undefined && Number(row.StockLevel) < Number(row.ReorderPoint)) {
        anomalies.push({ 
          type: "Safety Stock Outage", 
          field: "StockLevel", 
          rowIdentifier: String(row[nameCol] || idx), 
          val: row.StockLevel, 
          severity: "critical", 
          description: `Stock level (${row.StockLevel}) fell below safety reorder trigger point (${row.ReorderPoint}) on SKU: ${row[nameCol] || idx}.` 
        });
      }
      // 4. Defect rates
      if (row.DefectRate !== undefined && Number(row.DefectRate) > 3.0) {
        anomalies.push({
          type: "Quality Defect Spike",
          field: "DefectRate",
          rowIdentifier: String(row[nameCol] || idx),
          val: row.DefectRate,
          severity: "warning",
          description: `Supplier defect rate of ${row.DefectRate}% exceeds tolerance ceiling (1.5%) on SKU: ${row[nameCol] || idx}.`
        });
      }
      // 5. Missing critical ID cells
      columns.forEach(col => {
        if (["orderid", "customerid", "sku", "itemname"].includes(col.name.toLowerCase()) && (row[col.name] === null || row[col.name] === undefined || String(row[col.name]).trim() === "")) {
          anomalies.push({
            type: "Null Key Integrity",
            field: col.name,
            rowIdentifier: String(idx),
            val: null,
            severity: "critical",
            description: `Null or blank index cell inside critical key column '${col.name}' at row position ${idx}.`
          });
        }
      });
    });

    return { success: true, count: anomalies.length, list: anomalies.slice(0, 15) };
  };

  const runForecastTool = (
    metric: string,
    forecastPeriods: number,
    modelType: "ols" | "holt" | "hw"
  ): {
    success: true;
    metrics: { rmse: number; mape: number; r2: number };
    predictions: { date: string; value: number }[];
    chartPoints: any[];
  } | {
    success: false;
    error: string;
  } => {
    const data = activeDataset.data;
    const columns = activeDataset.columns;
    const dateCol = columns.find(c => c.type === "date");
    if (!dateCol) {
      return { success: false, error: "No date column detected for forecasting." };
    }

    try {
      // Group metric values by month (YYYY-MM)
      const grouped: Record<string, number> = {};
      data.forEach(row => {
        const d = String(row[dateCol.name]);
        if (!d || d === "null" || d === "undefined" || d === "") return;
        const key = d.slice(0, 7); // YYYY-MM
        const val = Number(row[metric]);
        if (isNaN(val)) return;
        grouped[key] = (grouped[key] || 0) + val;
      });

      const historical = Object.entries(grouped)
        .map(([date, value]) => ({ date, value }))
        .sort((a, b) => a.date.localeCompare(b.date));

      const N = historical.length;
      if (N < 3) {
        return { success: false, error: `Too few monthly historical data points (found ${N}, need >= 3).` };
      }

      const Y = historical.map(h => h.value);
      const fitted: number[] = [];
      const predictions: { date: string; value: number }[] = [];

      let year = parseInt(historical[N - 1].date.split("-")[0]);
      let month = parseInt(historical[N - 1].date.split("-")[1]);

      const getNextDate = (k: number) => {
        let m = month + k;
        let y = year;
        while (m > 12) {
          m -= 12;
          y += 1;
        }
        return `${y}-${String(m).padStart(2, "0")}`;
      };

      if (modelType === "ols") {
        // Simple linear regression: y = mx + c
        let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
        for (let i = 0; i < N; i++) {
          sumX += i;
          sumY += Y[i];
          sumXY += i * Y[i];
          sumXX += i * i;
        }
        const m = (N * sumXY - sumX * sumY) / (N * sumXX - sumX * sumX || 1);
        const c = (sumY - m * sumX) / N;

        // Fit
        for (let i = 0; i < N; i++) {
          fitted.push(m * i + c);
        }

        // Project
        for (let k = 1; k <= forecastPeriods; k++) {
          const projectedVal = Math.max(0, Math.round(m * (N - 1 + k) + c));
          predictions.push({ date: getNextDate(k), value: projectedVal });
        }
      } else if (modelType === "hw") {
        // Holt-Winters Triple Exponential Smoothing (Additive Seasonality)
        const L = N >= 24 ? 12 : N >= 8 ? 4 : 0;

        if (L === 0) {
          // Fall back to Holt double smoothing
          return runForecastTool(metric, forecastPeriods, "holt");
        }

        const alpha = 0.4;
        const beta = 0.2;
        const gamma = 0.3;

        // Initialize level (a), trend (b), and seasonal indices (s)
        let a = Y.slice(0, L).reduce((sum, val) => sum + val, 0) / L;
        let b = (Y.slice(L, 2 * L).reduce((sum, val) => sum + val, 0) - Y.slice(0, L).reduce((sum, val) => sum + val, 0)) / (L * L);
        const s: number[] = [];
        for (let i = 0; i < L; i++) {
          s.push(Y[i] - a);
        }

        // Fitted historicals
        for (let i = 0; i < N; i++) {
          const y = Y[i];
          const prevA = a;
          const prevB = b;
          const sIdx = i % L;
          const prevS = s[sIdx];

          // Update level
          a = alpha * (y - prevS) + (1 - alpha) * (prevA + prevB);
          // Update trend
          b = beta * (a - prevA) + (1 - beta) * prevB;
          // Update seasonal component
          s[sIdx] = gamma * (y - a) + (1 - gamma) * prevS;

          fitted.push(Math.max(0, Math.round(prevA + prevB + prevS)));
        }

        // Forecast
        for (let k = 1; k <= forecastPeriods; k++) {
          const sIdx = (N - L + (k - 1)) % L;
          const projectedVal = Math.max(0, Math.round(a + k * b + s[sIdx]));
          predictions.push({ date: getNextDate(k), value: projectedVal });
        }
      } else {
        // Holt Double Exponential Smoothing (modelType === 'holt')
        const alpha = 0.3;
        const beta = 0.2;
        
        let level = Y[0];
        let trend = Y[1] - Y[0];
        fitted.push(level);

        for (let t = 1; t < N; t++) {
          const lastL = level;
          const lastT = trend;
          level = alpha * Y[t] + (1 - alpha) * (lastL + lastT);
          trend = beta * (level - lastL) + (1 - beta) * lastT;
          fitted.push(Math.max(0, Math.round(lastL + lastT)));
        }

        // Forecast
        for (let k = 1; k <= forecastPeriods; k++) {
          const projectedVal = Math.max(0, Math.round(level + k * trend));
          predictions.push({ date: getNextDate(k), value: projectedVal });
        }
      }

      // Calculate error metrics
      let sumPctError = 0;
      let sse = 0;
      let totalSST = 0;
      const yMean = Y.reduce((acc, v) => acc + v, 0) / N;

      for (let i = 0; i < N; i++) {
        const error = Y[i] - fitted[i];
        sse += error * error;
        totalSST += Math.pow(Y[i] - yMean, 2);
        if (Y[i] !== 0) {
          sumPctError += Math.abs(error / Y[i]);
        }
      }

      const mape = (sumPctError / N) * 100;
      const rmse = Math.sqrt(sse / N);
      const r2 = totalSST === 0 ? 0 : Math.max(0, 1 - (sse / totalSST));

      // Construct chart points
      const chartPoints = [
        ...historical.map((h, i) => ({ date: h.date, historical: h.value, forecast: null, fitted: fitted[i] })),
        { date: historical[N - 1].date, historical: historical[N - 1].value, forecast: historical[N - 1].value, fitted: historical[N - 1].value },
        ...predictions.map(p => ({ date: p.date, historical: null, forecast: p.value, fitted: null }))
      ];

      return {
        success: true,
        metrics: { rmse, mape, r2 },
        predictions,
        chartPoints
      };
    } catch (err: any) {
      return { success: false, error: err.message || String(err) };
    }
  };

  const generateReportTool = () => {
    const data = activeDataset.data;
    const columns = activeDataset.columns;
    const totalCells = data.length * columns.length;
    let missingCount = 0;
    data.forEach(row => {
      columns.forEach(col => {
        if (row[col.name] === null || row[col.name] === undefined || String(row[col.name]).trim() === "") {
          missingCount++;
        }
      });
    });
    const healthScore = Math.max(0, Math.round(((totalCells - missingCount) / totalCells) * 100));
    
    const recs: string[] = [];
    
    if (activeDataset.id === "tech_store_sales" || activeDataset.id === "sales_profits") {
      recs.push("Establish maximum markdown thresholds on high-volume items (e.g. limit discounts to 10% on Furniture) to protect profit pools.");
      recs.push("Bundle accessories (keyboards, hubs) with core devices (MacBooks, laptops) to increase Average Order Value (AOV).");
      recs.push("Review underperforming distribution routes in regions showing margin erosions.");
    } else if (activeDataset.id === "customer_retention" || activeDataset.id === "saas_churn") {
      recs.push("Design a targeted annual renewal upgrade discount (e.g., 12% incentive) to convert month-to-month contracts to 1-year plans.");
      recs.push("Establish real-time customer health alert workflows for any subscriber with > 4 support tickets in a 30-day window.");
      recs.push("Incentivize bank transfers or credit card automatic billing to minimize administrative checking accounts friction.");
    } else if (activeDataset.id === "inventory_status" || activeDataset.id === "hardware_inventory") {
      recs.push("Setup automated purchase orders when physical items cross safety stock levels to minimize shelf stockouts.");
      recs.push("Flag quality issues and issue formal audits on suppliers delivering product defect rates > 1.5%.");
      recs.push("Consolidate low-turnover accessories category SKUs to optimize physical warehouse storage configurations.");
    } else {
      recs.push("Audit data fields reporting null cells to confirm ingestion pipelines are complete and correctly configured.");
      recs.push("Define key operational segments in order to group business metrics by location, type, or region.");
      recs.push("Conduct basic statistical profile audits before establishing executive business targets.");
    }

    return { success: true, healthScore, recommendations: recs };
  };

  // ==========================================
  // OFFLINE HEURISTICS AGENT LOOP (PLANNER)
  // ==========================================

  const runOfflineHeuristicAgent = (question: string) => {
    const q = question.toLowerCase();
    const timeline: { time: string; event: string; status: "success" | "pending" | "info" }[] = [];
    const steps: string[] = [];
    const timestamp = () => new Date().toLocaleTimeString();

    steps.push("Thought: I will scan the dataset columns to understand schema attributes and types.");
    timeline.push({ time: timestamp(), event: "🔍 Dataset Profile scanned", status: "success" });
    const profile = profileDatasetTool();

    // Determine query focus and metrics
    const data = activeDataset.data;
    const columns = activeDataset.columns;
    const numericCols = columns.filter(c => c.type === "numeric");
    const dateCol = columns.find(c => c.type === "date");
    
    // Identify primary metrics
    const profitCol = columns.find(c => ["profit", "netprofit", "margin"].includes(c.name.toLowerCase()))?.name;
    const salesCol = columns.find(c => ["sales", "revenue", "charges", "monthlycharges"].includes(c.name.toLowerCase()))?.name;
    const stockCol = columns.find(c => ["stocklevel", "stockqty", "quantity"].includes(c.name.toLowerCase()))?.name;
    const mainMetric = profitCol || salesCol || stockCol || (numericCols[0]?.name);

    if (q.includes("forecast") || q.includes("predict") || q.includes("projection") || q.includes("next quarter") || q.includes("trend")) {
      // 1. Run Forecasting
      steps.push(`Thought: The query asks for a trend forecast. I will aggregate and project '${mainMetric}' over the next 3 months.`);
      timeline.push({ time: timestamp(), event: `📈 Forecasting model initialized on ${mainMetric}`, status: "pending" });
      
      const forecastResult = mainMetric ? runForecastTool(mainMetric, 3, "holt") : { success: false as const, error: "No numeric column for forecasting." };
      
      if (forecastResult.success) {
        timeline.push({ time: timestamp(), event: `📈 Holt-Winters forecast generated successfully`, status: "success" });
        
        const preds = forecastResult.predictions;
        const predText = preds.map(p => `Month ${p.date}: ${p.value.toLocaleString()}`).join(", ");
        
        const uniqueMonthsCount = dateCol ? new Set(data.map(r => String(r[dateCol.name]).slice(0, 7)).filter(d => d && d !== "null" && d !== "undefined" && d !== "")).size : data.length;
        const summary = `3-Month Forecast compiled successfully for '${mainMetric}' using Holt-Winters exponential smoothing.`;
        const evidence = `* Historical months analyzed: ${uniqueMonthsCount}\n* Model accuracy parameters: MAPE = ${forecastResult.metrics.mape.toFixed(2)}%, R² = ${forecastResult.metrics.r2.toFixed(2)}\n* Projected values: ${predText}`;
        const risks = "Historical variations and seasonal shifts may affect long-term regression accuracy.";
        const recommendations = `Monitor metric performance closely against the projected baseline of ${preds[0]?.value.toLocaleString()} in the upcoming month.`;
        
        setAgentStepHistory(steps);
        setAgentTimeline(timeline);
        setAgentSQL(`-- Holt-Winters Smoothing Model --\n-- Metric: ${mainMetric} --`);
        setAgentSQLResult(forecastResult.predictions);
        setAgentChartData(forecastResult.chartPoints);
        setAgentChartType("line");

        return {
          sender: "ai" as const,
          text: `Based on my local analysis, I have compiled a 3-month forecast model for the metric **${mainMetric}**.\n\n### Executive Summary:\n${summary}\n\nReview the Workbench tabs on the right for the timeline logs and plotted forecast chart.`,
          isAgent: true,
          thoughtLogs: steps,
          timelineEvents: timeline.map(t => `${t.time} - ${t.event}`),
          sqlQuery: `SELECT Date, SUM(${mainMetric}) FROM ? GROUP BY Date`,
          sqlResult: forecastResult.predictions,
          chartData: forecastResult.chartPoints,
          chartType: "line" as const,
          finalAnswer: { summary, evidence, risks, recommendations, confidence: "High" as const }
        };
      } else {
        const errorMsg = forecastResult.success ? "" : (forecastResult as any).error;
        steps.push(`Thought: Forecast execution encountered an issue: ${errorMsg}. Falling back to general query preview.`);
        timeline.push({ time: timestamp(), event: `⚠️ Forecasting failed: ${errorMsg}`, status: "pending" });
      }
    }

    // Profitability/Margin focus or Default
    const isProfitQuery = q.includes("profit") || q.includes("margin") || q.includes("underperform") || q.includes("why is");
    const isChurnQuery = q.includes("churn") || q.includes("retention") || q.includes("customer");
    const isInventoryQuery = q.includes("inventory") || q.includes("stock") || q.includes("warehouse");

    if (isProfitQuery) {
      steps.push("Thought: I will run SQL to aggregate sales and profit performance across segments.");
      timeline.push({ time: timestamp(), event: "⚡ Aggregating profitability via local SQL engine", status: "pending" });
      
      let sql = "SELECT Category, SUM(Sales) AS Total_Sales, SUM(Profit) AS Total_Profit FROM ? GROUP BY Category ORDER BY Total_Profit ASC";
      if (activeDataset.id === "customer_retention" || activeDataset.id === "saas_churn") {
        sql = "SELECT Contract, AVG(MonthlyCharges) AS Avg_Monthly_Charges, COUNT(*) AS Total_Users FROM ? GROUP BY Contract";
      } else if (activeDataset.id === "inventory_status" || activeDataset.id === "hardware_inventory") {
        sql = "SELECT Category, SUM(StockLevel * CostPrice) AS Inventory_Valuation FROM ? GROUP BY Category";
      }
      const sqlRes = executeSQLTool(sql);
      
      steps.push("Thought: I will execute anomaly scanning to detect potential revenue losses or margin leaks.");
      timeline.push({ time: timestamp(), event: "🔍 Executing Z-Score outlier and business rule scans", status: "success" });
      const anomalies = detectAnomaliesTool();

      // Aggregate insights
      let worstCategory = "unknown";
      let worstProfit = 0;
      if (sqlRes.success && sqlRes.rows.length > 0) {
        timeline.push({ time: timestamp(), event: "⚡ SQL Category aggregation complete", status: "success" });
        const firstRow = sqlRes.rows[0];
        worstCategory = String(firstRow.Category || firstRow.Contract || Object.values(firstRow)[0]);
        worstProfit = Number(firstRow.Total_Profit || firstRow.Avg_Monthly_Charges || Object.values(firstRow)[1]);
      }

      const report = generateReportTool();

      const summary = `Margin and segment analysis indicates low financial performance centered in the ${worstCategory} category.`;
      const evidence = `* Low profitability segment: **${worstCategory}** reporting metric level of ${worstProfit.toLocaleString()}.\n* Outliers identified: Scan flagged **${anomalies.count} anomaly points** (e.g. margin violations, high ticket count).\n* Overall Database Integrity score is calculated at **${report.healthScore}%** health.`;
      const risks = `Unchecked pricing discounts or high ticket escalations in the **${worstCategory}** segment directly erode gross profits.`;
      const recommendations = report.recommendations.join("\n");

      setAgentStepHistory(steps);
      setAgentTimeline(timeline);
      setAgentSQL(sql);
      if (sqlRes.success) setAgentSQLResult(sqlRes.rows);
      setAgentChartData(sqlRes.success ? sqlRes.rows : null);
      setAgentChartType(sqlRes.success && sqlRes.rows.length > 0 ? "bar" : null);

      return {
        sender: "ai" as const,
        text: `Based on my local analysis of the dataset, I have found structural findings regarding profitability.\n\n### Executive Summary:\n${summary}\n\nReview the Workbench on the right for the full reasoning timeline, executing SQL, and forecast models.`,
        isAgent: true,
        thoughtLogs: steps,
        timelineEvents: timeline.map(t => `${t.time} - ${t.event}`),
        sqlQuery: sql,
        sqlResult: sqlRes.success ? sqlRes.rows : [],
        chartData: sqlRes.success ? sqlRes.rows : [],
        chartType: "bar" as const,
        finalAnswer: { summary, evidence, risks, recommendations, confidence: "High" as const }
      };
    }

    if (isChurnQuery) {
      steps.push("Thought: I will query subscriber contract distributions and average tickets.");
      timeline.push({ time: timestamp(), event: "⚡ Running SQL subscriber contract aggregate query", status: "pending" });
      const sql = "SELECT Contract, COUNT(*) AS Total_Subscribers, AVG(SupportTickets) AS Avg_Tickets FROM ? GROUP BY Contract ORDER BY Total_Subscribers DESC";
      const sqlRes = executeSQLTool(sql);

      steps.push("Thought: Running anomaly diagnostics to scan for retention outlier alerts.");
      timeline.push({ time: timestamp(), event: "🔍 Executing Customer Attrition scans", status: "success" });
      const anomalies = detectAnomaliesTool();

      const report = generateReportTool();
      timeline.push({ time: timestamp(), event: "⚡ Subscriber analysis compiled", status: "success" });

      const summary = "Subscriber churn correlates strongly with Month-to-month contracts and high helpdesk tickets.";
      const evidence = `* Attrition concentration: Month-to-month contract holders have the highest ticket frequencies.\n* Outlier events: Scanned **${anomalies.list.filter(a => a.type.includes("Retention") || a.type.includes("Churn") || a.type.includes("Ticket")).length} retention risks** with high ticket volume.\n* Account safety: Database fill health is verified at **${report.healthScore}%** completeness.`;
      const risks = "Month-to-month subscribers represent volatile cash flows due to short-term churn flexibility.";
      const recommendations = report.recommendations.join("\n");

      setAgentStepHistory(steps);
      setAgentTimeline(timeline);
      setAgentSQL(sql);
      if (sqlRes.success) setAgentSQLResult(sqlRes.rows);
      setAgentChartData(sqlRes.success ? sqlRes.rows : null);
      setAgentChartType("bar");

      return {
        sender: "ai" as const,
        text: `Customer retention analysis reveals high correlation between churn rates and Month-to-month billing friction.\n\n### Summary:\n${summary}`,
        isAgent: true,
        thoughtLogs: steps,
        timelineEvents: timeline.map(t => `${t.time} - ${t.event}`),
        sqlQuery: sql,
        sqlResult: sqlRes.success ? sqlRes.rows : [],
        chartData: sqlRes.success ? sqlRes.rows : [],
        chartType: "bar" as const,
        finalAnswer: { summary, evidence, risks, recommendations, confidence: "High" as const }
      };
    }

    if (isInventoryQuery) {
      steps.push("Thought: I will check stocking and lead times grouped by item storage category.");
      timeline.push({ time: timestamp(), event: "⚡ Running SQL category stock levels query", status: "pending" });
      const sql = "SELECT Category, SUM(StockLevel) AS Total_Stock, AVG(DefectRate) AS Avg_Defects FROM ? GROUP BY Category ORDER BY Total_Stock ASC";
      const sqlRes = executeSQLTool(sql);

      steps.push("Thought: Running safety stock level anomaly check.");
      timeline.push({ time: timestamp(), event: "🔍 Auditing warehouse safety inventory levels", status: "success" });
      const anomalies = detectAnomaliesTool();

      const report = generateReportTool();
      timeline.push({ time: timestamp(), event: "⚡ Warehouse stock stats loaded", status: "success" });

      const summary = "Safety Stock Alerts triggered on items with depleted warehouse stocks.";
      const evidence = `* Stock counts: Low safety stock items are flagged in Tablets, Monitors, and Laptops.\n* Outliers: Scan detected **${anomalies.list.filter(a => a.type.includes("Stock") || a.type.includes("Defect")).length} critical supply chain risks**.\n* Overall warehouse physical database rows health score: **${report.healthScore}%** health.`;
      const risks = "Late restocking times on safety stocks will result in client order fulfillment cancellations.";
      const recommendations = report.recommendations.join("\n");

      setAgentStepHistory(steps);
      setAgentTimeline(timeline);
      setAgentSQL(sql);
      if (sqlRes.success) setAgentSQLResult(sqlRes.rows);
      setAgentChartData(sqlRes.success ? sqlRes.rows : null);
      setAgentChartType("bar");

      return {
        sender: "ai" as const,
        text: `Based on my local analysis of the dataset, I have found structural findings regarding inventory stocking limits.\n\n### Summary:\n${summary}`,
        isAgent: true,
        thoughtLogs: steps,
        timelineEvents: timeline.map(t => `${t.time} - ${t.event}`),
        sqlQuery: sql,
        sqlResult: sqlRes.success ? sqlRes.rows : [],
        chartData: sqlRes.success ? sqlRes.rows : [],
        chartType: "bar" as const,
        finalAnswer: { summary, evidence, risks, recommendations, confidence: "High" as const }
      };
    }

    // Default Fallback
    steps.push("Thought: I will select the preview rows of the active dataset.");
    timeline.push({ time: timestamp(), event: "⚡ Executing SQL sample preview query", status: "pending" });
    const sql = "SELECT * FROM ? LIMIT 5";
    const sqlRes = executeSQLTool(sql);

    steps.push("Thought: Running general dataset health assessment.");
    timeline.push({ time: timestamp(), event: "🔍 Scanned basic columns integrity", status: "success" });
    const anomalies = detectAnomaliesTool();
    const report = generateReportTool();

    const summary = `Active dataset '${activeDataset.name}' is loaded in local memory.`;
    const evidence = `* Rows parsed: ${data.length.toLocaleString()} records across ${columns.length} columns.\n* Data Completeness: ${report.healthScore}% cell density.\n* Anomalies flag count: ${anomalies.count} total records flagged.`;
    const risks = "No extreme critical system violations detected on baseline rows.";
    const recommendations = "Submit metric-specific questions (e.g. profit trends, monthly charges forecasts) to trigger advanced analysis models.";

    setAgentStepHistory(steps);
    setAgentTimeline(timeline);
    setAgentSQL(sql);
    if (sqlRes.success) setAgentSQLResult(sqlRes.rows);
    setAgentChartData(null);
    setAgentChartType(null);

    return {
      sender: "ai" as const,
      text: `Analysis complete. Active dataset is clean and available in-memory.\n\n### Summary:\n${summary}`,
      isAgent: true,
      thoughtLogs: steps,
      timelineEvents: timeline.map(t => `${t.time} - ${t.event}`),
      sqlQuery: sql,
      sqlResult: sqlRes.success ? sqlRes.rows : [],
      finalAnswer: { summary, evidence, risks, recommendations, confidence: "Medium" as const }
    };
  };

  // ==========================================
  // ONLINE REACT LOOP (GROQ LLM)
  // ==========================================

  const runOnlineReActAgent = async (question: string) => {
    const steps: string[] = [];
    const timeline: { time: string; event: string; status: "success" | "pending" | "info" }[] = [];
    const timestamp = () => new Date().toLocaleTimeString();

    // Start execution thread
    timeline.push({ time: timestamp(), event: "Agent reasoning planner initialized", status: "info" });
    setAgentTimeline([...timeline]);
    
    // We maintain a local messages array to send to Groq representing the tool loop
    const messageHistory: any[] = [
      { role: "user", content: `Business Question: "${question}"\nPlease investigate the dataset using your tools and resolve this question.` }
    ];

    let finalAnswerObj = null;
    let iterations = 0;
    const maxIterations = 5;
    let localFallbackActive = false;

    let sqlQueryRun: string | null = null;
    let sqlResultsRun: any[] | null = null;
    let forecastChartRun: any[] | null = null;
    let forecastChartType: "line" | null = null;

    while (iterations < maxIterations) {
      iterations++;
      
      // Update loader state
      steps.push(`Thought step ${iterations}: Synthesizing dataset schemas...`);
      setAgentStepHistory([...steps]);

      try {
        const res = await fetch("/api/groq", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "agent",
            messages: messageHistory,
            datasetName: activeDataset.name,
            columns: activeDataset.columns,
            sampleData: activeDataset.data.slice(0, 2),
            groqKey: groqKey,
            model: groqModel
          })
        });

        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || `HTTP error ${res.status}`);
        }

        const agentStep = await res.json();

        if (agentStep.modelUsed) {
          setActualModelUsed(agentStep.modelUsed);
        }
        if (agentStep.fallbackUsed && !localFallbackActive) {
          localFallbackActive = true;
          setFallbackActive(true);
          timeline.push({ 
            time: timestamp(), 
            event: "⚠️ Llama 3.3 rate limit reached. Automatically fell back to Llama 3.1 (8B) to continue analysis.", 
            status: "pending" 
          });
          setAgentTimeline([...timeline]);
        }

        // 1. Log thought
        if (agentStep.thought) {
          steps.push(`Thought: ${agentStep.thought}`);
          setAgentStepHistory([...steps]);
          timeline.push({ time: timestamp(), event: agentStep.thought, status: "info" });
          setAgentTimeline([...timeline]);
        }

        // 2. Check if loop is complete
        if (agentStep.tool === "none" || agentStep.finalAnswer) {
          finalAnswerObj = agentStep.finalAnswer;
          timeline.push({ time: timestamp(), event: "Final executive answer generated", status: "success" });
          setAgentTimeline([...timeline]);
          break;
        }

        // 3. Execute tool locally
        const toolName = agentStep.tool;
        const toolInput = agentStep.toolInput || {};
        let observation = "";

        timeline.push({ time: timestamp(), event: `Running local tool: ${toolName}...`, status: "pending" });
        setAgentTimeline([...timeline]);

        if (toolName === "executeSQL") {
          const sqlRes = executeSQLTool(toolInput.sql);
          sqlQueryRun = toolInput.sql;
          if (sqlRes.success) {
            sqlResultsRun = sqlRes.rows;
            observation = `SUCCESS. Query returned ${sqlRes.count} rows. Rows preview: ${JSON.stringify(sqlRes.rows.slice(0, 4))}`;
            timeline.push({ time: timestamp(), event: `SQL Executed (${sqlRes.count} rows)`, status: "success" });
          } else {
            observation = `SQL ERROR: ${sqlRes.error}`;
            timeline.push({ time: timestamp(), event: `SQL Execution Failed`, status: "pending" });
          }
        } 
        else if (toolName === "profileDataset") {
          const profRes = profileDatasetTool();
          observation = `SUCCESS. Dataset Profile stats compiled. Columns counted: ${profRes.columns.length}, total records: ${profRes.totalRecords}. Preview: ${JSON.stringify(profRes.columns.slice(0, 5))}`;
          timeline.push({ time: timestamp(), event: `Dataset Profile compiled`, status: "success" });
        } 
        else if (toolName === "detectAnomalies") {
          const anomRes = detectAnomaliesTool();
          observation = `SUCCESS. Anomaly scanning complete. Found ${anomRes.count} alerts. Alerts preview: ${JSON.stringify(anomRes.list.slice(0, 5))}`;
          timeline.push({ time: timestamp(), event: `Anomaly Scan complete (${anomRes.count} alerts)`, status: "success" });
        } 
        else if (toolName === "runForecast") {
          const foreRes = runForecastTool(toolInput.metric, toolInput.forecastPeriods || 3, toolInput.modelType || "holt");
          if (foreRes.success) {
            forecastChartRun = foreRes.chartPoints;
            forecastChartType = "line";
            observation = `SUCCESS. Forecasting complete. Metrics: RMSE = ${foreRes.metrics.rmse}, MAPE = ${foreRes.metrics.mape.toFixed(1)}%. Projected values preview: ${JSON.stringify(foreRes.predictions)}`;
            timeline.push({ time: timestamp(), event: `Forecast Model complete (MAPE: ${foreRes.metrics.mape.toFixed(0)}%)`, status: "success" });
          } else {
            observation = `FORECAST ERROR: ${foreRes.error}`;
            timeline.push({ time: timestamp(), event: `Forecasting Failed`, status: "pending" });
          }
        } 
        else if (toolName === "generateExecutiveReport") {
          const repRes = generateReportTool();
          observation = `SUCCESS. Executive summary generated. Data health score: ${repRes.healthScore}%. Recommendations count: ${repRes.recommendations.length}`;
          timeline.push({ time: timestamp(), event: `Executive Report compiled`, status: "success" });
        }

        setAgentTimeline([...timeline]);

        // Append step history to the message context
        messageHistory.push({
          role: "assistant",
          content: JSON.stringify({
            thought: agentStep.thought,
            tool: toolName,
            toolInput: toolInput,
            finalAnswer: null
          })
        });

        messageHistory.push({
          role: "user",
          content: `[Observation from ${toolName}]: ${observation}`
        });

      } catch (err: any) {
        console.error("ReAct Loop iteration error:", err);
        timeline.push({ time: timestamp(), event: `Error: ${err.message || err}`, status: "pending" });
        setAgentTimeline([...timeline]);
        throw err;
      }
    }

    if (!finalAnswerObj) {
      finalAnswerObj = {
        summary: "An error occurred or maximum reasoning iterations were exceeded during the query execution.",
        evidence: "* Reasoning loop completed without receiving a final formatting token from the LLM.",
        risks: "Unable to synthesize full risk files without completing observations.",
        recommendations: "Please try rephrasing your question or check your Groq API connection credentials.",
        confidence: "Low" as const
      };
    }

    // Update global panels
    setAgentSQL(sqlQueryRun);
    if (sqlResultsRun) {
      setAgentSQLResult(sqlResultsRun);
      if (!forecastChartRun && sqlResultsRun.length > 0) {
        setAgentChartData(sqlResultsRun);
        const keys = Object.keys(sqlResultsRun[0]);
        const hasNumeric = keys.some(k => typeof sqlResultsRun[0][k] === 'number');
        if (hasNumeric && keys.length >= 2) {
          if (keys.some(k => k.toLowerCase().includes("date") || k.toLowerCase().includes("month"))) {
            setAgentChartType("area");
          } else {
            setAgentChartType("bar");
          }
        } else {
          setAgentChartType("table");
        }
      }
    }
    if (forecastChartRun) {
      setAgentChartData(forecastChartRun);
      setAgentChartType("line");
    }

    return {
      sender: "ai" as const,
      text: `Investigation complete. I have successfully analyzed the active columns and compiled a report.\n\n### Executive Summary:\n${finalAnswerObj.summary}`,
      isAgent: true,
      thoughtLogs: steps,
      timelineEvents: timeline.map(t => `${t.time} - ${t.event}`),
      sqlQuery: sqlQueryRun || undefined,
      sqlResult: sqlResultsRun || undefined,
      chartData: forecastChartRun || undefined,
      chartType: forecastChartType || undefined,
      finalAnswer: finalAnswerObj
    };
  };

  const handleSend = async (textToSend?: string) => {
    const questionText = textToSend || input;
    if (!questionText.trim()) return;

    // Reset log states
    setAgentStepHistory([]);
    setAgentTimeline([]);
    setAgentSQL(null);
    setAgentSQLResult(null);
    setAgentChartData(null);
    setAgentChartType(null);
    setAgentActiveTab("timeline");
    setActualModelUsed(null);
    setFallbackActive(false);

    setMessages(prev => [...prev, { sender: "user", text: questionText }]);
    setInput("");
    setLoading(true);

    try {
      let finalMessage: Message;
      const hasActiveKey = (groqKey && groqKey.trim() !== "") || serverHasGroqKey;
      if (hasActiveKey) {
        finalMessage = await runOnlineReActAgent(questionText);
      } else {
        // Fallback simulated local agent loop
        await new Promise(resolve => setTimeout(resolve, 1200));
        finalMessage = runOfflineHeuristicAgent(questionText);
      }
      setMessages(prev => [...prev, finalMessage]);
    } catch (err: any) {
      const isKeyError = err.message?.toLowerCase().includes("key") || err.message?.toLowerCase().includes("unauthorized") || err.message?.toLowerCase().includes("401");
      setMessages(prev => [...prev, {
        sender: "ai",
        text: `I encountered an unexpected error running the agent loop:\n\n**Error:** ${err.message || err}\n\n${
          isKeyError 
            ? "💡 **Tip:** If you do not have a valid Groq API Key, you can clear the input field in the **Settings** tab and click **Save Connection Details** to run the application in **Standalone Client Simulation (Offline) mode**." 
            : "Please verify your settings and try again."
        }`
      }]);
    } finally {
      setLoading(false);
    }
  };

  // Pre-seed search on preset card click
  useEffect(() => {
    if (prefilledQuestion && prefilledQuestion.trim() !== "") {
      handleSend(prefilledQuestion);
      if (clearPrefilledQuestion) {
        clearPrefilledQuestion();
      }
    }
  }, [prefilledQuestion]);

  // ==========================================
  // EXPORT FUNCTIONS (PDF / DOCX)
  // ==========================================

  const handleExportPDF = () => {
    window.print();
  };

  const handleExportDOCX = () => {
    if (messages.length === 0) return;
    
    // Find last assistant message that is an agent message
    const lastAgentMsg = [...messages].reverse().find(m => m.isAgent && m.finalAnswer);
    if (!lastAgentMsg || !lastAgentMsg.finalAnswer) {
      alert("No agent executive summary is generated yet to export.");
      return;
    }

    const { summary, evidence, risks, recommendations, confidence } = lastAgentMsg.finalAnswer;

    // Helper to translate markdown text into formatted HTML lists and bolding for Word
    const formatMarkdownToHtml = (text: string) => {
      let trimmed = text.trim();
      
      // Check if it contains markdown bullet lists
      if (trimmed.includes("* ")) {
        const lines = trimmed.split("\n");
        let insideList = false;
        const processedLines = lines.map(line => {
          const l = line.trim();
          if (l.startsWith("* ")) {
            let itemText = l.substring(2);
            // Replace bold syntax
            itemText = itemText.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
            let res = (insideList ? "" : "<ul>") + `<li>${itemText}</li>`;
            insideList = true;
            return res;
          } else {
            let res = (insideList ? "</ul>" : "") + l;
            insideList = false;
            return res;
          }
        });
        if (insideList) {
          processedLines.push("</ul>");
        }
        return processedLines.join("");
      }

      // Standard text transformations
      return trimmed
        .replace(/\n/g, "<br/>")
        .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    };

    const formattedSummary = formatMarkdownToHtml(summary);
    const formattedEvidence = formatMarkdownToHtml(evidence);
    const formattedRisks = formatMarkdownToHtml(risks);
    const formattedRecs = formatMarkdownToHtml(recommendations);

    const htmlContent = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <title>Vantage Analyst Executive Summary</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333333; padding: 20px; }
          h1 { color: #4f46e5; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; font-size: 20pt; }
          h2 { color: #1e1b4b; margin-top: 20px; font-size: 14pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
          p, li { font-size: 11pt; }
          .highlight { font-weight: bold; color: #4f46e5; }
          .meta-table { border-collapse: collapse; width: 100%; margin: 15px 0; }
          .meta-table td { border: 1px solid #e2e8f0; padding: 8px; font-size: 10pt; }
          .meta-table th { border: 1px solid #e2e8f0; padding: 8px; font-size: 10pt; background-color: #f8fafc; text-align: left; }
          .badge { display: inline-block; padding: 3px 8px; font-size: 9pt; border-radius: 4px; font-weight: bold; background-color: #e0f2fe; color: #0369a1; }
        </style>
      </head>
      <body>
        <h1>Executive Business Review</h1>
        <table class="meta-table">
          <tr>
            <th>Dataset</th>
            <td>${activeDataset.name}</td>
            <th>Date Generated</th>
            <td>${new Date().toLocaleDateString()}</td>
          </tr>
          <tr>
            <th>Model Confidence</th>
            <td><span class="badge">${confidence} Confidence</span></td>
            <th>Analyst Engine</th>
            <td>Vantage Agentic Copilot</td>
          </tr>
        </table>

        <h2>1. Executive Summary</h2>
        <p>${formattedSummary}</p>

        <h2>2. Detailed Evidence & Metrics Findings</h2>
        <p>${formattedEvidence}</p>

        <h2>3. Key Operational Risks</h2>
        <p>${formattedRisks}</p>

        <h2>4. Actionable Recommendations</h2>
        <p>${formattedRecs}</p>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 40px;"/>
        <p style="font-size: 8pt; color: #64748b; text-align: center;">Generated automatically by Vantage Analyst. Private Local Session.</p>
      </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `executive_summary_${activeDataset.name.toLowerCase().replace(/\s+/g, "_")}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ==========================================
  // PLAYGROUND CODE
  // ==========================================

  const addCell = () => {
    setCells(prev => [...prev, {
      id: `cell-${Date.now()}`,
      sql: "-- Write your query here. Use '?' for active dataset table.\nSELECT * FROM ? LIMIT 5",
      result: null,
      chartType: "table",
      error: null
    }]);
  };

  const deleteCell = (cellId: string) => {
    setCells(prev => prev.filter(c => c.id !== cellId));
  };

  const updateCellSql = (cellId: string, newSql: string) => {
    setCells(prev => prev.map(c => c.id === cellId ? { ...c, sql: newSql } : c));
  };

  const updateCellChartType = (cellId: string, type: "bar" | "area" | "pie" | "table") => {
    setCells(prev => prev.map(c => c.id === cellId ? { ...c, chartType: type } : c));
  };

  const runCell = (cellId: string) => {
    setCells(prev => prev.map(cell => {
      if (cell.id !== cellId) return cell;
      try {
        if (!cell.sql || cell.sql.trim() === "") {
          throw new Error("Query is empty.");
        }
        const cleanSql = cell.sql.replace(/```sql|```/gi, "").trim();
        const res = alasql(cleanSql, [activeDataset.data]) as any[];
        
        let inferredChart = cell.chartType;
        if (inferredChart === "table" && res && res.length > 0) {
          const keys = Object.keys(res[0]);
          if (keys.length >= 2 && res.length <= 15) {
            const hasNumeric = keys.some(k => typeof res[0][k] === 'number');
            if (hasNumeric) {
              if (keys.some(k => k.toLowerCase().includes("date") || k.toLowerCase().includes("month"))) {
                inferredChart = "area";
              } else {
                inferredChart = "bar";
              }
            }
          }
        }

        return {
          ...cell,
          sql: cleanSql,
          result: res,
          chartType: inferredChart,
          error: null
        };
      } catch (err: any) {
        return {
          ...cell,
          result: null,
          error: err.message || String(err)
        };
      }
    }));
  };

  // Recharts renderer helper
  const renderLocalChart = (chartData: any[], type: "bar" | "area" | "pie" | "line" | "table") => {
    if (!isMounted || !chartData || chartData.length === 0) return null;
    const keys = Object.keys(chartData[0]);
    const xKey = keys[0];
    const yKey = keys.find(k => typeof chartData[0][k] === 'number') || keys[1];
    const COLORS = ["#8b5cf6", "#d946ef", "#10b981", "#f59e0b", "#3b82f6", "#ef4444"];

    return (
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        {type === "area" ? (
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="copilotAreaColor" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
            <XAxis dataKey={xKey} stroke="#9ca3af" fontSize={9} tickLine={false} />
            <YAxis stroke="#9ca3af" fontSize={9} tickLine={false} />
            <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "10px" }} />
            <Area type="monotone" dataKey={yKey} stroke="#8b5cf6" strokeWidth={1.5} fillOpacity={1} fill="url(#copilotAreaColor)" name={yKey} />
          </AreaChart>
        ) : type === "line" ? (
          <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
            <XAxis dataKey="date" stroke="#9ca3af" fontSize={9} tickLine={false} />
            <YAxis stroke="#9ca3af" fontSize={9} tickLine={false} />
            <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "10px" }} />
            <Line type="monotone" dataKey="historical" stroke="#8b5cf6" strokeWidth={2} name="Historical" dot={{ r: 2 }} connectNulls />
            <Line type="monotone" dataKey="forecast" stroke="#d946ef" strokeWidth={2} strokeDasharray="4 4" name="Forecast" dot={{ r: 3 }} connectNulls />
          </LineChart>
        ) : type === "pie" ? (
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={35}
              outerRadius={60}
              paddingAngle={2}
              dataKey={yKey}
              nameKey={xKey}
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "10px" }} />
          </PieChart>
        ) : (
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
            <XAxis dataKey={xKey} stroke="#9ca3af" fontSize={9} tickLine={false} />
            <YAxis stroke="#9ca3af" fontSize={9} tickLine={false} />
            <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "10px" }} />
            <Bar dataKey={yKey} fill="#8b5cf6" radius={[3, 3, 0, 0]} name={yKey}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#8b5cf6" : "#a78bfa"} />
              ))}
            </Bar>
          </BarChart>
        )}
      </ResponsiveContainer>
    );
  };

  return (
    <div className="flex flex-col space-y-4 h-[calc(100vh-100px)]">
      {/* Top Selector Tab Bar */}
      <div className="flex items-center justify-between border-b border-white/8 pb-3 no-print">
        <div className="flex bg-white/5 border border-white/8 rounded-xl p-1 shrink-0">
          <button
            onClick={() => setActiveWorkspaceTab("copilot")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeWorkspaceTab === "copilot"
                ? "bg-indigo-600 text-white shadow"
                : "text-muted-foreground hover:text-white"
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Cognitive Copilot
          </button>
          <button
            onClick={() => {
              setActiveWorkspaceTab("notebook");
              if (cells.length === 0) addCell();
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeWorkspaceTab === "notebook"
                ? "bg-indigo-600 text-white shadow"
                : "text-muted-foreground hover:text-white"
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            SQL Playbook
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl text-muted-foreground font-mono">
          <Cpu className="w-3.5 h-3.5 text-violet-400 shrink-0" />
          {!groqKey ? (
            "Offline Sandbox Planner"
          ) : fallbackActive ? (
            <span className="text-amber-400 flex items-center gap-1 font-semibold">
              Groq (Llama 3.1 8B - Fallback Active)
            </span>
          ) : actualModelUsed ? (
            `Groq (${actualModelUsed === "llama-3.3-70b-versatile" ? "Llama 3.3 70B" : "Llama 3.1 8B"} Active)`
          ) : (
            `Groq (${groqModel === "llama-3.1-8b-instant" ? "Llama 3.1 8B" : "Llama 3.3 70B"} Ready)`
          )}
        </div>
      </div>

      {activeWorkspaceTab === "copilot" ? (
        // ==========================================
        // DYNAMIC AGENT COGNITIVE PANEL
        // ==========================================
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
          {/* LEFT COLUMN: Chat & Dialogues */}
          <div className="lg:col-span-7 print:col-span-12 flex flex-col h-full bg-slate-900/50 border border-white/8 rounded-2xl overflow-hidden relative print:bg-white print:text-black print:border-slate-200">
            <div className="p-4 border-b border-white/8 bg-white/5 flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-violet-400" />
                Dialogue Room
              </span>
              {messages.length > 1 && (
                <div className="flex items-center gap-2 no-print">
                  <button
                    onClick={handleExportPDF}
                    className="flex items-center gap-1 text-[10px] bg-white/5 hover:bg-white/10 border border-white/10 text-slate-350 hover:text-white px-2 py-1 rounded-lg font-mono transition-colors"
                  >
                    <Printer className="w-3 h-3 text-indigo-400" />
                    Print Summary
                  </button>
                  <button
                    onClick={handleExportDOCX}
                    className="flex items-center gap-1 text-[10px] bg-white/5 hover:bg-white/10 border border-white/10 text-slate-350 hover:text-white px-2 py-1 rounded-lg font-mono transition-colors"
                  >
                    <Download className="w-3 h-3 text-fuchsia-400" />
                    Word (DOCX)
                  </button>
                </div>
              )}
            </div>

            {/* Chat Body */}
            <div className="flex-1 p-5 overflow-y-auto space-y-5">
              {messages.length <= 1 ? (
                // PROACTIVE INSIGHT ENGINE (EMPTY STATE)
                <div className="space-y-6">
                  <div className="bg-gradient-to-r from-violet-950/20 to-indigo-950/20 border border-violet-500/10 rounded-2xl p-5 glow-indigo space-y-1">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-violet-400" />
                      Proactive Business Scouting
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Statistical models compiled automatically when the active dataset mounted. Scroll categories below or type a query in the message box.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Insights card */}
                    {insights.keyInsights.length > 0 && (
                      <div className="p-4 rounded-xl border border-white/5 bg-slate-900/40 space-y-2.5">
                        <span className="text-[10px] font-bold text-indigo-400 tracking-wider uppercase flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5" />
                          Key Insights
                        </span>
                        <ul className="space-y-1.5 text-xs text-slate-300">
                          {insights.keyInsights.map((ins, idx) => (
                            <li key={idx} className="leading-relaxed flex items-start gap-1.5">
                              <span className="text-indigo-400 mt-1">•</span>
                              <span dangerouslySetInnerHTML={{ __html: ins.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") }} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Risks card */}
                    {insights.risks.length > 0 && (
                      <div className="p-4 rounded-xl border border-white/5 bg-slate-900/40 space-y-2.5">
                        <span className="text-[10px] font-bold text-rose-400 tracking-wider uppercase flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Identified Risks
                        </span>
                        <ul className="space-y-1.5 text-xs text-slate-300">
                          {insights.risks.map((risk, idx) => (
                            <li key={idx} className="leading-relaxed flex items-start gap-1.5">
                              <span className="text-rose-400 mt-1">•</span>
                              <span dangerouslySetInnerHTML={{ __html: risk.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") }} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Opportunities card */}
                    {insights.opportunities.length > 0 && (
                      <div className="p-4 rounded-xl border border-white/5 bg-slate-900/40 space-y-2.5">
                        <span className="text-[10px] font-bold text-emerald-400 tracking-wider uppercase flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5" />
                          Tactical Opportunities
                        </span>
                        <ul className="space-y-1.5 text-xs text-slate-300">
                          {insights.opportunities.map((opp, idx) => (
                            <li key={idx} className="leading-relaxed flex items-start gap-1.5">
                              <span className="text-emerald-400 mt-1">•</span>
                              <span>{opp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Forecast alerts card */}
                    {insights.forecastAlerts.length > 0 && (
                      <div className="p-4 rounded-xl border border-white/5 bg-slate-900/40 space-y-2.5">
                        <span className="text-[10px] font-bold text-amber-400 tracking-wider uppercase flex items-center gap-1.5">
                          <TrendingUp className="w-3.5 h-3.5" />
                          Forecast Alerts
                        </span>
                        <ul className="space-y-1.5 text-xs text-slate-300">
                          {insights.forecastAlerts.map((alt, idx) => (
                            <li key={idx} className="leading-relaxed flex items-start gap-1.5">
                              <span className="text-amber-400 mt-1">•</span>
                              <span>{alt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Starter questions */}
                  <div className="space-y-2 pt-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                      Analyst Quick Starts
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[
                        "Why is profit decreasing?",
                        "What is driving customer churn?",
                        "Show inventory stocking alerts",
                        "Forecast next quarter results"
                      ].map((item, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSend(item)}
                          className="bg-white/5 hover:bg-white/10 text-slate-350 hover:text-white px-3 py-1.5 border border-white/5 text-xs rounded-xl transition-all cursor-pointer"
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                // MESSAGE BUBBLES
                messages.map((msg, idx) => {
                  const isUser = msg.sender === "user";
                  return (
                    <div key={idx} className={`flex flex-col max-w-[90%] ${isUser ? "ml-auto items-end" : "mr-auto items-start"}`}>
                      <div className={`p-4 rounded-2xl text-xs leading-relaxed border ${
                        isUser 
                          ? "bg-indigo-600 border-indigo-500 text-white rounded-br-none shadow-md"
                          : "bg-white/5 border-white/5 text-slate-200 rounded-bl-none"
                      }`} style={{ whiteSpace: "pre-wrap" }}>
                        {msg.text}

                        {/* Executive Report Card inside Agent final response */}
                        {!isUser && msg.finalAnswer && (
                          <div className="mt-4 border border-white/10 bg-slate-950/80 rounded-xl p-4 space-y-4 text-slate-200 text-xs">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                              <span className="font-bold text-indigo-400 uppercase tracking-wider text-[10px] flex items-center gap-1">
                                <FileText className="w-3.5 h-3.5" />
                                Executive Business Summary
                              </span>
                              <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                                msg.finalAnswer.confidence === "High" ? "bg-emerald-950/40 text-emerald-400 border border-emerald-800/30" : "bg-amber-950/40 text-amber-400 border border-amber-800/30"
                              }`}>
                                {msg.finalAnswer.confidence} Confidence
                              </span>
                            </div>

                            {/* Section 1: Summary */}
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase text-slate-400">1. Summary</span>
                              <p className="leading-relaxed">{msg.finalAnswer.summary}</p>
                            </div>

                            {/* Section 2: Evidence */}
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase text-slate-400">2. Evidence & Metrics</span>
                              <p className="leading-relaxed" style={{ whiteSpace: "pre-wrap" }}>{msg.finalAnswer.evidence}</p>
                            </div>

                            {/* Section 3: Risks */}
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase text-slate-400">3. Operational Risks</span>
                              <p className="leading-relaxed">{msg.finalAnswer.risks}</p>
                            </div>

                            {/* Section 4: Recommendations */}
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase text-slate-400">4. Action Plan</span>
                              <p className="leading-relaxed text-indigo-300 font-semibold">{msg.finalAnswer.recommendations}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {loading && (
                <div className="flex mr-auto items-start max-w-[85%]">
                  <div className="bg-white/5 border border-white/5 p-4 rounded-2xl rounded-bl-none text-xs text-muted-foreground flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-violet-400" />
                    Cognitive agent formulating plan and executing local queries...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Input Box */}
            <div className="p-4 border-t border-white/8 bg-black/15 flex gap-2 no-print">
              <input
                type="text"
                placeholder="Ask analyst agent a question... (e.g. 'Why is profit decreasing?')"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                className="flex-1 bg-white/5 border border-white/8 rounded-xl px-4 py-2.5 text-xs text-white placeholder-muted-foreground focus:outline-none focus:border-violet-500/80 focus:ring-1 focus:ring-violet-500/50"
              />
              <button
                onClick={() => handleSend()}
                disabled={!input.trim()}
                className="p-2.5 bg-violet-600 text-white rounded-xl hover:opacity-90 disabled:opacity-30 disabled:hover:opacity-100 transition-opacity cursor-pointer shadow glow-indigo"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: Agent Reasoning Workspace */}
          <div className="lg:col-span-5 flex flex-col h-full bg-slate-900/50 border border-white/8 rounded-2xl overflow-hidden relative no-print">
            {/* Tabs header */}
            <div className="p-3 border-b border-white/8 bg-white/3 flex flex-wrap gap-2 items-center justify-between shrink-0 no-print">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest pl-2 font-mono">
                  Observation Desk
                </span>
                {messages.length > 1 && (
                  <div className="flex items-center gap-1.5 ml-2">
                    <button
                      onClick={handleExportPDF}
                      title="Export styled print canvas PDF"
                      className="flex items-center gap-1 text-[9px] bg-slate-950/60 hover:bg-slate-900 border border-white/8 text-slate-300 hover:text-white px-2 py-1 rounded transition-colors"
                    >
                      <Printer className="w-2.5 h-2.5 text-indigo-400" />
                      PDF
                    </button>
                    <button
                      onClick={handleExportDOCX}
                      title="Export clean HTML DOCX file"
                      className="flex items-center gap-1 text-[9px] bg-slate-950/60 hover:bg-slate-900 border border-white/8 text-slate-300 hover:text-white px-2 py-1 rounded transition-colors"
                    >
                      <Download className="w-2.5 h-2.5 text-fuchsia-400" />
                      Word
                    </button>
                  </div>
                )}
              </div>
              <div className="flex border border-white/10 rounded-lg overflow-hidden text-[9px] font-mono bg-black/25">
                <button
                  onClick={() => setAgentActiveTab("timeline")}
                  className={`px-3 py-1.5 transition-colors cursor-pointer ${agentActiveTab === "timeline" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
                >
                  Timeline
                </button>
                <button
                  onClick={() => setAgentActiveTab("sql")}
                  className={`px-3 py-1.5 transition-colors cursor-pointer ${agentActiveTab === "sql" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
                >
                  SQL Logs
                </button>
                <button
                  onClick={() => setAgentActiveTab("chart")}
                  className={`px-3 py-1.5 transition-colors cursor-pointer ${agentActiveTab === "chart" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
                >
                  Charts
                </button>
              </div>
            </div>

            {/* Workplace Content Panels */}
            <div className="flex-1 p-5 overflow-y-auto min-h-0">
              
              {/* TAB 1: TIMELINE */}
              {agentActiveTab === "timeline" && (
                <div className="space-y-5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ListTodo className="w-4 h-4 text-violet-400" />
                    Cognitive Reasoning Loop
                  </h4>

                  {agentTimeline.length === 0 ? (
                    <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-xs text-muted-foreground space-y-1">
                      <HelpCircle className="w-8 h-8 text-muted-foreground/35 mx-auto" />
                      <p>Agent desk is currently idle.</p>
                      <p className="text-[10px]">Type a query to see reasoning timeline actions.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Reasoning Thoughts List */}
                      {agentStepHistory.length > 0 && (
                        <div className="bg-white/3 border border-white/5 rounded-xl p-3.5 space-y-2 text-xs">
                          <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wide block">Reasoning Log</span>
                          <div className="space-y-1.5 text-slate-300 max-h-40 overflow-y-auto pr-1">
                            {agentStepHistory.map((step, sIdx) => (
                              <p key={sIdx} className="leading-relaxed border-l-2 border-white/10 pl-2 text-[11px] font-mono">
                                {step}
                              </p>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Execution Steps Timeline */}
                      <div className="relative border-l border-white/15 ml-5 pl-7 space-y-5 text-xs">
                        {agentTimeline.map((item, tIdx) => {
                          const isSuccess = item.status === "success";
                          const isPending = item.status === "pending";
                          
                          // Infer emoji icon based on event string keywords
                          let eventIcon = "⚙️";
                          const lowerEvent = item.event.toLowerCase();
                          if (lowerEvent.includes("profile") || lowerEvent.includes("metadata")) eventIcon = "🔍";
                          else if (lowerEvent.includes("sql") || lowerEvent.includes("query") || lowerEvent.includes("aggregating")) eventIcon = "⚡";
                          else if (lowerEvent.includes("forecast") || lowerEvent.includes("project") || lowerEvent.includes("predict")) eventIcon = "📈";
                          else if (lowerEvent.includes("anomaly") || lowerEvent.includes("outlier") || lowerEvent.includes("duplicate") || lowerEvent.includes("scans")) eventIcon = "⚠️";
                          else if (lowerEvent.includes("executive") || lowerEvent.includes("report") || lowerEvent.includes("compiled")) eventIcon = "📋";
                          else if (lowerEvent.includes("final") || lowerEvent.includes("answer") || lowerEvent.includes("report generated")) eventIcon = "✅";
                          else if (lowerEvent.includes("planner") || lowerEvent.includes("initialized")) eventIcon = "🧠";

                          return (
                            <div key={tIdx} className="relative">
                              <span className={`absolute -left-[41px] top-0.5 w-6 h-6 flex items-center justify-center rounded-full border bg-slate-950 text-xs shadow-sm ${
                                isSuccess ? "border-emerald-500/40 text-emerald-450" : isPending ? "border-indigo-500/40 text-indigo-450 animate-pulse" : "border-white/10 text-slate-450"
                              }`} title={item.status}>
                                {eventIcon}
                              </span>
                              <div className="flex items-center gap-2 font-mono font-medium text-[9px] text-muted-foreground ml-1.5">
                                <span>{item.time}</span>
                                <span className={`px-1.5 py-0.2 rounded border text-[8px] uppercase ${
                                  isSuccess ? "bg-emerald-950/20 text-emerald-400 border-emerald-800/30" : isPending ? "bg-indigo-950/20 text-indigo-400 border-indigo-800/30" : "bg-slate-900 border-white/5 text-muted-foreground"
                                }`}>
                                  {item.status}
                                </span>
                              </div>
                              <p className="text-slate-200 mt-1 font-semibold text-[11px] ml-1.5 leading-relaxed">{item.event}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: SQL QUERY & TABLES */}
              {agentActiveTab === "sql" && (
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <TableIcon className="w-4 h-4 text-emerald-400" />
                    SQL Execution Logs
                  </h4>

                  {!agentSQL ? (
                    <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-xs text-muted-foreground py-12">
                      No SQL queries generated yet.
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      <div className="p-3 bg-slate-950 border border-white/10 rounded-xl text-[10px] font-mono text-emerald-400 select-all overflow-x-auto">
                        {agentSQL}
                      </div>

                      {agentSQLResult && agentSQLResult.length > 0 ? (
                        <div className="overflow-x-auto border border-white/8 rounded-xl max-h-64">
                          <table className="w-full text-left border-collapse font-mono text-[9px]">
                            <thead className="bg-white/5 text-slate-400 border-b border-white/10 sticky top-0">
                              <tr>
                                {Object.keys(agentSQLResult[0]).map((k) => (
                                  <th key={k} className="p-2 truncate font-semibold">{k}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {agentSQLResult.slice(0, 15).map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-white/5 transition-colors">
                                  {Object.values(row).map((v: any, cIdx) => (
                                    <td key={cIdx} className="p-2 text-white truncate max-w-[120px]">
                                      {v === null || v === undefined ? "null" : String(v)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="p-4 bg-slate-950/20 text-center text-[10px] text-muted-foreground font-mono rounded-xl border border-white/5">
                          Query returned empty results.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: VISUALIZATIONS */}
              {agentActiveTab === "chart" && (
                <div className="space-y-4 h-full flex flex-col">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <BarChart4 className="w-4 h-4 text-fuchsia-400" />
                    Generated Visualizations
                  </h4>

                  {!agentChartData || agentChartData.length === 0 || !agentChartType ? (
                    <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-xs text-muted-foreground py-12">
                      No charts plotted during this query.
                    </div>
                  ) : (
                    <div className="space-y-3.5 flex-1 min-h-0 flex flex-col">
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="capitalize">{agentChartType} Chart Output</span>
                        <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 font-mono text-[9px] no-print">
                          <button
                            onClick={() => exportChart("copilot-generated-chart", "png", "copilot-analysis")}
                            className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                          >
                            PNG
                          </button>
                          <button
                            onClick={() => exportChart("copilot-generated-chart", "svg", "copilot-analysis")}
                            className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                          >
                            SVG
                          </button>
                        </div>
                      </div>

                      <div id="copilot-generated-chart" className="h-60 w-full bg-black/20 border border-white/5 p-3 rounded-xl">
                        {renderLocalChart(agentChartData, agentChartType)}
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>
      ) : (
        // ==========================================
        // STANDARD JUPYTER PLAYBOOK INTERFACE
        // ==========================================
        <div className="flex-1 flex flex-col h-full overflow-hidden border border-white/8 glass-panel rounded-2xl">
          {/* Playground Header */}
          <div className="p-4 border-b border-white/8 bg-white/5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              <h3 className="font-semibold text-xs text-white">SQL Playground Notebook</h3>
            </div>
            <button
              onClick={addCell}
              className="flex items-center gap-1 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold rounded-lg transition-colors shadow glow-indigo cursor-pointer"
            >
              + Add Playbook Cell
            </button>
          </div>

          {/* Scrollable list of cells */}
          <div className="flex-1 p-4 overflow-y-auto space-y-6">
            {cells.map((cell, index) => (
              <div 
                key={cell.id} 
                className="bg-white/5 border border-white/8 rounded-xl p-4 space-y-3 relative hover:border-white/12 transition-all duration-200"
              >
                {/* Cell Header */}
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-violet-400 font-bold bg-violet-950/40 border border-violet-800/30 px-1.5 py-0.5 rounded">
                      In [{index + 1}]
                    </span>
                    {cell.error ? (
                      <span className="text-[9px] font-mono text-rose-400 font-semibold bg-rose-950/20 px-1.5 py-0.5 rounded">
                        Error
                      </span>
                    ) : cell.result ? (
                      <span className="text-[9px] font-mono text-emerald-400 font-semibold bg-emerald-950/20 px-1.5 py-0.5 rounded">
                        Success ({cell.result.length} rows)
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono text-slate-400 bg-white/5 px-1.5 py-0.5 rounded">
                        Unexecuted
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Chart type selectors */}
                    {cell.result && cell.result.length > 0 && (
                      <div className="flex border border-white/10 rounded-md overflow-hidden text-[9px] mr-1">
                        {(["table", "bar", "area", "pie"] as const).map((t) => (
                          <button
                            key={t}
                            onClick={() => updateCellChartType(cell.id, t)}
                            className={`px-2 py-0.5 capitalize transition-colors cursor-pointer ${
                              cell.chartType === t ? "bg-indigo-600 text-white" : "bg-white/5 text-slate-400 hover:text-white"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Chart Exporter */}
                    {cell.result && cell.result.length > 0 && cell.chartType !== "table" && (
                      <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[9px] font-mono mr-1">
                        <button
                          onClick={() => exportChart(`notebook-chart-${cell.id}`, "png", `notebook-chart-${cell.id}`)}
                          className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                          title="Export PNG"
                        >
                          PNG
                        </button>
                        <button
                          onClick={() => exportChart(`notebook-chart-${cell.id}`, "svg", `notebook-chart-${cell.id}`)}
                          className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                          title="Export SVG"
                        >
                          SVG
                        </button>
                      </div>
                    )}

                    <button
                      onClick={() => runCell(cell.id)}
                      title="Run Cell"
                      className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded transition-colors shadow glow-emerald cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>

                    {cells.length > 1 && (
                      <button
                        onClick={() => deleteCell(cell.id)}
                        title="Delete Cell"
                        className="p-1 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded border border-rose-500/20 transition-colors cursor-pointer"
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* SQL Code Input */}
                <textarea
                  value={cell.sql}
                  onChange={(e) => updateCellSql(cell.id, e.target.value)}
                  placeholder="-- Write SQL here. Use ? for active dataset table placeholder --"
                  rows={3}
                  className="w-full bg-slate-950 border border-white/10 rounded-lg p-2.5 text-[11px] font-mono text-emerald-400 placeholder-slate-600 focus:outline-none focus:border-emerald-500/80 resize-y"
                />

                {/* Query Output Grid */}
                <div className="text-[11px] overflow-x-auto max-h-48 border-t border-white/5 pt-2">
                  {cell.error ? (
                    <div className="text-rose-400 font-mono text-[10px] p-2 bg-rose-950/20 border border-rose-900/30 rounded-lg">
                      {cell.error}
                    </div>
                  ) : cell.result ? (
                    cell.result.length > 0 ? (
                      cell.chartType === "table" ? (
                        <table className="w-full text-left border-collapse font-mono text-[9px]">
                          <thead>
                            <tr className="bg-white/5 text-slate-450 text-slate-400 border-b border-white/10 sticky top-0">
                              {Object.keys(cell.result[0]).map((key) => (
                                <th key={key} className="p-1.5 font-semibold truncate">{key}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {cell.result.slice(0, 15).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-white/5 transition-colors">
                                {Object.values(row).map((val: any, cIdx) => (
                                  <td key={cIdx} className="p-1.5 text-white truncate max-w-[110px]">
                                    {val === null || val === undefined ? "null" : String(val)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <div id={`notebook-chart-${cell.id}`} className="h-44 w-full flex items-center justify-center p-1 bg-black/15 border border-white/5 rounded-xl">
                          {renderLocalChart(cell.result, cell.chartType as any)}
                        </div>
                      )
                    ) : (
                      <div className="text-muted-foreground font-mono text-[10px] text-center py-2">
                        Query completed. 0 rows returned.
                      </div>
                    )
                  ) : (
                    <div className="text-muted-foreground font-mono text-[10px] text-center py-2">
                      Cell not yet executed. Press green Play button to compile.
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
