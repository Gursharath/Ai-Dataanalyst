"use client";

import React, { useState, useEffect } from "react";
import { 
  Settings, 
  Key, 
  Database, 
  Cpu, 
  CheckCircle, 
  Save, 
  Info,
  Server,
  Terminal
} from "lucide-react";

interface SettingsProps {
  groqKey: string;
  setGroqKey: (key: string) => void;
  groqModel: string;
  setGroqModel: (model: string) => void;
  supabaseUrl: string;
  setSupabaseUrl: (url: string) => void;
  supabaseKey: string;
  setSupabaseKey: (key: string) => void;
  serverHasGroqKey?: boolean;
}

export default function WorkspaceSettings({
  groqKey,
  setGroqKey,
  groqModel,
  setGroqModel,
  supabaseUrl,
  setSupabaseUrl,
  supabaseKey,
  setSupabaseKey,
  serverHasGroqKey = false
}: SettingsProps) {
  const [localGroqKey, setLocalGroqKey] = useState(groqKey);
  const [localGroqModel, setLocalGroqModel] = useState(groqModel);
  const [localSubUrl, setLocalSubUrl] = useState(supabaseUrl);
  const [localSubKey, setLocalSubKey] = useState(supabaseKey);
  const [savedStatus, setSavedStatus] = useState(false);

  useEffect(() => {
    setLocalGroqKey(groqKey);
    setLocalGroqModel(groqModel);
    setLocalSubUrl(supabaseUrl);
    setLocalSubKey(supabaseKey);
  }, [groqKey, groqModel, supabaseUrl, supabaseKey]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setGroqKey(localGroqKey);
    setGroqModel(localGroqModel);
    setSupabaseUrl(localSubUrl);
    setSupabaseKey(localSubKey);

    // Save to localStorage
    localStorage.setItem("vantage_groq_key", localGroqKey);
    localStorage.setItem("vantage_groq_model", localGroqModel);
    localStorage.setItem("vantage_supabase_url", localSubUrl);
    localStorage.setItem("vantage_supabase_key", localSubKey);

    setSavedStatus(true);
    setTimeout(() => setSavedStatus(false), 3000);
  };

  const getSystemStatus = () => {
    const modelLabel = groqModel === "llama-3.1-8b-instant" ? "Llama 3.1 8B" : "Llama 3.3 70B";
    const hasKey = (groqKey && groqKey.trim() !== "") || serverHasGroqKey;
    if (hasKey && supabaseUrl) {
      return {
        label: `Integrated Live Cloud Connected (${modelLabel})`,
        style: "bg-emerald-950/40 border border-emerald-800/30 text-emerald-400 glow-emerald",
        desc: `Next.js backend will resolve text-to-SQL queries using Groq ${modelLabel} and sync schemas with Supabase PostgreSQL tables.`
      };
    }
    if (hasKey) {
      return {
        label: `Groq LLM Active (${modelLabel})`,
        style: "bg-indigo-950/40 border border-indigo-800/30 text-indigo-400 glow-indigo",
        desc: `Conversational queries are compiled using Groq with the ${modelLabel} model. Operations run in-browser on local memory.`
      };
    }
    return {
      label: "Standalone Client Simulation (Offline)",
      style: "bg-slate-900/80 border border-white/8 text-slate-300",
      desc: "All SQL engines, charts, and intelligence calculations run 100% locally in your browser. Zero cloud dependencies."
    };
  };

  const status = getSystemStatus();

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-panel p-6 rounded-2xl glow-indigo">
        <h2 className="text-xl font-bold bg-gradient-to-r from-white to-violet-300 bg-clip-text text-transparent flex items-center gap-2 mb-1">
          <Settings className="w-5 h-5 text-violet-400" />
          Workspace Configurations
        </h2>
        <p className="text-xs text-muted-foreground">
          Configure API integrations to swap from browser-sandbox simulations to live database instances.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Connection Status Info */}
        <div className="lg:col-span-1 space-y-6">
          {/* Status Panel */}
          <div className="glass-panel p-5 rounded-2xl space-y-4">
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">System State</h3>
            
            <div className={`p-4 rounded-xl space-y-2.5 ${status.style}`}>
              <div className="flex items-center gap-2 text-xs font-bold uppercase">
                <Cpu className="w-4 h-4 shrink-0" />
                {status.label}
              </div>
              <p className="text-[11px] leading-relaxed opacity-90">
                {status.desc}
              </p>
            </div>

            <div className="border-t border-white/8 pt-4 space-y-2.5 text-xs text-muted-foreground">
              <div className="flex justify-between items-center">
                <span className="flex items-center gap-1.5"><Terminal className="w-3.5 h-3.5 text-slate-400" /> SQL Compiler</span>
                <span className="font-mono text-white text-[10px] bg-white/5 px-2 py-0.5 rounded">AlaSQL 4.0</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="flex items-center gap-1.5"><Server className="w-3.5 h-3.5 text-slate-400" /> Sandbox host</span>
                <span className="font-mono text-white text-[10px] bg-white/5 px-2 py-0.5 rounded">localhost:3000</span>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-2xl border border-white/5 space-y-2 text-xs text-muted-foreground leading-relaxed">
            <Info className="w-4 h-4 text-indigo-400 shrink-0 mb-1" />
            <p>
              <strong>Security Policy:</strong> Keys are persisted exclusively inside your browser's private <code className="text-white bg-slate-800 px-1 rounded">localStorage</code> and never sent to external servers other than direct HTTPS requests to Groq/Supabase APIs.
            </p>
          </div>
        </div>

        {/* Right Column: Credentials Input Form */}
        <div className="lg:col-span-2 glass-panel p-6 rounded-2xl space-y-5">
          <h3 className="text-sm font-semibold text-white flex items-center gap-1.5 border-b border-white/8 pb-2">
            <Key className="w-4 h-4 text-violet-400" />
            API Keys & Cloud Connectors
          </h3>

          <form onSubmit={handleSave} className="space-y-5">
            {/* Groq LLM config */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block flex items-center justify-between">
                <span>Groq API Key</span>
                {serverHasGroqKey && (
                  <span className="text-[10px] font-semibold text-emerald-400 normal-case bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-md">
                    Server Key Active
                  </span>
                )}
              </label>
              <input 
                type="password"
                placeholder={serverHasGroqKey ? "Using server-side GROQ_API_KEY environment variable" : "gsk_xxxxxxxxxxxxxxxxxxxxxxxx"}
                value={localGroqKey}
                onChange={(e) => setLocalGroqKey(e.target.value)}
                className="w-full bg-white/5 border border-white/8 rounded-xl px-4 py-2.5 text-xs text-white placeholder-muted-foreground focus:outline-none focus:border-violet-500"
              />
              <span className="text-[10px] text-muted-foreground block">
                {serverHasGroqKey 
                  ? "A default key is configured on the server. You can input your own key here to override it." 
                  : "Enables natural language queries to be dynamically compiled to SQL using Llama 3 models."
                }
              </span>
            </div>

            {/* Groq Model Selection */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                Preferred Groq Model
              </label>
              <select 
                value={localGroqModel}
                onChange={(e) => setLocalGroqModel(e.target.value)}
                className="w-full bg-white/5 border border-white/8 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-violet-500"
              >
                <option value="llama-3.3-70b-versatile" className="bg-slate-900 text-white">Llama 3.3 70B Versatile (Recommended - High Reasoning)</option>
                <option value="llama-3.1-8b-instant" className="bg-slate-900 text-white">Llama 3.1 8B Instant (Fast / High Rate Limit)</option>
              </select>
              <span className="text-[10px] text-muted-foreground block">
                If the preferred model is rate limited, Vantage will automatically fall back to another model to ensure uninterrupted analysis.
              </span>
            </div>

            {/* Supabase URL config */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                Supabase Project URL
              </label>
              <input 
                type="text"
                placeholder="https://your-project-id.supabase.co"
                value={localSubUrl}
                onChange={(e) => setLocalSubUrl(e.target.value)}
                className="w-full bg-white/5 border border-white/8 rounded-xl px-4 py-2.5 text-xs text-white placeholder-muted-foreground focus:outline-none focus:border-violet-500"
              />
            </div>

            {/* Supabase API Key config */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                Supabase Anon/Service Key
              </label>
              <input 
                type="password"
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                value={localSubKey}
                onChange={(e) => setLocalSubKey(e.target.value)}
                className="w-full bg-white/5 border border-white/8 rounded-xl px-4 py-2.5 text-xs text-white placeholder-muted-foreground focus:outline-none focus:border-violet-500"
              />
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-4 pt-2">
              <button
                type="submit"
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold rounded-xl text-xs hover:opacity-90 transition-opacity glow-indigo"
              >
                <Save className="w-4 h-4" />
                Save Connection Details
              </button>

              {savedStatus && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold animate-pulse-glow">
                  <CheckCircle className="w-4 h-4" />
                  Configurations Saved Successfully!
                </div>
              )}
            </div>
          </form>
        </div>

      </div>
    </div>
  );
}
