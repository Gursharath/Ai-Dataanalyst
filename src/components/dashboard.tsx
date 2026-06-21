"use client";

import React, { useMemo, useState, useEffect } from "react";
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
  Legend 
} from "recharts";
import { 
  TrendingUp, 
  DollarSign, 
  ShoppingBag, 
  Percent, 
  ArrowUpRight, 
  PieChartIcon, 
  Info,
  Calendar,
  Grid,
  Settings2
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";
import { exportChart } from "@/utils/chart-exporter";

interface DashboardProps {
  activeDataset: Dataset;
}

export default function Dashboard({ activeDataset }: DashboardProps) {
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);
  const data = activeDataset.data;
  const columns = activeDataset.columns;

  // 1. Identify key columns dynamically
  const numericColumns = useMemo(() => columns.filter(c => c.type === "numeric"), [columns]);
  const categoricalColumns = useMemo(() => columns.filter(c => c.type === "categorical"), [columns]);
  const dateColumns = useMemo(() => columns.filter(c => c.type === "date"), [columns]);

  // Pick primary numeric columns (e.g. Sales, Profit, Price, StockLevel, Tenure)
  const primaryMetricCol = useMemo(() => {
    const namesToMatch = ["sales", "profit", "totalcharges", "stocklevel", "tenure", "charges", "price", "quantity"];
    const found = numericColumns.find(c => namesToMatch.some(n => c.name.toLowerCase().includes(n)));
    return found || numericColumns[0] || null;
  }, [numericColumns]);

  const secondaryMetricCol = useMemo(() => {
    if (!primaryMetricCol) return null;
    return numericColumns.find(c => c.name !== primaryMetricCol.name) || null;
  }, [numericColumns, primaryMetricCol]);

  // Pick primary categorical columns for charts
  const primaryCategoryCol = useMemo(() => {
    const namesToMatch = ["category", "contract", "region", "segment", "paymentmethod", "usagefreq"];
    const found = categoricalColumns.find(c => namesToMatch.some(n => c.name.toLowerCase().includes(n)));
    return found || categoricalColumns[0] || null;
  }, [categoricalColumns]);

  const secondaryCategoryCol = useMemo(() => {
    if (!primaryCategoryCol) return null;
    return categoricalColumns.find(c => c.name !== primaryCategoryCol.name) || null;
  }, [categoricalColumns, primaryCategoryCol]);

  // Pick primary date column
  const dateCol = useMemo(() => dateColumns[0] || null, [dateColumns]);

  // Dynamic analysis pivot states
  const [selectedMetric, setSelectedMetric] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedAggFn, setSelectedAggFn] = useState<"sum" | "avg" | "count">("sum");

  // Reset controls to auto-detected schema defaults when dataset changes
  useEffect(() => {
    if (primaryMetricCol) {
      setSelectedMetric(primaryMetricCol.name);
    } else {
      setSelectedMetric("");
    }
    if (primaryCategoryCol) {
      setSelectedCategory(primaryCategoryCol.name);
    } else {
      setSelectedCategory("");
    }
    setSelectedAggFn("sum");
  }, [activeDataset, primaryMetricCol, primaryCategoryCol]);

  // 2. Compute KPI Metrics
  const metrics = useMemo(() => {
    if (!data.length) return [];
    const results = [];

    // Count Rows
    results.push({
      label: "Total Records",
      value: data.length.toLocaleString(),
      change: "Active Dataset Rows",
      icon: Grid,
      color: "from-indigo-600 to-violet-600",
      glow: "glow-indigo"
    });

    if (selectedMetric) {
      const sum = data.reduce((acc, row) => acc + (Number(row[selectedMetric]) || 0), 0);
      const isMonetary = ["sales", "profit", "charges", "revenue", "price", "cost"].some(n => 
        selectedMetric.toLowerCase().includes(n)
      );

      let displayValue = "";
      if (selectedAggFn === "sum") {
        displayValue = isMonetary ? `$${Math.round(sum).toLocaleString()}` : Math.round(sum).toLocaleString();
      } else if (selectedAggFn === "avg") {
        const avg = data.length ? sum / data.length : 0;
        displayValue = isMonetary ? `$${avg.toFixed(2)}` : avg.toFixed(2);
      } else {
        const count = data.filter(row => row[selectedMetric] !== undefined && row[selectedMetric] !== null && row[selectedMetric] !== "").length;
        displayValue = count.toLocaleString();
      }

      const fnLabel = selectedAggFn === "sum" ? "Total" : selectedAggFn === "avg" ? "Avg" : "Count of";
      results.push({
        label: `${fnLabel} ${selectedMetric}`,
        value: displayValue,
        change: "Sandbox Pivot Target",
        icon: isMonetary ? DollarSign : TrendingUp,
        color: "from-emerald-600 to-teal-600",
        glow: "glow-emerald"
      });
    }

    if (selectedCategory) {
      const uniqueCats = new Set(data.map(row => row[selectedCategory]).filter(Boolean)).size;

      results.push({
        label: `Unique ${selectedCategory}`,
        value: uniqueCats.toLocaleString(),
        change: "Distinct Groups",
        icon: ShoppingBag,
        color: "from-purple-600 to-fuchsia-600",
        glow: "glow-purple"
      });
    }

    return results;
  }, [data, selectedMetric, selectedCategory, selectedAggFn]);

  // 3. Prepare Time-Series Chart Data
  const timeChartData = useMemo(() => {
    if (!data.length || !dateCol || !selectedMetric) return [];
    
    // Group by Date/Month
    const groups: Record<string, { sum: number; count: number }> = {};
    data.forEach(row => {
      const dateStr = String(row[dateCol.name]);
      if (!dateStr || dateStr === "null") return;
      
      const monthStr = dateStr.slice(0, 7); // '2025-01'
      const val = Number(row[selectedMetric]) || 0;
      if (!groups[monthStr]) {
        groups[monthStr] = { sum: 0, count: 0 };
      }
      groups[monthStr].sum += val;
      groups[monthStr].count += 1;
    });

    return Object.entries(groups)
      .map(([month, info]) => {
        let value = 0;
        if (selectedAggFn === "sum") {
          value = Math.round(info.sum);
        } else if (selectedAggFn === "avg") {
          value = info.count ? Math.round((info.sum / info.count) * 100) / 100 : 0;
        } else {
          value = info.count;
        }
        return { month, value };
      })
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [data, dateCol, selectedMetric, selectedAggFn]);

  // 4. Prepare Category Distribution Bar Chart Data
  const barChartData = useMemo(() => {
    if (!data.length || !selectedCategory || !selectedMetric) return [];
    
    const groups: Record<string, { sum: number; count: number }> = {};
    data.forEach(row => {
      const cat = String(row[selectedCategory]) || "Other";
      const val = Number(row[selectedMetric]) || 0;
      if (!groups[cat]) {
        groups[cat] = { sum: 0, count: 0 };
      }
      groups[cat].sum += val;
      groups[cat].count += 1;
    });

    return Object.entries(groups).map(([category, info]) => {
      let value = 0;
      if (selectedAggFn === "sum") {
        value = Math.round(info.sum);
      } else if (selectedAggFn === "avg") {
        value = info.count ? Math.round((info.sum / info.count) * 100) / 100 : 0;
      } else {
        value = info.count;
      }
      return {
        category,
        value
      };
    });
  }, [data, selectedCategory, selectedMetric, selectedAggFn]);

  // Find secondary categorical column for the pie chart breakdown (or default to primary if only one exists)
  const pieCategoryCol = useMemo(() => {
    if (!selectedCategory) return null;
    const secondary = categoricalColumns.find(c => c.name !== selectedCategory);
    return secondary || categoricalColumns.find(c => c.name === selectedCategory) || null;
  }, [categoricalColumns, selectedCategory]);

  // 5. Prepare Segment Pie Chart Data
  const pieChartData = useMemo(() => {
    if (!data.length || !pieCategoryCol || !selectedMetric) return [];

    const groups: Record<string, { sum: number; count: number }> = {};
    data.forEach(row => {
      const cat = String(row[pieCategoryCol.name]) || "Unknown";
      const val = Number(row[selectedMetric]) || 0;
      if (!groups[cat]) {
        groups[cat] = { sum: 0, count: 0 };
      }
      groups[cat].sum += val;
      groups[cat].count += 1;
    });

    return Object.entries(groups).map(([name, info]) => {
      let value = 0;
      if (selectedAggFn === "sum") {
        value = Math.round(info.sum);
      } else if (selectedAggFn === "avg") {
        value = info.count ? Math.round((info.sum / info.count) * 100) / 100 : 0;
      } else {
        value = info.count;
      }
      return { name, value };
    }).filter(item => item.value > 0);
  }, [data, pieCategoryCol, selectedMetric, selectedAggFn]);

  const PIE_COLORS = ["#8b5cf6", "#d946ef", "#10b981", "#f59e0b", "#3b82f6", "#ef4444"];

  // Custom tooltips for Recharts
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-panel p-3 rounded-xl border border-white/10 text-xs">
          <p className="font-semibold text-white mb-1">{label}</p>
          {payload.map((p: any, idx: number) => (
            <p key={idx} className="font-mono" style={{ color: p.color || p.fill }}>
              {p.name}: <span className="font-semibold text-white">{p.value.toLocaleString()}</span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-white to-violet-300 bg-clip-text text-transparent flex items-center gap-2">
            Workspace Insights
            <ArrowUpRight className="w-4 h-4 text-violet-400" />
          </h2>
          <p className="text-xs text-muted-foreground">
            Automated KPI computations and graphic correlations for <span className="font-semibold text-indigo-300">{activeDataset.name}</span>.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl text-muted-foreground font-mono">
          <Info className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          Auto-Visualizer Engine: Enabled
        </div>
      </div>

      {/* Interactive Sandbox Controls */}
      <div className="glass-panel p-4 rounded-2xl border border-white/10 bg-slate-900/50 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-violet-600/10 border border-violet-500/20 text-violet-400 rounded-xl">
            <Settings2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Analysis Sandbox</h4>
            <p className="text-[10px] text-muted-foreground">Pivot and slice visual widgets dynamically.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Dimension Selector */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">Dimension</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-white/5 border border-white/8 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-violet-500/50 min-w-[120px]"
            >
              {categoricalColumns.map((col) => (
                <option key={col.name} value={col.name} className="bg-slate-900 text-white">
                  {col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Metric Selector */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">Metric</span>
            <select
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
              className="bg-white/5 border border-white/8 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-violet-500/50 min-w-[120px]"
            >
              {numericColumns.map((col) => (
                <option key={col.name} value={col.name} className="bg-slate-900 text-white">
                  {col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Aggregation Function */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">Aggregation</span>
            <div className="flex bg-white/5 border border-white/8 rounded-lg p-0.5">
              {(["sum", "avg", "count"] as const).map((fn) => (
                <button
                  key={fn}
                  onClick={() => setSelectedAggFn(fn)}
                  className={`px-3 py-1 rounded text-[10px] font-mono font-bold transition-all uppercase ${
                    selectedAggFn === fn
                      ? "bg-violet-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-white"
                  }`}
                >
                  {fn}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {metrics.map((m, idx) => {
          const Icon = m.icon;
          return (
            <div 
              key={idx} 
              className={`glass-panel p-6 rounded-2xl relative overflow-hidden group hover:border-violet-500/20 transition-all duration-300 ${m.glow}`}
            >
              {/* Background gradient splash */}
              <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${m.color} opacity-5 rounded-full blur-2xl group-hover:scale-125 transition-transform duration-500`} />
              
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground tracking-wider uppercase">{m.label}</span>
                  <h3 className="text-3xl font-extrabold text-white mt-1.5 leading-none">{m.value}</h3>
                </div>
                <div className={`p-3 rounded-xl bg-gradient-to-br ${m.color} text-white`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-center gap-1.5 mt-4 text-xs font-mono text-emerald-400">
                <span className="bg-emerald-950/40 border border-emerald-800/30 px-1.5 py-0.5 rounded">
                  {m.change}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Graphs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Trend Area Chart (Lg Column 2 span if date exists, otherwise 3) */}
        <div className={`glass-panel p-5 rounded-2xl ${dateCol ? "lg:col-span-2" : "lg:col-span-3"} space-y-4`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-violet-400" />
              Trend Over Time {selectedMetric && `(${selectedAggFn.toUpperCase()} of ${selectedMetric})`}
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground font-mono bg-white/5 border border-white/5 px-2 py-0.5 rounded">
                Monthly Aggregates
              </span>
              <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[9px] font-mono">
                <button
                  onClick={() => exportChart("dashboard-trend-chart", "png", "trend-analysis")}
                  className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                >
                  PNG
                </button>
                <button
                  onClick={() => exportChart("dashboard-trend-chart", "svg", "trend-analysis")}
                  className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                >
                  SVG
                </button>
              </div>
            </div>
          </div>

          <div id="dashboard-trend-chart" className="h-72 w-full relative">
            {!isMounted ? (
              <div className="h-full w-full bg-white/5 animate-pulse rounded-xl" />
            ) : timeChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={timeChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="areaColor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="month" stroke="#9ca3af" fontSize={10} tickLine={false} />
                  <YAxis stroke="#9ca3af" fontSize={10} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="value" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#areaColor)" name={`${selectedAggFn.toUpperCase()} of ${selectedMetric}`} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-center text-xs text-muted-foreground border border-dashed border-white/10 rounded-xl">
                <Info className="w-8 h-8 text-muted-foreground/50 mb-2" />
                No dates detected in schema.<br />To plot trends, ensure a date column exists.
              </div>
            )}
          </div>
        </div>

        {/* Category Breakdown Pie Chart */}
        <div className="glass-panel p-5 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-fuchsia-400" />
              {pieCategoryCol?.name || "Segment"} Distribution {selectedMetric && `(${selectedAggFn.toUpperCase()} of ${selectedMetric})`}
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground font-mono bg-white/5 border border-white/5 px-2 py-0.5 rounded">
                Distribution
              </span>
              <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[9px] font-mono">
                <button
                  onClick={() => exportChart("dashboard-breakdown-chart", "png", "segment-breakdown")}
                  className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                >
                  PNG
                </button>
                <button
                  onClick={() => exportChart("dashboard-breakdown-chart", "svg", "segment-breakdown")}
                  className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                >
                  SVG
                </button>
              </div>
            </div>
          </div>

          <div id="dashboard-breakdown-chart" className="h-72 w-full flex flex-col items-center justify-center relative">
            {!isMounted ? (
              <div className="h-full w-full bg-white/5 animate-pulse rounded-xl" />
            ) : pieChartData.length > 0 ? (
              <>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={pieChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {pieChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {/* Custom Legend */}
                <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center text-[10px] text-muted-foreground mt-2 max-h-12 overflow-y-auto w-full">
                  {pieChartData.map((entry, index) => (
                    <div key={index} className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                      <span className="truncate max-w-[80px]" title={entry.name}>{entry.name}</span>
                      <span className="font-semibold text-white font-mono">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-center text-xs text-muted-foreground border border-dashed border-white/10 rounded-xl">
                <Info className="w-8 h-8 text-muted-foreground/50 mb-2" />
                No categorical fields found.<br />To plot breakdowns, include category columns.
              </div>
            )}
          </div>
        </div>

        {/* Category Sum Bar Chart */}
        <div className="glass-panel p-5 rounded-2xl lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              {selectedCategory || "Category"} Breakdown {selectedMetric && `(${selectedAggFn.toUpperCase()} of ${selectedMetric})`}
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground font-mono bg-white/5 border border-white/5 px-2 py-0.5 rounded">
                Aggregated Sums
              </span>
              <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[9px] font-mono">
                <button
                  onClick={() => exportChart("dashboard-summary-chart", "png", "department-summaries")}
                  className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                >
                  PNG
                </button>
                <button
                  onClick={() => exportChart("dashboard-summary-chart", "svg", "department-summaries")}
                  className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                >
                  SVG
                </button>
              </div>
            </div>
          </div>

          <div id="dashboard-summary-chart" className="h-72 w-full relative">
            {!isMounted ? (
              <div className="h-full w-full bg-white/5 animate-pulse rounded-xl" />
            ) : barChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="category" stroke="#9ca3af" fontSize={10} tickLine={false} />
                  <YAxis stroke="#9ca3af" fontSize={10} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" fill="#10b981" radius={[4, 4, 0, 0]} name={`${selectedAggFn.toUpperCase()} of ${selectedMetric}`}>
                    {barChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#10b981" : "#059669"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center text-center text-xs text-muted-foreground border border-dashed border-white/10 rounded-xl">
                <Info className="w-8 h-8 text-muted-foreground/50 mb-2" />
                Insufficient categorical and metric fields for breakdown aggregates.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
