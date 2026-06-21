"use client";

import React, { useState, useEffect } from "react";
import { preloadedDatasets, Dataset } from "@/data/sample-datasets";
import Sidebar from "@/components/sidebar";
import Dashboard from "@/components/dashboard";
import DataTable from "@/components/data-table";
import AIChat from "@/components/ai-chat";
import Forecasting from "@/components/forecasting";
import AnomalyDetection from "@/components/anomaly-detection";
import DataCleaner from "@/components/data-cleaner";
import ReportGenerator from "@/components/report-generator";
import WorkspaceSettings from "@/components/settings";
import DatasetManager from "@/components/dataset-manager";
import InsightsFeed from "@/components/insights-feed";
import LandingPage from "@/components/landing-page";
import DataProfiler from "@/components/data-profiler"; // HMR refresh
import { Database, HelpCircle, HardDrive } from "lucide-react";

export default function Home() {
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [allDatasets, setAllDatasets] = useState<Dataset[]>(preloadedDatasets);
  const [activeDataset, setActiveDataset] = useState<Dataset>(preloadedDatasets[0]);

  // Settings Credentials State
  const [groqKey, setGroqKey] = useState("");
  const [groqModel, setGroqModel] = useState("llama-3.3-70b-versatile");
  const [supabaseUrl, setSupabaseUrl] = useState("");
  const [supabaseKey, setSupabaseKey] = useState("");
  const [prefilledQuestion, setPrefilledQuestion] = useState("");
  const [serverHasGroqKey, setServerHasGroqKey] = useState(false);

  const handleAskAI = (question: string) => {
    setPrefilledQuestion(question);
    setActiveTab("chat");
  };

  // Load saved credentials on client mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      setGroqKey(localStorage.getItem("vantage_groq_key") || "");
      setGroqModel(localStorage.getItem("vantage_groq_model") || "llama-3.3-70b-versatile");
      setSupabaseUrl(localStorage.getItem("vantage_supabase_url") || "");
      setSupabaseKey(localStorage.getItem("vantage_supabase_key") || "");

      // Check if server has a Groq key configured in environment variables
      fetch("/api/groq")
        .then((res) => res.json())
        .then((data) => {
          if (data.hasGroqKey) {
            setServerHasGroqKey(true);
          }
        })
        .catch((err) => console.error("Failed to check server Groq configuration:", err));
    }
  }, []);

  // Handler to switch active dataset
  const handleSelectDataset = (dataset: Dataset) => {
    setActiveDataset(dataset);
  };

  // Handler for custom CSV upload
  const handleUploadDataset = (newDataset: Dataset) => {
    setAllDatasets((prev) => [newDataset, ...prev]);
    setActiveDataset(newDataset);
  };

  // Handler to update active dataset (e.g. after cleaning)
  const handleUpdateDataset = (updatedDataset: Dataset) => {
    setAllDatasets((prev) => 
      prev.map((ds) => (ds.id === updatedDataset.id ? updatedDataset : ds))
    );
    setActiveDataset(updatedDataset);
  };

  // Switch content panel based on state
  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <Dashboard activeDataset={activeDataset} />;
      case "insights":
        return <InsightsFeed activeDataset={activeDataset} onAskAI={handleAskAI} />;
      case "profiler":
        return <DataProfiler activeDataset={activeDataset} />;
      case "datatable":
        return <DataTable activeDataset={activeDataset} />;
      case "chat":
        return (
          <AIChat 
            activeDataset={activeDataset} 
            groqKey={groqKey} 
            groqModel={groqModel} 
            serverHasGroqKey={serverHasGroqKey}
            prefilledQuestion={prefilledQuestion}
            clearPrefilledQuestion={() => setPrefilledQuestion("")}
          />
        );
      case "forecasting":
        return <Forecasting activeDataset={activeDataset} />;
      case "anomalies":
        return <AnomalyDetection activeDataset={activeDataset} />;
      case "cleaner":
        return (
          <DataCleaner 
            activeDataset={activeDataset} 
            onUpdateDataset={handleUpdateDataset} 
          />
        );
      case "report":
        return <ReportGenerator activeDataset={activeDataset} />;
      case "settings":
        return (
          <div className="space-y-8 animate-fade-in">
            <DatasetManager
              activeDataset={activeDataset}
              allDatasets={allDatasets}
              onSelectDataset={handleSelectDataset}
              onUploadDataset={handleUploadDataset}
            />
            <WorkspaceSettings
              groqKey={groqKey}
              setGroqKey={setGroqKey}
              groqModel={groqModel}
              setGroqModel={setGroqModel}
              supabaseUrl={supabaseUrl}
              setSupabaseUrl={setSupabaseUrl}
              supabaseKey={supabaseKey}
              setSupabaseKey={setSupabaseKey}
              serverHasGroqKey={serverHasGroqKey}
            />
          </div>
        );
      default:
        return <Dashboard activeDataset={activeDataset} />;
    }
  };

  if (showLanding) {
    return <LandingPage onGetStarted={() => setShowLanding(false)} />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100 font-sans">
      {/* Navigation Sidebar */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        activeDataset={activeDataset}
        allDatasets={allDatasets}
      />

      {/* Main Analysis Workspace */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Decorative ambient gradients */}
        <div className="absolute top-[-10%] left-[20%] w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[10%] w-[400px] h-[400px] bg-fuchsia-600/10 rounded-full blur-[100px] pointer-events-none" />

        {/* Global Workspace Header */}
        <header className="h-16 border-b border-white/8 bg-slate-900/60 backdrop-blur-md px-8 flex items-center justify-between z-10 no-print">
          <div>
            <span className="text-[10px] font-bold text-violet-400 uppercase tracking-widest block font-mono">
              Module Segment
            </span>
            <h2 className="text-sm font-semibold capitalize text-white">
              {activeTab === "datatable" ? "Data Preview Grid" : 
               activeTab === "cleaner" ? "Data Cleaning Assistant" : 
               activeTab === "profiler" ? "Advanced Data Profiler" : 
               `${activeTab} interface`}
            </h2>
          </div>

          {/* Quick Dataset Selector */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase hidden md:inline">
                Swap Database
              </span>
              <div className="relative">
                <select
                  value={activeDataset.id}
                  onChange={(e) => {
                    const ds = allDatasets.find(d => d.id === e.target.value);
                    if (ds) handleSelectDataset(ds);
                  }}
                  className="bg-white/5 border border-white/8 hover:bg-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500 font-medium transition-colors"
                >
                  {allDatasets.map((ds) => (
                    <option key={ds.id} value={ds.id} className="bg-slate-900 text-white">
                      {ds.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Upload shortcut */}
            <button
              onClick={() => setActiveTab("settings")}
              className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white bg-white/5 border border-white/8 px-3 py-1.5 rounded-xl transition-colors"
            >
              <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
              Upload Manager
            </button>
          </div>
        </header>

        {/* Sub-interface View Area */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 relative z-0">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}
