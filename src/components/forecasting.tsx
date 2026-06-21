"use client";

import React, { useState, useMemo } from "react";
import { 
  TrendingUp, 
  HelpCircle, 
  Settings2,
  Calendar,
  Sparkles,
  Info
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";
import { exportChart } from "@/utils/chart-exporter";
import { 
  ComposedChart,
  Line, 
  Area,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from "recharts";

interface ForecastingProps {
  activeDataset: Dataset;
}

export default function Forecasting({ activeDataset }: ForecastingProps) {
  const [isMounted, setIsMounted] = React.useState(false);
  React.useEffect(() => {
    setIsMounted(true);
  }, []);
  const [selectedMetric, setSelectedMetric] = useState("");
  const [forecastPeriods, setForecastPeriods] = useState(6);
  const [smoothingFactor, setSmoothingFactor] = useState(0.3); // alpha for level smoothing
  const [modelType, setModelType] = useState<"ols" | "holt" | "hw">("holt");
  const [beta, setBeta] = useState(0.2); // trend smoothing factor
  const [gamma, setGamma] = useState(0.3); // seasonal smoothing factor
  const [seasonalityL, setSeasonalityL] = useState(12); // seasonality cycle period

  // Scenario Simulation States
  const [scenarioGrowth, setScenarioGrowth] = useState(0); // in percent (-50 to +100)
  const [scenarioStartPeriod, setScenarioStartPeriod] = useState(1); // step index inside the forecast horizon (1 to forecastPeriods)

  const data = activeDataset.data;
  const columns = activeDataset.columns;

  // Find date and numeric columns
  const dateCol = useMemo(() => columns.find(c => c.type === "date"), [columns]);
  const numericCols = useMemo(() => columns.filter(c => c.type === "numeric"), [columns]);

  // Set default metric when dataset changes
  React.useEffect(() => {
    if (numericCols.length > 0) {
      // Prefer Sales, StockLevel, or Churn/Charges
      const bestDefault = numericCols.find(c => 
        ["sales", "stocklevel", "monthlycharges", "totalcharges", "quantity"].some(n => c.name.toLowerCase().includes(n))
      );
      setSelectedMetric(bestDefault ? bestDefault.name : numericCols[0].name);
    } else {
      setSelectedMetric("");
    }
    setScenarioGrowth(0);
    setScenarioStartPeriod(1);
  }, [activeDataset, numericCols]);

  // Calculate unique months available
  const totalMonths = useMemo(() => {
    if (!data.length || !dateCol) return 0;
    const uniqueMonths = new Set(data.map(row => {
      const d = String(row[dateCol.name]);
      return d && d !== "null" ? d.slice(0, 7) : "";
    }).filter(Boolean));
    return uniqueMonths.size;
  }, [data, dateCol]);

  // Run OLS Regression and Exponential Smoothing
  const forecastResult = useMemo(() => {
    if (!data.length || !dateCol || !selectedMetric) {
      return { chartPoints: [], metrics: { r2: 0, rmse: 0, mape: 0, rating: "N/A", warnings: [], baseFinalVal: 0, scenarioFinalVal: 0 } };
    }

    // 1. Group values by date (YYYY-MM or simple Date string)
    const grouped: Record<string, { sum: number; count: number }> = {};
    data.forEach(row => {
      const d = String(row[dateCol.name]);
      if (!d || d === "null") return;
      const key = d.slice(0, 7); // group by month (YYYY-MM)
      const val = Number(row[selectedMetric]) || 0;
      if (!grouped[key]) {
        grouped[key] = { sum: 0, count: 0 };
      }
      grouped[key].sum += val;
      grouped[key].count += 1;
    });

    const historical = Object.entries(grouped)
      .map(([month, stats]) => ({
        date: month,
        value: stats.sum
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const N = historical.length;
    if (N < 3) {
      return { 
        chartPoints: [], 
        metrics: { 
          r2: 0, 
          rmse: 0, 
          mape: 0, 
          rating: "N/A", 
          warnings: ["Too few data points (need >= 3)."],
          baseFinalVal: 0,
          scenarioFinalVal: 0
        } 
      };
    }

    let activeModel = modelType;
    const warnings: string[] = [];

    // Fallback logic for Holt-Winters
    if (activeModel === "hw" && N < 2 * seasonalityL) {
      activeModel = "holt";
      warnings.push(`Dataset length (${N} points) is too short for Holt-Winters seasonality (period L=${seasonalityL}). Switched to Holt's Linear Model.`);
    }

    const fitted: number[] = new Array(N).fill(null);
    const predictions: number[] = [];

    // Temporary calculation arrays
    const Y = historical.map(h => h.value);
    
    // 1. Run model fits and forecast calculations
    if (activeModel === "ols") {
      // Ordinary Least Squares regression (y = mx + b)
      let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
      for (let i = 0; i < N; i++) {
        sumX += i;
        sumY += Y[i];
        sumXY += i * Y[i];
        sumXX += i * i;
      }
      const m = (N * sumXY - sumX * sumY) / (N * sumXX - sumX * sumX || 1);
      const b = (sumY - m * sumX) / N;

      // Fit historical
      for (let i = 0; i < N; i++) {
        fitted[i] = m * i + b;
      }

      // Forecast future
      for (let k = 1; k <= forecastPeriods; k++) {
        const idx = N - 1 + k;
        predictions.push(m * idx + b);
      }
    } else if (activeModel === "holt") {
      // Holt's Linear Double Exponential Smoothing
      const alpha = smoothingFactor;
      let level = Y[0];
      let trend = Y[1] - Y[0];
      fitted[0] = Y[0];

      const levels: number[] = [level];
      const trends: number[] = [trend];

      for (let t = 1; t < N; t++) {
        const lastLevel = level;
        const lastTrend = trend;
        
        level = alpha * Y[t] + (1 - alpha) * (lastLevel + lastTrend);
        trend = beta * (level - lastLevel) + (1 - beta) * lastTrend;

        levels.push(level);
        trends.push(trend);

        // Fit is level + trend of prior period
        fitted[t] = lastLevel + lastTrend;
      }

      // Forecast future
      const finalLevel = levels[N - 1];
      const finalTrend = trends[N - 1];
      for (let k = 1; k <= forecastPeriods; k++) {
        predictions.push(finalLevel + k * finalTrend);
      }
    } else if (activeModel === "hw") {
      // Holt-Winters Seasonal (Triple) Exponential Smoothing (Multiplicative)
      const alpha = smoothingFactor;
      const L = seasonalityL;

      // Initial level: average of first season
      let sumFirstSeason = 0;
      for (let i = 0; i < L; i++) sumFirstSeason += Y[i];
      let level = sumFirstSeason / L;

      // Initial trend: average difference between seasons
      let sumTrendDiff = 0;
      for (let i = 0; i < L; i++) {
        sumTrendDiff += (Y[i + L] - Y[i]) / L;
      }
      let trend = sumTrendDiff / L;

      // Initial seasonal indices: actual / level
      const seasonal: number[] = [];
      for (let i = 0; i < L; i++) {
        seasonal[i] = Y[i] / (level || 1);
        if (seasonal[i] === 0) seasonal[i] = 0.001; // prevent division by zero
      }

      // Fit for first season
      for (let i = 0; i < L; i++) {
        fitted[i] = Y[i];
      }

      const levels: number[] = new Array(L).fill(level);
      const trends: number[] = new Array(L).fill(trend);

      // Smooth historical values
      for (let t = L; t < N; t++) {
        const lastLevel = level;
        const lastTrend = trend;
        const sIndex = t - L;
        const currentSeasonal = seasonal[sIndex] === 0 ? 0.001 : seasonal[sIndex];

        level = alpha * (Y[t] / currentSeasonal) + (1 - alpha) * (lastLevel + lastTrend);
        trend = beta * (level - lastLevel) + (1 - beta) * lastTrend;
        
        const divLevel = level === 0 ? 0.001 : level;
        seasonal[t] = gamma * (Y[t] / divLevel) + (1 - gamma) * currentSeasonal;

        levels.push(level);
        trends.push(trend);

        fitted[t] = (lastLevel + lastTrend) * currentSeasonal;
      }

      // Forecast future
      const finalLevel = levels[N - 1];
      const finalTrend = trends[N - 1];
      for (let k = 1; k <= forecastPeriods; k++) {
        const sIndex = N - L + ((k - 1) % L);
        predictions.push((finalLevel + k * finalTrend) * (seasonal[sIndex] || 1));
      }
    }

    // 2. Compute error metrics on historical actuals
    let sumSquaresError = 0;
    let sumAbsolutePercentError = 0;
    let sumSquaresTotal = 0;
    
    // Calculate historical mean for R2
    let sumActual = 0;
    for (let i = 0; i < N; i++) sumActual += Y[i];
    const meanActual = sumActual / N;

    for (let i = 0; i < N; i++) {
      const actualVal = Y[i];
      const fittedVal = fitted[i];
      const error = actualVal - fittedVal;
      sumSquaresError += error * error;
      if (actualVal !== 0) {
        sumAbsolutePercentError += Math.abs(error / actualVal);
      }
      sumSquaresTotal += (actualVal - meanActual) * (actualVal - meanActual);
    }

    const rmse = Math.sqrt(sumSquaresError / N);
    const mape = (sumAbsolutePercentError / N) * 100;
    let r2 = 1 - (sumSquaresError / (sumSquaresTotal || 1));
    if (r2 < 0) r2 = 0; // bound at 0

    // Rating determination
    let rating = "Poor Fit";
    if (mape < 10) rating = "Excellent Fit";
    else if (mape < 20) rating = "Good Fit";
    else if (mape < 30) rating = "Moderate Fit";

    // Standard error calculation for confidence bounds
    const stdError = rmse;

    // 3. Format chartPoints array
    const chartPoints: any[] = historical.map((pt, i) => ({
      date: pt.date,
      historical: Math.round(pt.value),
      fit: fitted[i] !== null ? Math.round(fitted[i]) : null,
      forecast: null,
      scenarioForecast: null,
      lowerBound: null,
      upperBound: null,
    }));

    // Last historical point connects to forecast
    const lastHistVal = Y[N - 1];
    const lastHistDate = historical[N - 1].date;

    // Connect forecast curve smoothly
    chartPoints[N - 1].forecast = Math.round(lastHistVal);
    chartPoints[N - 1].scenarioForecast = Math.round(lastHistVal);
    chartPoints[N - 1].lowerBound = Math.round(lastHistVal);
    chartPoints[N - 1].upperBound = Math.round(lastHistVal);

    // Predict forward & project dates
    let year = parseInt(lastHistDate.split("-")[0]);
    let month = parseInt(lastHistDate.split("-")[1]);

    for (let k = 1; k <= forecastPeriods; k++) {
      month++;
      if (month > 12) {
        month = 1;
        year++;
      }
      const newDateStr = `${year}-${String(month).padStart(2, "0")}`;
      const prediction = Math.max(0, Math.round(predictions[k - 1]));

      // Calculate confidence limits expanding over time
      const errorMultiplier = 1.96 * Math.sqrt(k);
      const lower = Math.max(0, Math.round(prediction - (stdError * errorMultiplier)));
      const upper = Math.round(prediction + (stdError * errorMultiplier));

      // Calculate What-If Scenario prediction
      const multiplier = k >= scenarioStartPeriod ? (1 + scenarioGrowth / 100) : 1;
      const scenarioVal = Math.max(0, Math.round(prediction * multiplier));

      chartPoints.push({
        date: newDateStr,
        historical: null,
        fit: null,
        forecast: prediction,
        scenarioForecast: scenarioVal,
        lowerBound: lower,
        upperBound: upper,
      });
    }

    const baseFinal = predictions[forecastPeriods - 1] || 0;
    const scenFinal = baseFinal * (forecastPeriods >= scenarioStartPeriod ? (1 + scenarioGrowth / 100) : 1);

    return {
      chartPoints,
      metrics: {
        r2,
        rmse,
        mape,
        rating,
        warnings,
        baseFinalVal: Math.max(0, Math.round(baseFinal)),
        scenarioFinalVal: Math.max(0, Math.round(scenFinal))
      }
    };
  }, [data, dateCol, selectedMetric, forecastPeriods, smoothingFactor, modelType, beta, gamma, seasonalityL, scenarioGrowth, scenarioStartPeriod]);

  // Formatted chart points
  const { chartPoints: forecastData, metrics: forecastMetrics } = forecastResult;
  const hasData = forecastData.length > 0;

  const chartTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-panel p-3 rounded-xl border border-white/10 text-xs space-y-1">
          <p className="font-semibold text-white mb-1 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-violet-400" />
            {label}
          </p>
          {payload.map((p: any, idx: number) => {
            if (p.value === null || p.value === undefined) return null;
            return (
              <p key={idx} className="font-mono" style={{ color: p.color || p.fill }}>
                {p.name}: <span className="font-semibold text-white">{Math.round(p.value).toLocaleString()}</span>
              </p>
            );
          })}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="glass-panel p-6 rounded-2xl glow-indigo flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-white to-violet-300 bg-clip-text text-transparent flex items-center gap-2 mb-1">
            <TrendingUp className="w-5 h-5 text-violet-400" />
            AI Predictive Forecasting
          </h2>
          <p className="text-xs text-muted-foreground">
            Compute linear regressions and exponential smoothing forecasts over multi-month intervals.
          </p>
        </div>
        
        {dateCol && (
          <div className="text-[10px] bg-emerald-950/20 border border-emerald-800/30 px-3 py-1.5 rounded-xl text-emerald-400 font-mono">
            Time series: {dateCol.name} (Active)
          </div>
        )}
      </div>

      {!dateCol ? (
        <div className="glass-panel p-12 rounded-2xl flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-3">
          <HelpCircle className="w-12 h-12 text-muted-foreground/40" />
          <h3 className="text-base font-semibold text-white">No Date Column Found</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Forecasting models require a continuous time series column (formatted as YYYY-MM-DD or MM/DD/YYYY). 
            Please upload a dataset containing dates to activate this model.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Controls Panel */}
          <div className="lg:col-span-1 glass-panel p-5 rounded-2xl space-y-5 h-fit">
            <h3 className="text-sm font-semibold text-white flex items-center gap-1.5 border-b border-white/8 pb-2">
              <Settings2 className="w-4 h-4 text-violet-400" />
              Model Controls
            </h3>

            {/* Target Metric Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Target Variable
              </label>
              <select
                value={selectedMetric}
                onChange={(e) => setSelectedMetric(e.target.value)}
                className="w-full bg-white/5 border border-white/8 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-violet-500"
              >
                {numericCols.map((col) => (
                  <option key={col.name} value={col.name} className="bg-slate-900 text-white">
                    {col.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Forecast Periods Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Forecast Horizon
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[3, 6, 12].map((p) => (
                  <button
                    key={p}
                    onClick={() => setForecastPeriods(p)}
                    className={`py-1.5 rounded-lg font-mono text-xs font-semibold border transition-all ${
                      forecastPeriods === p
                        ? "bg-violet-600 border-violet-500 text-white shadow-inner"
                        : "bg-white/5 border-white/5 text-muted-foreground hover:text-white"
                    }`}
                  >
                    {p} Mos
                  </button>
                ))}
              </div>
            </div>

            {/* Forecast Model Selection */}
            <div className="space-y-2 border-t border-white/8 pt-3">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Forecast Model
              </label>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { id: "ols", name: "Linear Regression (OLS)", desc: "Simple linear trend fitting" },
                  { id: "holt", name: "Holt's Linear", desc: "Level & trend smoothing" },
                  { id: "hw", name: "Holt-Winters Seasonal", desc: "Level, trend & monthly cycles" },
                ].map((m) => {
                  const isDisabled = m.id === "hw" && totalMonths < 2 * seasonalityL;
                  return (
                    <button
                      key={m.id}
                      disabled={isDisabled}
                      onClick={() => setModelType(m.id as any)}
                      className={`p-2 rounded-xl text-left border transition-all text-xs flex flex-col gap-0.5 w-full ${
                        isDisabled
                          ? "opacity-30 cursor-not-allowed bg-white/2 border-white/5"
                          : modelType === m.id
                          ? "bg-violet-600/20 border-violet-500 text-white shadow-sm font-semibold"
                          : "bg-white/5 border-white/8 text-slate-350 hover:border-white/12 hover:text-white"
                      }`}
                    >
                      <span className="font-semibold flex items-center justify-between w-full">
                        {m.name}
                        {isDisabled && (
                          <span className="text-[8px] uppercase tracking-wider text-rose-400 font-mono bg-rose-950/40 px-1 py-0.5 rounded border border-rose-800/30">
                            Needs 2Y+ Data
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] text-muted-foreground leading-normal">{m.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smoothing Coefficients Panel */}
            <div className="space-y-3.5 border-t border-white/8 pt-3">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Model Parameters
              </label>

              {/* Alpha */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-350">
                  <span>Level Smoothing (α)</span>
                  <span className="font-mono text-violet-400 font-bold">{smoothingFactor}</span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.95"
                  step="0.05"
                  value={smoothingFactor}
                  onChange={(e) => setSmoothingFactor(parseFloat(e.target.value))}
                  className="w-full accent-violet-500 h-1 cursor-pointer bg-white/10 rounded-lg appearance-none"
                />
              </div>

              {/* Beta (Trend) */}
              {modelType !== "ols" && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-350">
                    <span>Trend Smoothing (β)</span>
                    <span className="font-mono text-violet-400 font-bold">{beta}</span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="0.95"
                    step="0.05"
                    value={beta}
                    onChange={(e) => setBeta(parseFloat(e.target.value))}
                    className="w-full accent-violet-500 h-1 cursor-pointer bg-white/10 rounded-lg appearance-none"
                  />
                </div>
              )}

              {/* Gamma (Seasonal) */}
              {modelType === "hw" && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-350">
                    <span>Seasonal Smoothing (γ)</span>
                    <span className="font-mono text-violet-400 font-bold">{gamma}</span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="0.95"
                    step="0.05"
                    value={gamma}
                    onChange={(e) => setGamma(parseFloat(e.target.value))}
                    className="w-full accent-violet-500 h-1 cursor-pointer bg-white/10 rounded-lg appearance-none"
                  />
                </div>
              )}
            </div>

            {/* Scenario Simulation Sandbox */}
            <div className="space-y-3.5 border-t border-white/8 pt-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  What-If Simulation
                </label>
                {(scenarioGrowth !== 0 || scenarioStartPeriod !== 1) && (
                  <button
                    onClick={() => {
                      setScenarioGrowth(0);
                      setScenarioStartPeriod(1);
                    }}
                    className="text-[9px] font-mono text-violet-400 hover:text-white uppercase transition-colors"
                  >
                    Reset
                  </button>
                )}
              </div>

              {/* Scenario Growth Rate */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-350">
                  <span>Growth Shift (%)</span>
                  <span className={`font-mono font-bold ${
                    scenarioGrowth > 0 ? "text-emerald-450 text-emerald-400" :
                    scenarioGrowth < 0 ? "text-rose-450 text-rose-400" : "text-slate-405 text-slate-400"
                  }`}>
                    {scenarioGrowth > 0 ? `+${scenarioGrowth}%` : `${scenarioGrowth}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min="-50"
                  max="100"
                  step="5"
                  value={scenarioGrowth}
                  onChange={(e) => setScenarioGrowth(parseInt(e.target.value))}
                  className="w-full accent-fuchsia-500 h-1 cursor-pointer bg-white/10 rounded-lg appearance-none"
                />
              </div>

              {/* Scenario Trigger Start Month */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-350">
                  <span>Scenario Start Step</span>
                  <span className="font-mono text-fuchsia-400 font-bold">Month {scenarioStartPeriod}</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max={forecastPeriods}
                  step="1"
                  value={scenarioStartPeriod}
                  onChange={(e) => setScenarioStartPeriod(parseInt(e.target.value))}
                  className="w-full accent-fuchsia-500 h-1 cursor-pointer bg-white/10 rounded-lg appearance-none"
                />
              </div>
            </div>

            {/* AI Insights block */}
            <div className="bg-white/5 p-3 rounded-xl border border-white/5 space-y-2">
              <span className="text-[10px] font-semibold text-white flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                Sandbox Active
              </span>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {modelType === "ols" && "OLS regression fits a global trend line. It ignores seasonality and local variations."}
                {modelType === "holt" && "Holt's Linear Double Smoothing captures both baseline level shifts and overall trend direction locally."}
                {modelType === "hw" && "Holt-Winters Triple Smoothing tracks seasonal patterns (yearly cycles) in addition to trend and baseline level movements."}
              </p>
            </div>
          </div>

          {/* Visualization Panel */}
          <div className="lg:col-span-3 glass-panel p-5 rounded-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Historical vs Projected {selectedMetric}
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground font-mono bg-white/5 border border-white/5 px-2.5 py-1 rounded">
                  95% Confidence Interval Highlighted
                </span>
                <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[9px] font-mono">
                  <button
                    onClick={() => exportChart("forecast-chart-container", "png", `${selectedMetric.toLowerCase()}-forecast`)}
                    className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                  >
                    PNG
                  </button>
                  <button
                    onClick={() => exportChart("forecast-chart-container", "svg", `${selectedMetric.toLowerCase()}-forecast`)}
                    className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                  >
                    SVG
                  </button>
                </div>
              </div>
            </div>

            {/* Warnings display */}
            {forecastMetrics.warnings && forecastMetrics.warnings.map((warn, wIdx) => (
              <div key={wIdx} className="bg-amber-950/20 border border-amber-800/30 text-amber-400 px-3.5 py-2 rounded-xl text-[10px] font-mono leading-normal flex items-start gap-2">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                <span>{warn}</span>
              </div>
            ))}

            {/* Accuracy Scorecards */}
            {hasData && (
              <div className="grid grid-cols-3 gap-3 bg-white/3 border border-white/8 rounded-xl p-3.5">
                <div className="space-y-1">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-semibold">R² (Coefficient of Determination)</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg font-bold font-mono text-white">{(forecastMetrics.r2).toFixed(3)}</span>
                    <span className="text-[8px] text-emerald-400 bg-emerald-950/20 px-1 py-0.2 rounded font-mono">Fit Index</span>
                  </div>
                </div>
                <div className="space-y-1 border-l border-white/8 pl-3.5">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-semibold">RMSE (Root Mean Square Error)</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg font-bold font-mono text-white">{Math.round(forecastMetrics.rmse).toLocaleString()}</span>
                  </div>
                </div>
                <div className="space-y-1 border-l border-white/8 pl-3.5">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-semibold">MAPE (Mean Abs % Error)</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg font-bold font-mono text-white">{(forecastMetrics.mape).toFixed(1)}%</span>
                    <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded font-bold ${
                      forecastMetrics.rating === "Excellent Fit" ? "text-emerald-400 bg-emerald-950/40 border border-emerald-800/30" :
                      forecastMetrics.rating === "Good Fit" ? "text-cyan-400 bg-cyan-950/40 border border-cyan-800/30" :
                      forecastMetrics.rating === "Moderate Fit" ? "text-amber-400 bg-amber-950/40 border border-amber-800/30" :
                      "text-rose-400 bg-rose-950/40 border border-rose-800/30"
                    }`}>
                      {forecastMetrics.rating}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Scenario Impact Scorecard */}
            {hasData && scenarioGrowth !== 0 && (
              <div className="bg-gradient-to-r from-fuchsia-950/20 to-violet-950/20 border border-fuchsia-500/20 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                <div className="space-y-0.5">
                  <span className="text-[9px] text-fuchsia-400 uppercase tracking-wider block font-bold">What-If Scenario Valuation (Final Month)</span>
                  <p className="text-xs text-muted-foreground leading-normal">
                    Comparing default forecast against simulated <span className="font-semibold text-white">{scenarioGrowth > 0 ? `+${scenarioGrowth}%` : `${scenarioGrowth}%`} growth</span> trigger at Step {scenarioStartPeriod}.
                  </p>
                </div>
                <div className="flex items-baseline gap-4 shrink-0">
                  <div className="text-right">
                    <span className="text-[8px] text-muted-foreground block uppercase">Baseline</span>
                    <span className="text-xs font-bold font-mono text-slate-350">{(forecastMetrics.baseFinalVal || 0).toLocaleString()}</span>
                  </div>
                  <div className="text-right border-l border-white/5 pl-4">
                    <span className="text-[8px] text-fuchsia-400 block font-semibold uppercase">Simulation</span>
                    <span className="text-sm font-extrabold font-mono text-white">{(forecastMetrics.scenarioFinalVal || 0).toLocaleString()}</span>
                  </div>
                  <div className={`text-right border-l border-white/5 pl-4 font-mono font-bold text-xs ${
                    (forecastMetrics.scenarioFinalVal || 0) > (forecastMetrics.baseFinalVal || 0) ? "text-emerald-400" : "text-rose-400"
                  }`}>
                    <span className="text-[8px] text-muted-foreground block uppercase">Delta</span>
                    <span>
                      {(forecastMetrics.scenarioFinalVal || 0) > (forecastMetrics.baseFinalVal || 0) ? "+" : ""}
                      {((forecastMetrics.scenarioFinalVal || 0) - (forecastMetrics.baseFinalVal || 0)).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div id="forecast-chart-container" className="h-[320px] w-full relative">
              {!isMounted ? (
                <div className="h-full w-full bg-white/5 animate-pulse rounded-xl" />
              ) : hasData ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ComposedChart data={forecastData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                    <XAxis dataKey="date" stroke="#9ca3af" fontSize={10} tickLine={false} />
                    <YAxis stroke="#9ca3af" fontSize={10} tickLine={false} />
                    <Tooltip content={chartTooltip} />
                    <Legend wrapperStyle={{ fontSize: 10, marginTop: 10 }} />
                    
                    {/* Shadow Confidence Shading */}
                    <Area
                      name="Confidence Range"
                      dataKey="upperBound"
                      stroke="none"
                      fill="#8b5cf6"
                      fillOpacity={0.08}
                    />
                    
                    {/* Upper & Lower limits */}
                    <Line name="Optimistic Limit" dataKey="upperBound" stroke="#a78bfa" strokeWidth={1} strokeDasharray="3 3" dot={false} />
                    <Line name="Conservative Limit" dataKey="lowerBound" stroke="#c084fc" strokeWidth={1} strokeDasharray="3 3" dot={false} />

                    {/* Model Fit line */}
                    <Line
                      type="monotone"
                      name="Model Fit (Backcast)"
                      dataKey="fit"
                      stroke="#10b981"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                      dot={false}
                    />

                    {/* Historical actuals */}
                    <Line
                      type="monotone"
                      name={`Historical ${selectedMetric}`}
                      dataKey="historical"
                      stroke="#8b5cf6"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: "#8b5cf6", strokeWidth: 0 }}
                    />

                    {/* Forecast projection */}
                    <Line
                      type="monotone"
                      name="AI Forecast projection"
                      dataKey="forecast"
                      stroke="#d946ef"
                      strokeWidth={2.5}
                      strokeDasharray="4 4"
                      dot={{ r: 4, fill: "#d946ef", strokeWidth: 0 }}
                    />

                    {/* What-If Scenario projection */}
                    {scenarioGrowth !== 0 && (
                      <Line
                        type="monotone"
                        name="What-If Scenario"
                        dataKey="scenarioForecast"
                        stroke="#f43f5e"
                        strokeWidth={2.5}
                        strokeDasharray="2 2"
                        dot={{ r: 3.5, fill: "#f43f5e", strokeWidth: 0 }}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center text-center text-xs text-muted-foreground">
                  Not enough historical points to compute forecast models.
                </div>
              )}
            </div>

            <div className="flex items-start gap-2 text-xs bg-white/5 border border-white/5 p-3.5 rounded-xl text-muted-foreground font-mono">
              <Info className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <span>
                <strong>Methodology:</strong>{" "}
                {modelType === "ols" && "Ordinary Least Squares (OLS) fits a straight line using slope and intercept computed globally across all historical records."}
                {modelType === "holt" && "Holt's Linear model computes smoothing on both level (base) and trend components locally, allowing predictions to follow recent trend changes."}
                {modelType === "hw" && "Holt-Winters Seasonal model adjusts for cyclical behavior with a seasonal period of 12 months, calculating multiplicative effects."}
                {" The bounds expand as time progresses, reflecting increasing forecasting uncertainty."}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
