"use client";

import React from "react";
import { 
  Database, 
  TrendingUp, 
  Sparkles, 
  ShieldCheck, 
  Trash2, 
  Activity, 
  FileText, 
  ArrowRight,
  ShieldAlert,
  HardDrive
} from "lucide-react";

interface LandingPageProps {
  onGetStarted: () => void;
}

export default function LandingPage({ onGetStarted }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#090e17] text-slate-100 flex flex-col font-sans overflow-x-hidden relative selection:bg-indigo-500/30">
      {/* Decorative ambient background overlays */}
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute top-[30%] right-[-10%] w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[20%] w-[450px] h-[450px] bg-violet-600/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Grid Pattern Background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

      {/* Navigation Bar */}
      <header className="w-full max-w-7xl mx-auto h-20 px-6 md:px-8 flex items-center justify-between border-b border-white/5 relative z-20">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-slate-900 border border-white/10 rounded-lg">
            <Database className="w-5 h-5 text-indigo-400" />
          </div>
          <span className="font-bold text-sm text-white tracking-wide">
            Vantage Analyst
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={onGetStarted}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-650 hover:bg-indigo-600 text-white rounded-lg text-xs font-semibold transition-all shadow-md active:scale-[0.98]"
          >
            Launch App
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="w-full max-w-7xl mx-auto px-6 md:px-8 pt-16 md:pt-24 pb-20 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center relative z-10">
        <div className="space-y-6 text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono">
            <Sparkles className="w-3.5 h-3.5" />
            100% Client-Side Engine
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1]">
            AI Business Intelligence, <br />
            <span className="bg-gradient-to-r from-indigo-400 to-violet-300 bg-clip-text text-transparent">
              Built Local-First
            </span>
          </h1>
          <p className="text-sm md:text-base text-slate-400 leading-relaxed max-w-lg">
            Upload custom CSV files and explore aggregates immediately. Ask plain English questions to compile SQL, run predictive exponential smoothing sandbox models, and scan anomalies—all processed privately in your browser.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <button
              onClick={onGetStarted}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition-all shadow-lg hover:shadow-indigo-500/10 active:scale-[0.98] group"
            >
              Get Started
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
            <button
              onClick={onGetStarted}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-white/5 border border-white/8 hover:bg-white/10 hover:border-white/12 text-slate-200 rounded-lg text-sm font-semibold transition-all"
            >
              Load Demo Workspace
            </button>
          </div>
          <div className="flex items-center gap-6 pt-4 border-t border-white/5 max-w-md">
            <div className="flex -space-x-2">
              <span className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[9px] font-bold text-slate-350">CSV</span>
              <span className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[9px] font-bold text-slate-350">SQL</span>
              <span className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[9px] font-bold text-slate-350">TS</span>
            </div>
            <span className="text-[11px] text-slate-400 leading-normal block">
              Integrates local database engines, statistical forecasts, and secure LLM keys.
            </span>
          </div>
        </div>

        {/* 3D Perspective Dashboard Container */}
        <div className="w-full h-full flex justify-center items-center select-none relative group">
          {/* Ambient glow behind the mock */}
          <div className="absolute inset-0 bg-indigo-500/5 rounded-2xl blur-3xl pointer-events-none group-hover:bg-indigo-500/10 transition-colors duration-500" />
          
          <div 
            className="w-full max-w-[500px] h-[340px] bg-slate-900/60 border border-white/10 rounded-2xl p-4 shadow-2xl relative transition-all duration-500 ease-out [transform:perspective(1000px)_rotateX(15deg)_rotateY(-15deg)_rotateZ(2deg)] hover:[transform:perspective(1000px)_rotateX(8deg)_rotateY(-8deg)_rotateZ(1deg)]"
          >
            {/* Header of perspective card */}
            <div className="flex items-center justify-between border-b border-white/8 pb-3 mb-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/60" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/60" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/60" />
              </div>
              <span className="text-[9px] text-slate-400 font-mono">SQL Playground Console</span>
            </div>

            {/* Dashboard Mock Grid Content */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-3 bg-slate-950/60 border border-white/5 rounded-lg p-2.5 space-y-1 font-mono text-[9px] text-emerald-450">
                <span className="text-slate-400 block">// Generated SQL Query:</span>
                <span className="text-indigo-400">SELECT</span> category, <span className="text-indigo-400">SUM</span>(sales) <span className="text-indigo-450">FROM</span> dataset_1
              </div>

              <div className="col-span-2 bg-[#131824] border border-white/5 rounded-lg p-3 h-[170px] flex flex-col justify-between relative overflow-hidden">
                <span className="text-[10px] text-slate-400 font-medium block">Metric Projections (Holt-Winters)</span>
                {/* Visual Chart Simulation */}
                <div className="w-full h-20 flex items-end gap-1.5 pt-2">
                  <div className="w-full h-[30%] bg-indigo-500/20 border border-indigo-500/40 rounded-sm" />
                  <div className="w-full h-[45%] bg-indigo-500/20 border border-indigo-500/40 rounded-sm" />
                  <div className="w-full h-[60%] bg-indigo-500/20 border border-indigo-500/40 rounded-sm" />
                  <div className="w-full h-[50%] bg-indigo-500/20 border border-indigo-500/40 rounded-sm" />
                  {/* Projected dashed bar */}
                  <div className="w-full h-[65%] bg-violet-600/30 border border-dashed border-violet-500 rounded-sm relative">
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[7px] text-violet-400 font-mono font-bold">Fit</span>
                  </div>
                  <div className="w-full h-[80%] bg-violet-600/30 border border-dashed border-violet-500 rounded-sm" />
                </div>
              </div>

              <div className="col-span-1 space-y-3">
                <div className="bg-[#131824] border border-white/5 rounded-lg p-2.5 space-y-1.5 h-[78px] flex flex-col justify-center">
                  <span className="text-[8px] text-slate-400 uppercase tracking-wider font-semibold block">Data Health</span>
                  <span className="text-base font-mono font-bold text-emerald-400">98.4%</span>
                </div>
                <div className="bg-[#131824] border border-white/5 rounded-lg p-2.5 space-y-1.5 h-[78px] flex flex-col justify-center">
                  <span className="text-[8px] text-slate-400 uppercase tracking-wider font-semibold block">R² Index</span>
                  <span className="text-base font-mono font-bold text-white">0.962</span>
                </div>
              </div>
            </div>
            
            {/* Small hovering overlay panel inside perspective */}
            <div className="absolute bottom-6 right-[-20px] bg-slate-950 border border-white/15 rounded-xl p-3 shadow-xl flex items-center gap-2.5 animate-bounce-slow [transform:translateZ(30px)] pointer-events-none">
              <div className="p-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="text-left">
                <span className="text-[8px] text-slate-400 uppercase block font-semibold">Security Model</span>
                <span className="text-[10px] text-white font-medium block">Private Local DB</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid Section */}
      <section className="w-full bg-slate-900/30 border-t border-b border-white/5 py-20 relative z-10">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <div className="text-center space-y-3 mb-16 max-w-xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-extrabold text-white">
              Complete Analytics Suite
            </h2>
            <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
              Every workflow you need to clean, query, visualize, and forecast dataset metrics in one centralized client environment.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Database,
                title: "AI SQL Chat Notebook",
                desc: "Ask database questions in conversational terms. The platform compiles valid query models, runs them via local AlaSQL database structures, and generates visual charts."
              },
              {
                icon: TrendingUp,
                title: "AI Predictive Sandbox",
                desc: "Run linear regressions and Holt-Winters seasonal exponential smoothing. Fine-tune alpha, beta, and gamma coefficients with real-time R² and MAPE accuracy scorecards."
              },
              {
                icon: Activity,
                title: "Insights Discovery Engine",
                desc: "Discover Pearson correlation vectors, outlier row points, and single-category concentration skew immediately upon uploading your datasets."
              },
              {
                icon: ShieldAlert,
                title: "Statistical Anomaly Scanner",
                desc: "Locate rows containing severe Z-Score outliers, margin contractions, duplicate transaction IDs, or negative thresholds. Filter by severity level."
              },
              {
                icon: Trash2,
                title: "Local Cleaning Assistant",
                desc: "Drop duplicate records, standardize date structures, and impute null values using mean/median parameters locally. Maintains an immutable version history."
              },
              {
                icon: FileText,
                title: "Printable PDF Reports",
                desc: "Assemble dashboard widgets, forecasts, and AI insights into a clean business digest. High-fidelity layouts optimized for standard paper printing."
              }
            ].map((feature, idx) => (
              <div 
                key={idx} 
                className="bg-[#131824] border border-white/5 p-6 rounded-xl space-y-4 hover:border-slate-700 transition-colors"
              >
                <div className="p-2.5 bg-slate-900 border border-white/10 rounded-lg w-fit">
                  <feature.icon className="w-5 h-5 text-indigo-400" />
                </div>
                <div className="space-y-1.5 text-left">
                  <h3 className="text-sm font-bold text-white">{feature.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{feature.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Local-First Architecture Info */}
      <section className="w-full max-w-7xl mx-auto px-6 md:px-8 py-20 relative z-10 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
        <div className="space-y-5 text-left">
          <div className="p-2 bg-slate-900 border border-white/10 rounded-lg w-fit">
            <HardDrive className="w-5 h-5 text-indigo-400" />
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-white">
            100% In-Browser SQL Data Processing
          </h2>
          <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
            Vantage Analyst uses an in-memory SQL compiler (<span className="text-slate-200">AlaSQL</span>) running inside your browser thread. That means your confidential corporate files never traverse our servers, ensuring robust offline security and near-zero processing latencies.
          </p>
          <ul className="space-y-3 font-mono text-[10px] text-slate-350">
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
              Local File Upload (Client-Side Parsing)
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
              In-Memory DB Engine (No DB Host Needed)
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
              Encrypted API key credentials saved locally
            </li>
          </ul>
        </div>
        
        <div className="bg-[#131824] border border-white/5 rounded-2xl p-6 space-y-4 text-left">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <span className="text-[10px] font-bold text-slate-400 font-mono">SECURE CONNECTIONS</span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[8px] font-mono border border-emerald-500/20 font-bold uppercase">Active</span>
          </div>
          <p className="text-xs text-slate-350 leading-relaxed">
            By inputting your own developer credentials, you can unlock full capabilities without intermediate subscription barriers:
          </p>
          <div className="space-y-3 pt-2">
            <div className="bg-slate-950 border border-white/5 p-3 rounded-lg flex items-center justify-between text-xs">
              <span className="font-mono text-slate-400">Groq LLM Proxy Route</span>
              <span className="text-[10px] text-slate-500">Secure Next.js Server proxy</span>
            </div>
            <div className="bg-slate-950 border border-white/5 p-3 rounded-lg flex items-center justify-between text-xs">
              <span className="font-mono text-slate-400">Supabase Connections</span>
              <span className="text-[10px] text-slate-500">PostgreSQL cloud storage sync</span>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full border-t border-white/5 py-10 mt-auto bg-slate-950/60 relative z-20">
        <div className="max-w-7xl mx-auto px-6 md:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-1.5 bg-slate-900 border border-white/10 rounded-lg">
              <Database className="w-4 h-4 text-indigo-400" />
            </div>
            <span className="text-xs text-slate-450 font-medium">Vantage Analyst © 2026. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-slate-450">
            <span className="hover:text-white transition-colors cursor-pointer" onClick={onGetStarted}>Terms of Use</span>
            <span className="hover:text-white transition-colors cursor-pointer" onClick={onGetStarted}>Privacy Guidelines</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
