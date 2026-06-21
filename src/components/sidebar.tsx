"use client";

import React from "react";
import { 
  LayoutDashboard, 
  Table, 
  MessageSquare, 
  TrendingUp, 
  AlertTriangle, 
  Sparkles, 
  Settings, 
  FileText,
  Database,
  ShieldAlert,
  Compass,
  Activity
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  activeDataset: Dataset;
  allDatasets: Dataset[];
}

export default function Sidebar({ 
  activeTab, 
  setActiveTab, 
  activeDataset,
  allDatasets 
}: SidebarProps) {
  
  const navItems = [
    { id: "dashboard", label: "Analytics Dashboard", icon: LayoutDashboard },
    { id: "insights", label: "AI Auto-Scout Insights", icon: Compass },
    { id: "profiler", label: "Advanced Data Profiler", icon: Activity },
    { id: "datatable", label: "Data Preview Grid", icon: Table },
    { id: "chat", label: "AI Chat & SQL", icon: MessageSquare },
    { id: "forecasting", label: "Forecasting Module", icon: TrendingUp },
    { id: "anomalies", label: "Anomaly Detection", icon: AlertTriangle },
    { id: "cleaner", label: "Data Cleaning Assistant", icon: Sparkles },
    { id: "report", label: "Executive Report", icon: FileText },
    { id: "settings", label: "Workspace Settings", icon: Settings },
  ];

  // Calculate generic health score based on anomalies or nulls
  const calculateHealthScore = () => {
    if (!activeDataset) return 100;
    const totalCells = activeDataset.data.length * activeDataset.columns.length;
    let missingCount = 0;
    activeDataset.data.forEach(row => {
      activeDataset.columns.forEach(col => {
        if (row[col.name] === null || row[col.name] === undefined || row[col.name] === "") {
          missingCount++;
        }
      });
    });
    const healthPercent = Math.max(0, Math.round(((totalCells - missingCount) / totalCells) * 100));
    return healthPercent;
  };

  const healthScore = calculateHealthScore();

  return (
    <aside className="w-80 border-r border-white/8 glass-panel h-screen flex flex-col justify-between sticky top-0 no-print">
      {/* Header / Brand */}
      <div className="p-6 border-b border-white/8">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-slate-900 border border-white/10 rounded-lg">
            <Database className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight text-white">
              Vantage Analyst
            </h1>
            <span className="text-[10px] text-slate-400 font-mono">Workspace v1.2</span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        <div className="px-3 mb-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Modules
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3.5 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                isActive 
                  ? "bg-slate-800 text-white border-l-2 border-indigo-500 shadow-sm" 
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? "text-indigo-400" : "text-slate-400"}`} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Dataset Info & Health Score */}
      <div className="p-5 border-t border-white/8 bg-black/20">
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>ACTIVE DATASET</span>
            <span className="font-mono text-[9px] bg-slate-800 text-slate-350 px-2 py-0.5 rounded border border-white/5">
              CSV Local
            </span>
          </div>
          <p className="text-sm font-semibold truncate text-white" title={activeDataset?.name}>
            {activeDataset?.name || "No dataset loaded"}
          </p>
          <div className="grid grid-cols-2 gap-2 mt-2.5 text-xs text-muted-foreground font-mono">
            <div className="bg-white/5 p-2 rounded-lg border border-white/5">
              <span className="block text-[10px]">ROWS</span>
              <span className="text-sm font-semibold text-white">{activeDataset?.data.length || 0}</span>
            </div>
            <div className="bg-white/5 p-2 rounded-lg border border-white/5">
              <span className="block text-[10px]">COLUMNS</span>
              <span className="text-sm font-semibold text-white">{activeDataset?.columns.length || 0}</span>
            </div>
          </div>
        </div>

        {/* Health Progress */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
              Data Health Score
            </span>
            <span className={`font-semibold ${healthScore > 90 ? "text-emerald-400" : healthScore > 75 ? "text-amber-400" : "text-rose-400"}`}>
              {healthScore}%
            </span>
          </div>
          <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${
                healthScore > 90 ? "bg-emerald-500" : healthScore > 75 ? "bg-amber-500" : "bg-rose-500"
              }`}
              style={{ width: `${healthScore}%` }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
