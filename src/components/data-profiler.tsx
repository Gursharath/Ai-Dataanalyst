"use client";

import React, { useState, useMemo, useEffect } from "react";
import { 
  BarChart2, 
  TrendingUp, 
  Activity, 
  HelpCircle, 
  Grid,
  Info,
  ChevronRight,
  Database,
  ArrowUpRight,
  Sparkles,
  Maximize2
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";
import { 
  ScatterChart, 
  Scatter, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from "recharts";
import { exportChart } from "@/utils/chart-exporter";

interface DataProfilerProps {
  activeDataset: Dataset;
}

export default function DataProfiler({ activeDataset }: DataProfilerProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<"profiler" | "correlations">("profiler");
  
  // Coordinates for the interactive scatter plot correlations
  const [scatterX, setScatterX] = useState("");
  const [scatterY, setScatterY] = useState("");

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const data = activeDataset.data;
  const columns = activeDataset.columns;

  const numericColumns = useMemo(() => columns.filter(c => c.type === "numeric"), [columns]);
  const categoricalColumns = useMemo(() => columns.filter(c => c.type === "categorical"), [columns]);

  // Set default coordinates for scatter chart when numeric columns change
  useEffect(() => {
    if (numericColumns.length >= 2) {
      setScatterX(numericColumns[0].name);
      setScatterY(numericColumns[1].name);
    } else {
      setScatterX("");
      setScatterY("");
    }
  }, [numericColumns]);

  // 1. COLUMN PROFILER METRICS COMPUTATION
  const columnProfiles = useMemo(() => {
    if (!data.length || !columns.length) return [];
    
    return columns.map(col => {
      const colName = col.name;
      const totalRows = data.length;
      
      // Calculate missing/nulls
      const validRows = data.filter(row => {
        const val = row[colName];
        return val !== null && val !== undefined && val !== "";
      });
      const validCount = validRows.length;
      const fillRate = (validCount / totalRows) * 100;
      
      // Cardinality (unique values)
      const uniqueValues = new Set(data.map(row => row[colName]).filter(Boolean));
      const cardinality = uniqueValues.size;

      // Summary Math Stats
      let mean = "N/A";
      let minVal = "N/A";
      let maxVal = "N/A";
      let stdDev = "N/A";
      let modeVal = "N/A";
      let modePct = 0;

      if (col.type === "numeric") {
        const numericValues = validRows.map(r => Number(r[colName])).filter(v => !isNaN(v));
        if (numericValues.length > 0) {
          const sum = numericValues.reduce((a, b) => a + b, 0);
          const computedMean = sum / numericValues.length;
          mean = computedMean.toFixed(2);
          
          const min = Math.min(...numericValues);
          const max = Math.max(...numericValues);
          minVal = min.toLocaleString();
          maxVal = max.toLocaleString();
          
          const variance = numericValues.reduce((a, b) => a + Math.pow(b - computedMean, 2), 0) / numericValues.length;
          stdDev = Math.sqrt(variance).toFixed(2);
        }
      } else {
        // Find Mode for non-numeric columns
        const frequencies: Record<string, number> = {};
        validRows.forEach(row => {
          const val = String(row[colName]);
          frequencies[val] = (frequencies[val] || 0) + 1;
        });
        
        const sortedFreqs = Object.entries(frequencies)
          .map(([val, count]) => ({ val, count }))
          .sort((a, b) => b.count - a.count);

        if (sortedFreqs.length > 0) {
          modeVal = sortedFreqs[0].val;
          modePct = (sortedFreqs[0].count / validCount) * 100;
        }
      }

      return {
        name: colName,
        type: col.type,
        fillRate,
        validCount,
        cardinality,
        mean,
        min: minVal,
        max: maxVal,
        stdDev,
        mode: modeVal,
        modePct
      };
    });
  }, [data, columns]);

  // 2. PEARSON CORRELATION MATRIX COMPUTATION
  const correlationMatrix = useMemo(() => {
    if (numericColumns.length < 2 || !data.length) return [];

    const matrix: Array<{ colX: string; colY: string; r: number }> = [];

    // Calculate correlation for every numeric column pairing
    for (let i = 0; i < numericColumns.length; i++) {
      for (let j = 0; j < numericColumns.length; j++) {
        const colX = numericColumns[i].name;
        const colY = numericColumns[j].name;

        if (colX === colY) {
          matrix.push({ colX, colY, r: 1.0 });
          continue;
        }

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
        matrix.push({ colX, colY, r });
      }
    }

    return matrix;
  }, [data, numericColumns]);

  // 3. SCATTER PLOT POINTS & REGRESSION LINE
  const scatterPoints = useMemo(() => {
    if (!scatterX || !scatterY || !data.length) return [];
    
    return data.map(row => ({
      x: Number(row[scatterX]) || 0,
      y: Number(row[scatterY]) || 0
    }));
  }, [data, scatterX, scatterY]);

  const regressionPoints = useMemo(() => {
    if (scatterPoints.length < 2) return [];
    
    const n = scatterPoints.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    
    scatterPoints.forEach(pt => {
      sumX += pt.x;
      sumY += pt.y;
      sumXY += pt.x * pt.y;
      sumXX += pt.x * pt.x;
    });

    const denominator = n * sumXX - sumX * sumX;
    const m = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;
    const b = (sumY - m * sumX) / n;

    const xs = scatterPoints.map(pt => pt.x);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);

    return [
      { x: minX, y: m * minX + b },
      { x: maxX, y: m * maxX + b }
    ];
  }, [scatterPoints]);

  const activePearsonR = useMemo(() => {
    if (!scatterX || !scatterY || !correlationMatrix.length) return 0;
    const found = correlationMatrix.find(c => c.colX === scatterX && c.colY === scatterY);
    return found ? found.r : 0;
  }, [correlationMatrix, scatterX, scatterY]);

  // Custom scatter tooltip format
  const CustomScatterTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const pt = payload[0].payload;
      return (
        <div className="glass-panel p-3 rounded-xl border border-white/10 text-xs space-y-1">
          <p className="font-semibold text-white mb-1">Observation</p>
          <p className="font-mono text-slate-300">
            {scatterX}: <span className="text-white font-semibold">{pt.x.toLocaleString()}</span>
          </p>
          <p className="font-mono text-slate-300">
            {scatterY}: <span className="text-white font-semibold">{pt.y.toLocaleString()}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Navigation Sub Tabs */}
      <div className="flex items-center justify-between border-b border-white/8 pb-4">
        <div className="flex bg-white/5 border border-white/8 rounded-xl p-1">
          <button
            onClick={() => setActiveSubTab("profiler")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeSubTab === "profiler"
                ? "bg-violet-600 text-white shadow"
                : "text-muted-foreground hover:text-white"
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            Column Metadata Profiler
          </button>
          <button
            onClick={() => setActiveSubTab("correlations")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeSubTab === "correlations"
                ? "bg-violet-600 text-white shadow"
                : "text-muted-foreground hover:text-white"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Correlation Matrix Heatmap
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl text-muted-foreground font-mono">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          Active: {activeDataset.name}
        </div>
      </div>

      {/* METADATA PROFILER VIEW */}
      {activeSubTab === "profiler" && (
        <div className="space-y-6 animate-fade-in">
          {/* Summary Card */}
          <div className="glass-panel p-5 rounded-2xl glow-indigo space-y-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Database className="w-4 h-4 text-violet-400" />
              Column Profiles Overview
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Automated data type evaluation, missing values audits, and mathematical stats computed in client-side memory. 
              The dataset contains <span className="font-semibold text-white">{columns.length} columns</span> across <span className="font-semibold text-white">{data.length.toLocaleString()} records</span>.
            </p>
          </div>

          {/* Table */}
          <div className="glass-panel rounded-2xl overflow-hidden border border-white/8">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900/80 border-b border-white/10 text-muted-foreground font-mono uppercase tracking-wider">
                    <th className="p-4 font-semibold">Column Name</th>
                    <th className="p-4 font-semibold">Data Type</th>
                    <th className="p-4 font-semibold">Fill Rate</th>
                    <th className="p-4 font-semibold">Cardinality (Unique)</th>
                    <th className="p-4 font-semibold">Mean / Mode</th>
                    <th className="p-4 font-semibold">Min</th>
                    <th className="p-4 font-semibold">Max</th>
                    <th className="p-4 font-semibold">Std Dev</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-200">
                  {columnProfiles.map((col, idx) => (
                    <tr key={idx} className="hover:bg-white/2 transition-colors">
                      <td className="p-4 font-semibold text-white font-mono">{col.name}</td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase border ${
                          col.type === "numeric" ? "bg-indigo-950/40 border-indigo-800/30 text-indigo-450 text-indigo-400" :
                          col.type === "categorical" ? "bg-purple-950/40 border-purple-800/30 text-purple-400" :
                          "bg-emerald-950/40 border-emerald-800/30 text-emerald-400"
                        }`}>
                          {col.type}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold">{col.fillRate.toFixed(1)}%</span>
                          <div className="w-12 bg-white/10 rounded-full h-1 overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${
                                col.fillRate === 100 ? "bg-emerald-500" : col.fillRate > 90 ? "bg-amber-500" : "bg-rose-500"
                              }`} 
                              style={{ width: `${col.fillRate}%` }} 
                            />
                          </div>
                        </div>
                      </td>
                      <td className="p-4 font-mono">{col.cardinality.toLocaleString()}</td>
                      <td className="p-4 font-mono truncate max-w-[150px]">
                        {col.type === "numeric" ? (
                          col.mean
                        ) : (
                          <span className="truncate block" title={`${col.mode} (${col.modePct.toFixed(1)}% of rows)`}>
                            {col.mode} <span className="text-[10px] text-muted-foreground">({col.modePct.toFixed(0)}%)</span>
                          </span>
                        )}
                      </td>
                      <td className="p-4 font-mono text-muted-foreground">{col.min}</td>
                      <td className="p-4 font-mono text-muted-foreground">{col.max}</td>
                      <td className="p-4 font-mono text-muted-foreground">{col.stdDev}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CORRELATIONS HEATMAP & EXPLORER VIEW */}
      {activeSubTab === "correlations" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          {/* Heatmap Grid Panel */}
          <div className="lg:col-span-2 glass-panel p-5 rounded-2xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Grid className="w-4 h-4 text-violet-400" />
              Pearson Correlation Coefficient Heatmap
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Pearson correlation matrices ($r$) map linear relationships between numerical variables. 
              Clicking any cell in the grid displays the relationship in the Scatter Plot explorer on the right.
            </p>

            {numericColumns.length < 2 ? (
              <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-xs text-muted-foreground space-y-2">
                <HelpCircle className="w-8 h-8 mx-auto text-muted-foreground/40" />
                <p>Not enough numerical columns to compute correlations.</p>
                <p className="text-[10px]">Ensure your dataset includes at least 2 numerical properties.</p>
              </div>
            ) : (
              <div className="pt-2">
                {/* Heatmap Matrix rendering */}
                <div className="overflow-x-auto p-1 bg-black/10 border border-white/5 rounded-xl">
                  <div 
                    className="grid gap-1 min-w-[350px]"
                    style={{ gridTemplateColumns: `auto repeat(${numericColumns.length}, minmax(0, 150px))` }}
                  >
                    {/* Header Row */}
                    <div className="p-2 font-mono text-[9px] font-bold text-muted-foreground truncate uppercase">Column</div>
                    {numericColumns.map(col => (
                      <div key={col.name} className="p-2 font-mono text-[9px] font-bold text-muted-foreground text-center truncate uppercase" title={col.name}>
                        {col.name}
                      </div>
                    ))}

                    {/* Matrix Rows */}
                    {numericColumns.map(rowCol => (
                      <React.Fragment key={rowCol.name}>
                        {/* Row Y Label */}
                        <div className="p-2 font-mono text-[9px] font-bold text-white uppercase truncate flex items-center" title={rowCol.name}>
                          {rowCol.name}
                        </div>

                        {/* Cells */}
                        {numericColumns.map(colCol => {
                          const found = correlationMatrix.find(c => c.colX === colCol.name && c.colY === rowCol.name);
                          const r = found ? found.r : 0;
                          const isSelected = scatterX === colCol.name && scatterY === rowCol.name;
                          
                          // Style cell background based on positive/negative r
                          let bgStyle = {};
                          if (colCol.name === rowCol.name) {
                            bgStyle = { backgroundColor: "rgba(255,255,255,0.06)" };
                          } else if (r > 0) {
                            bgStyle = { backgroundColor: `rgba(16, 185, 129, ${Math.min(0.85, Math.abs(r))})` };
                          } else {
                            bgStyle = { backgroundColor: `rgba(244, 63, 94, ${Math.min(0.85, Math.abs(r))})` };
                          }

                          return (
                            <button
                              key={colCol.name}
                              onClick={() => {
                                setScatterX(colCol.name);
                                setScatterY(rowCol.name);
                              }}
                              style={bgStyle}
                              className={`p-4 text-center font-mono text-xs font-bold transition-all rounded-lg flex items-center justify-center border ${
                                isSelected 
                                  ? "border-violet-400 text-white scale-[1.03] ring-1 ring-violet-500 shadow-md shadow-violet-500/10 z-10" 
                                  : "border-transparent text-white hover:scale-[1.01]"
                              }`}
                              title={`${colCol.name} vs ${rowCol.name} (r = ${r.toFixed(3)})`}
                            >
                              {r.toFixed(2)}
                            </button>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Heatmap Legend */}
                <div className="flex items-center justify-center gap-6 text-[10px] font-mono text-muted-foreground mt-4">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-rose-500/80 rounded" />
                    <span>Strong Negative (-1.0)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-white/10 rounded" />
                    <span>Neutral (0.0)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-emerald-500/80 rounded" />
                    <span>Strong Positive (+1.0)</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Scatter Plot Explorer Panel */}
          <div className="glass-panel p-5 rounded-2xl space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-450 text-emerald-400" />
                  Scatter-Plot Explorer
                </h3>
                {scatterX && scatterY && (
                  <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[9px] font-mono">
                    <button
                      onClick={() => exportChart("profiler-scatter-container", "png", `${scatterX}-${scatterY}-correlation`)}
                      className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                    >
                      PNG
                    </button>
                    <button
                      onClick={() => exportChart("profiler-scatter-container", "svg", `${scatterX}-${scatterY}-correlation`)}
                      className="px-1.5 py-0.5 rounded hover:bg-white/10 hover:text-white transition-colors"
                    >
                      SVG
                    </button>
                  </div>
                )}
              </div>

              {scatterX && scatterY ? (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between text-xs font-mono">
                    <span className="text-muted-foreground">X: <strong className="text-indigo-400 uppercase">{scatterX}</strong></span>
                    <span className="text-muted-foreground">Y: <strong className="text-indigo-400 uppercase">{scatterY}</strong></span>
                  </div>

                  {/* Scatter Correlation Scorecard */}
                  <div className="bg-white/3 border border-white/8 rounded-xl p-3 flex justify-between items-center text-xs">
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold block">Pearson Correlation Coefficient (r)</span>
                      <span className="text-base font-extrabold font-mono text-white mt-0.5 block">{activePearsonR.toFixed(3)}</span>
                    </div>
                    <span className={`text-[9px] font-mono px-2 py-0.5 rounded border uppercase font-bold ${
                      Math.abs(activePearsonR) >= 0.75 
                        ? "bg-emerald-950/40 border-emerald-800/30 text-emerald-400" 
                        : Math.abs(activePearsonR) >= 0.45 
                        ? "bg-indigo-950/40 border-indigo-800/30 text-indigo-400"
                        : "bg-slate-900 border-white/5 text-muted-foreground"
                    }`}>
                      {Math.abs(activePearsonR) >= 0.85 ? "Extremely Strong" :
                       Math.abs(activePearsonR) >= 0.70 ? "Strong Fit" :
                       Math.abs(activePearsonR) >= 0.45 ? "Moderate" : "Weak"}
                    </span>
                  </div>

                  <div id="profiler-scatter-container" className="h-60 w-full relative">
                    {!isMounted ? (
                      <div className="h-full w-full bg-white/5 animate-pulse rounded-xl" />
                    ) : (
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <ScatterChart margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                          <XAxis type="number" dataKey="x" name={scatterX} stroke="#9ca3af" fontSize={8} tickLine={false} />
                          <YAxis type="number" dataKey="y" name={scatterY} stroke="#9ca3af" fontSize={8} tickLine={false} />
                          <Tooltip content={<CustomScatterTooltip />} />
                          
                          {/* Scatter dots */}
                          <Scatter name="Observations" data={scatterPoints} fill="#8b5cf6" />
                          
                          {/* Regression Line */}
                          {regressionPoints.length === 2 && (
                            <Scatter 
                              name="Regression Trend" 
                              data={regressionPoints} 
                              line={{ stroke: "#10b981", strokeWidth: 1.5, strokeDasharray: "4 4" }} 
                              shape={() => null} 
                            />
                          )}
                        </ScatterChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              ) : (
                <div className="h-60 flex flex-col items-center justify-center text-center text-xs text-muted-foreground border border-dashed border-white/10 rounded-xl p-4">
                  <Info className="w-8 h-8 text-muted-foreground/50 mb-2" />
                  Select cell coordinates in the heatmap matrix on the left to map relationships.
                </div>
              )}
            </div>

            {scatterX && scatterY && (
              <div className="flex items-start gap-2 text-[10px] bg-white/5 border border-white/5 p-3 rounded-xl text-muted-foreground font-mono mt-4">
                <Info className="w-3.5 h-3.5 text-violet-400 shrink-0 mt-0.5" />
                <span>
                  The <strong>Regression Line</strong> maps the mathematical trend formula: <span className="text-white font-semibold">y = mx + b</span>. 
                  Divergence from this line represents variance or residual values.
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
