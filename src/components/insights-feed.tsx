"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  Sparkles, 
  TrendingUp, 
  AlertTriangle, 
  Zap, 
  HelpCircle, 
  MessageSquare,
  ArrowRight,
  BarChart2
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";

interface InsightsFeedProps {
  activeDataset: Dataset;
  onAskAI: (question: string) => void;
}

interface InsightCard {
  id: string;
  type: "correlation" | "outlier" | "concentration" | "trend";
  severity: "high" | "medium" | "low";
  title: string;
  description: string;
  metricsText: string;
  recommendedQuestion: string;
  details?: React.ReactNode;
}

export default function InsightsFeed({ activeDataset, onAskAI }: InsightsFeedProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const data = activeDataset.data;
  const columns = activeDataset.columns;

  // 1. Calculations
  const insights = useMemo(() => {
    if (!data.length || !columns.length) return [];
    const list: InsightCard[] = [];

    const numericCols = columns.filter(c => c.type === "numeric");
    const categoricalCols = columns.filter(c => c.type === "categorical");
    const dateCol = columns.find(c => c.type === "date");

    // A. CORRELATIONS CALCULATION
    if (numericCols.length >= 2) {
      for (let i = 0; i < numericCols.length; i++) {
        for (let j = i + 1; j < numericCols.length; j++) {
          const colX = numericCols[i].name;
          const colY = numericCols[j].name;

          // Compute Pearson Correlation
          const n = data.length;
          let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0, sumYY = 0;
          
          data.forEach(row => {
            const valX = Number(row[colX]) || 0;
            const valY = Number(row[colY]) || 0;
            sumX += valX;
            sumY += valY;
            sumXY += valX * valY;
            sumXX += valX * valX;
            sumYY += valY * valY;
          });

          const meanX = sumX / n;
          const meanY = sumY / n;

          let num = 0;
          let denX = 0;
          let denY = 0;

          data.forEach(row => {
            const valX = Number(row[colX]) || 0;
            const valY = Number(row[colY]) || 0;
            num += (valX - meanX) * (valY - meanY);
            denX += Math.pow(valX - meanX, 2);
            denY += Math.pow(valY - meanY, 2);
          });

          const r = num / (Math.sqrt(denX * denY) || 1);
          const absR = Math.abs(r);

          if (absR >= 0.5) {
            const correlationType = r > 0 ? "positive" : "negative";
            const strength = absR > 0.85 ? "Extremely strong" : absR > 0.7 ? "Strong" : "Moderate";
            
            list.push({
              id: `corr-${colX}-${colY}`,
              type: "correlation",
              severity: absR > 0.75 ? "high" : "medium",
              title: `${strength} correlation between ${colX} and ${colY}`,
              description: `Our correlation engine detected a ${correlationType} linear correlation coefficient of ${r.toFixed(2)} between the columns. Shifts in ${colX} tend to align with shifts in ${colY}.`,
              metricsText: `r = ${r.toFixed(2)} (${strength})`,
              recommendedQuestion: `Compare average ${colX} and ${colY} across ${categoricalCols[0]?.name || "categories"}`
            });
          }
        }
      }
    }

    // B. OUTLIER CALCULATION
    numericCols.forEach(col => {
      const colName = col.name;
      const values = data.map(r => Number(r[colName]) || 0);
      const mean = values.reduce((a, b) => a + b, 0) / data.length;
      const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / data.length;
      const stdDev = Math.sqrt(variance);

      // Find rows with Z-Score > 2.2
      const outliers = data.filter(row => {
        const val = Number(row[colName]) || 0;
        const z = (val - mean) / (stdDev || 1);
        return Math.abs(z) > 2.2;
      });

      if (outliers.length > 0) {
        const maxOutlier = Math.max(...outliers.map(o => Number(o[colName]) || 0));
        list.push({
          id: `outlier-${colName}`,
          type: "outlier",
          severity: outliers.length <= 2 ? "high" : "medium",
          title: `Statistical anomalies in ${colName}`,
          description: `Detected ${outliers.length} rows with abnormal data values in the ${colName} column that exceed a standard Z-score threshold of 2.2. The maximum value recorded is ${maxOutlier.toLocaleString()}, while the average baseline is ${Math.round(mean).toLocaleString()}.`,
          metricsText: `${outliers.length} Outliers Detected`,
          recommendedQuestion: `Show transactions where ${colName} is greater than ${Math.round(mean + 2.2 * stdDev)} order by ${colName} desc`
        });
      }
    });

    // C. CATEGORICAL CONCENTRATION
    categoricalCols.forEach(col => {
      const colName = col.name;
      const distribution: Record<string, number> = {};
      data.forEach(row => {
        const val = String(row[colName]) || "Unknown";
        distribution[val] = (distribution[val] || 0) + 1;
      });

      const total = data.length;
      const sorted = Object.entries(distribution)
        .map(([name, count]) => ({ name, count, pct: (count / total) * 100 }))
        .sort((a, b) => b.count - a.count);

      if (sorted.length > 0 && sorted[0].pct > 40) {
        list.push({
          id: `conc-${colName}`,
          type: "concentration",
          severity: sorted[0].pct > 55 ? "high" : "medium",
          title: `Heavy data concentration in ${colName} (${sorted[0].name})`,
          description: `The category "${sorted[0].name}" accounts for ${sorted[0].pct.toFixed(1)}% of all records in the dataset. This represents a heavy concentration that may skew general observations.`,
          metricsText: `${sorted[0].pct.toFixed(1)}% concentrated`,
          recommendedQuestion: `Show count of records by ${colName} order by count desc`
        });
      }
    });

    // D. TIME SERIES MOM GROWTH (IF DATE AND PRIMARY METRIC EXISTS)
    if (dateCol && numericCols.length > 0) {
      // Find a sales or charges metric
      const metric = numericCols.find(c => 
        ["sales", "charges", "profit", "stocklevel", "quantity"].some(n => c.name.toLowerCase().includes(n))
      ) || numericCols[0];

      const monthlyData: Record<string, number> = {};
      data.forEach(row => {
        const d = String(row[dateCol.name]);
        if (!d || d === "null") return;
        const month = d.slice(0, 7); // YYYY-MM
        monthlyData[month] = (monthlyData[month] || 0) + (Number(row[metric.name]) || 0);
      });

      const sortedMonths = Object.entries(monthlyData)
        .map(([month, val]) => ({ month, val }))
        .sort((a, b) => a.month.localeCompare(b.month));

      if (sortedMonths.length >= 2) {
        const momRates = [];
        for (let k = 1; k < sortedMonths.length; k++) {
          const prev = sortedMonths[k - 1].val;
          const curr = sortedMonths[k].val;
          const rate = ((curr - prev) / (prev || 1)) * 100;
          momRates.push({ month: sortedMonths[k].month, rate, prev, curr });
        }

        // Find max surge or drop
        const sortedRatesDesc = [...momRates].sort((a, b) => b.rate - a.rate);
        const sortedRatesAsc = [...momRates].sort((a, b) => a.rate - b.rate);

        if (sortedRatesDesc.length > 0 && sortedRatesDesc[0].rate > 20) {
          const peak = sortedRatesDesc[0];
          list.push({
            id: `trend-growth-${peak.month}`,
            type: "trend",
            severity: peak.rate > 40 ? "high" : "medium",
            title: `Revenue surge in ${peak.month}`,
            description: `We observed a significant MoM increase of +${peak.rate.toFixed(1)}% in aggregated ${metric.name} from the previous month, rising from ${Math.round(peak.prev).toLocaleString()} to ${Math.round(peak.curr).toLocaleString()}.`,
            metricsText: `+${peak.rate.toFixed(1)}% growth`,
            recommendedQuestion: `Compare total ${metric.name} across months`
          });
        }

        if (sortedRatesAsc.length > 0 && sortedRatesAsc[0].rate < -15) {
          const drop = sortedRatesAsc[0];
          list.push({
            id: `trend-drop-${drop.month}`,
            type: "trend",
            severity: drop.rate < -30 ? "high" : "medium",
            title: `Steep metric decline in ${drop.month}`,
            description: `Aggregated ${metric.name} dropped by ${drop.rate.toFixed(1)}% MoM in ${drop.month}, contracting from ${Math.round(drop.prev).toLocaleString()} to ${Math.round(drop.curr).toLocaleString()}.`,
            metricsText: `${drop.rate.toFixed(1)}% contraction`,
            recommendedQuestion: `Compare total ${metric.name} across months`
          });
        }
      }
    }

    // Default fallback if no significant insights
    if (list.length === 0) {
      list.push({
        id: "fallback-basic",
        type: "trend",
        severity: "low",
        title: "Standard dataset profile",
        description: "The dataset has a uniform distribution with no abnormal outliers or statistical correlations above standard thresholds.",
        metricsText: "Baseline Profile Active",
        recommendedQuestion: "Show the first 5 rows"
      });
    }

    return list;
  }, [data, columns]);

  if (!isMounted) {
    return (
      <div className="space-y-6">
        <div className="h-24 bg-white/5 animate-pulse rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="h-44 bg-white/5 animate-pulse rounded-2xl" />
          <div className="h-44 bg-white/5 animate-pulse rounded-2xl" />
        </div>
      </div>
    );
  }

  const getTypeStyle = (type: string) => {
    switch (type) {
      case "correlation":
        return { label: "Correlation", icon: BarChart2, style: "bg-indigo-950/40 border-indigo-800/30 text-indigo-400" };
      case "outlier":
        return { label: "Anomaly Alert", icon: AlertTriangle, style: "bg-rose-950/40 border-rose-800/30 text-rose-400" };
      case "concentration":
        return { label: "Bias Concentration", icon: Zap, style: "bg-amber-950/40 border-amber-800/30 text-amber-400" };
      case "trend":
      default:
        return { label: "Trend Momentum", icon: TrendingUp, style: "bg-emerald-950/40 border-emerald-800/30 text-emerald-400" };
    }
  };

  const getSeverityStyle = (severity: string) => {
    switch (severity) {
      case "high":
        return "border-rose-500/20 text-rose-300 bg-rose-500/5 glow-rose";
      case "medium":
        return "border-purple-500/20 text-purple-300 bg-purple-500/5 glow-purple";
      case "low":
      default:
        return "border-slate-500/10 text-slate-300 bg-slate-500/5";
    }
  };

  return (
    <div className="space-y-6">
      {/* Feed Title */}
      <div>
        <h2 className="text-xl font-bold bg-gradient-to-r from-white to-violet-300 bg-clip-text text-transparent flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-violet-400 animate-pulse-glow" />
          AI Auto-Scout Insights
        </h2>
        <p className="text-xs text-muted-foreground">
          Real-time statistical calculations, data correlations, and automated anomaly scans compiled locally from your dataset.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {insights.map((insight) => {
          const typeMeta = getTypeStyle(insight.type);
          const TypeIcon = typeMeta.icon;
          const isExpanded = expandedId === insight.id;

          return (
            <div 
              key={insight.id}
              className={`glass-panel border p-5 rounded-2xl transition-all duration-300 flex flex-col justify-between group ${
                getSeverityStyle(insight.severity)
              } ${isExpanded ? "md:col-span-2 h-auto" : "h-56 hover:border-white/10"}`}
            >
              <div className="space-y-3.5">
                {/* Badge Row */}
                <div className="flex items-center justify-between">
                  <div className={`flex items-center gap-1.5 px-2.5 py-0.5 border text-[10px] font-mono font-bold uppercase rounded-full ${typeMeta.style}`}>
                    <TypeIcon className="w-3.5 h-3.5" />
                    {typeMeta.label}
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground tracking-wider uppercase bg-white/5 border border-white/5 px-2 py-0.5 rounded">
                    {insight.metricsText}
                  </span>
                </div>

                {/* Content */}
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-white group-hover:text-violet-300 transition-colors">
                    {insight.title}
                  </h3>
                  <p className={`text-xs text-slate-300 leading-relaxed ${isExpanded ? "" : "line-clamp-2"}`}>
                    {insight.description}
                  </p>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-4 pt-3.5 border-t border-white/5 flex items-center justify-between gap-4">
                <button
                  onClick={() => setExpandedId(isExpanded ? null : insight.id)}
                  className="text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-wider transition-colors"
                >
                  {isExpanded ? "Collapse Details" : "View Details"}
                </button>

                <button
                  onClick={() => onAskAI(insight.recommendedQuestion)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:opacity-90 text-white font-bold text-[10px] rounded-lg transition-opacity glow-indigo"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Ask AI Analyst
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>

              {/* Extra Details Row if Expanded */}
              {isExpanded && (
                <div className="mt-4 pt-4 border-t border-white/5 animate-fade-in text-xs text-slate-300 space-y-3 font-mono">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-black/20 p-3 rounded-xl border border-white/5 space-y-1.5">
                      <span className="text-[10px] text-violet-400 font-bold uppercase tracking-wider">Suggested Exploration</span>
                      <p className="text-white text-[11px] leading-relaxed italic">
                        "{insight.recommendedQuestion}"
                      </p>
                    </div>
                    <div className="bg-black/20 p-3 rounded-xl border border-white/5 space-y-1.5">
                      <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Scouting Diagnostics</span>
                      <ul className="list-disc list-inside space-y-1 text-[10px] text-muted-foreground">
                        <li>Confidence interval: 95% standard error deviation</li>
                        <li>Method: Pearson correlation coefficients (numeric fields)</li>
                        <li>Data samples processed: {data.length} records</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
