"use client";

import React, { useState, useRef } from "react";
import { 
  Upload, 
  Database, 
  Clock, 
  Binary, 
  Calendar, 
  Tag, 
  Type, 
  CheckCircle, 
  AlertCircle 
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";
import { parseCSV } from "@/utils/csv-parser";

interface DatasetManagerProps {
  activeDataset: Dataset;
  allDatasets: Dataset[];
  onSelectDataset: (dataset: Dataset) => void;
  onUploadDataset: (newDataset: Dataset) => void;
}

export default function DatasetManager({
  activeDataset,
  allDatasets,
  onSelectDataset,
  onUploadDataset,
}: DatasetManagerProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    setError(null);
    setSuccess(null);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (e.target.files && e.target.files[0]) {
      await processFile(e.target.files[0]);
    }
  };

  const processFile = async (file: File) => {
    if (!file.name.endsWith(".csv")) {
      setError("Please upload a valid CSV file (.csv extension).");
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCSV(text, file.name);
      
      const newDataset: Dataset = {
        ...parsed,
        id: `custom_${Date.now()}`
      };

      onUploadDataset(newDataset);
      setSuccess(`Dataset "${newDataset.name}" parsed and loaded successfully with ${newDataset.data.length} records!`);
      setTimeout(() => setSuccess(null), 5000);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to parse CSV file. Ensure the schema is uniform.");
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "numeric":
        return (
          <span className="flex items-center gap-1.5 text-xs text-sky-400 bg-sky-950/40 px-2 py-0.5 rounded-full border border-sky-800/30">
            <Binary className="w-3.5 h-3.5" />
            Numeric
          </span>
        );
      case "categorical":
        return (
          <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-800/30">
            <Tag className="w-3.5 h-3.5" />
            Category
          </span>
        );
      case "date":
        return (
          <span className="flex items-center gap-1.5 text-xs text-violet-400 bg-violet-950/40 px-2 py-0.5 rounded-full border border-violet-800/30">
            <Calendar className="w-3.5 h-3.5" />
            Date
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 text-xs text-slate-300 bg-slate-800/40 px-2 py-0.5 rounded-full border border-slate-700/30">
            <Type className="w-3.5 h-3.5" />
            String
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="glass-panel p-6 rounded-2xl glow-indigo">
        <h2 className="text-xl font-bold bg-gradient-to-r from-white to-indigo-300 bg-clip-text text-transparent flex items-center gap-2 mb-2">
          <Database className="w-5 h-5 text-indigo-400" />
          Dataset Workspace Manager
        </h2>
        <p className="text-sm text-muted-foreground">
          Toggle active datasets or load external custom databases to begin automated analyses.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: List and Uploader */}
        <div className="lg:col-span-1 space-y-6">
          {/* Dataset Selector */}
          <div className="glass-panel p-5 rounded-2xl space-y-4">
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Available Datasets</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {allDatasets.map((ds) => {
                const isActive = ds.id === activeDataset.id;
                return (
                  <button
                    key={ds.id}
                    onClick={() => onSelectDataset(ds)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all duration-200 ${
                      isActive 
                        ? "bg-violet-950/20 border-violet-500/80 shadow-md glow-purple" 
                        : "bg-white/5 border-white/5 hover:border-white/15"
                    }`}
                  >
                    <div className="font-semibold text-sm text-white flex items-center justify-between">
                      <span className="truncate">{ds.name}</span>
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md font-mono font-normal">
                        {ds.data.length} r
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-1">{ds.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* CSV File Drag & Drop */}
          <div 
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`glass-panel p-6 rounded-2xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center text-center cursor-pointer ${
              dragActive 
                ? "border-violet-500 bg-violet-950/20 scale-[1.02]" 
                : "border-white/10 hover:border-white/20"
            }`}
            onClick={onButtonClick}
          >
            <input 
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".csv"
              onChange={handleChange}
            />
            <div className="p-4 bg-white/5 rounded-full mb-4 group-hover:scale-110 transition-transform">
              <Upload className="w-8 h-8 text-indigo-400" />
            </div>
            <p className="text-sm font-medium text-white mb-1">Drag and drop CSV here</p>
            <p className="text-xs text-muted-foreground mb-4">or click to browse local files</p>
            <div className="text-[10px] bg-white/5 px-2.5 py-1 rounded text-muted-foreground font-mono">
              Supports: UTF-8 standard CSVs
            </div>
          </div>

          {/* Feedback alerts */}
          {error && (
            <div className="bg-rose-950/30 border border-rose-500/30 text-rose-300 p-4 rounded-xl flex items-start gap-3 animate-pulse-glow">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-semibold block mb-0.5">Import Error</span>
                {error}
              </div>
            </div>
          )}

          {success && (
            <div className="bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 p-4 rounded-xl flex items-start gap-3 animate-pulse-glow">
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-semibold block mb-0.5">Import Success</span>
                {success}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Active Dataset Details & Schema Preview */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Dataset Schema Grid */}
          <div className="glass-panel p-6 rounded-2xl space-y-5">
            <div>
              <h3 className="text-base font-semibold text-white mb-1">Automatic Schema Detection</h3>
              <p className="text-xs text-muted-foreground">
                Fields analyzed, parsed, and assigned type definitions for SQL query routing and charts.
              </p>
            </div>
            
            <div className="overflow-x-auto border border-white/5 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-white/5 text-muted-foreground border-b border-white/10">
                    <th className="p-3 font-semibold uppercase tracking-wider">Column Field</th>
                    <th className="p-3 font-semibold uppercase tracking-wider">Detected Type</th>
                    <th className="p-3 font-semibold uppercase tracking-wider">Functional Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {activeDataset.columns.map((col, idx) => (
                    <tr key={idx} className="hover:bg-white/5 transition-colors">
                      <td className="p-3 font-mono font-medium text-white">{col.name}</td>
                      <td className="p-3">{getTypeBadge(col.type)}</td>
                      <td className="p-3 text-muted-foreground">{col.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Version History & Metadata */}
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-violet-400" />
              Dataset Version Logs
            </h3>
            <div className="relative border-l border-white/10 ml-3.5 pl-6 space-y-4 text-xs">
              {activeDataset.versionHistory.map((version, idx) => (
                <div key={idx} className="relative">
                  <span className="absolute -left-[31px] top-1.5 w-2 h-2 rounded-full bg-violet-500 ring-4 ring-background" />
                  <div className="flex items-center gap-2 font-mono font-medium mb-1">
                    <span className="text-white bg-violet-950/40 px-1.5 py-0.5 rounded border border-violet-800/30">
                      {version.version}
                    </span>
                    <span className="text-muted-foreground">{version.date}</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">{version.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
