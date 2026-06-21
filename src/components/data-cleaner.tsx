"use client";

import React, { useState, useMemo } from "react";
import { 
  Sparkles, 
  Trash2, 
  RefreshCw, 
  CheckCircle, 
  AlertCircle,
  FileCheck,
  Zap,
  AlignLeft,
  ArrowRight
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";
import confetti from "canvas-confetti";

interface DataCleanerProps {
  activeDataset: Dataset;
  onUpdateDataset: (updatedDataset: Dataset) => void;
}

export default function DataCleaner({ activeDataset, onUpdateDataset }: DataCleanerProps) {
  const [cleaning, setCleaning] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const data = activeDataset.data;
  const columns = activeDataset.columns;

  // 1. Diagnostics calculations
  const diagnostics = useMemo(() => {
    let missingValues = 0;
    let duplicateRows = 0;
    let untrimmedStrings = 0;

    // Detect duplicates
    const seenRows = new Set<string>();
    data.forEach(row => {
      const stringified = JSON.stringify(row);
      if (seenRows.has(stringified)) {
        duplicateRows++;
      } else {
        seenRows.add(stringified);
      }
    });

    // Detect nulls and untrimmed strings
    data.forEach(row => {
      columns.forEach(col => {
        const val = row[col.name];
        if (val === null || val === undefined || val === "") {
          missingValues++;
        } else if (typeof val === "string") {
          if (val.trim() !== val) {
            untrimmedStrings++;
          }
        }
      });
    });

    return { missingValues, duplicateRows, untrimmedStrings };
  }, [data, columns]);

  const triggerConfetti = () => {
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.7 },
      colors: ["#8b5cf6", "#d946ef", "#10b981"]
    });
  };

  const getNextVersion = (currentVer: string) => {
    try {
      const num = parseFloat(currentVer.replace(/[^\d.]/g, ""));
      if (isNaN(num)) return "v1.1";
      return `v${(num + 0.1).toFixed(1)}`;
    } catch {
      return "v1.1";
    }
  };

  // 2. Action: Drop Duplicates
  const handleDropDuplicates = () => {
    setCleaning("dedup");
    setTimeout(() => {
      const seen = new Set<string>();
      const uniqueData = data.filter(row => {
        const str = JSON.stringify(row);
        if (seen.has(str)) return false;
        seen.add(str);
        return true;
      });

      const currentVer = activeDataset.versionHistory[activeDataset.versionHistory.length - 1]?.version || "v1.0";
      const nextVer = getNextVersion(currentVer);

      const updatedDataset: Dataset = {
        ...activeDataset,
        data: uniqueData,
        versionHistory: [
          ...activeDataset.versionHistory,
          {
            version: nextVer,
            date: new Date().toISOString().split("T")[0],
            description: `Deduplication: Removed ${diagnostics.duplicateRows} duplicate transaction logs.`
          }
        ]
      };

      onUpdateDataset(updatedDataset);
      setCleaning(null);
      setFeedback(`Success! Removed ${diagnostics.duplicateRows} duplicate records.`);
      triggerConfetti();
      setTimeout(() => setFeedback(null), 4000);
    }, 600);
  };

  // 3. Action: Impute Missing Values
  const handleImputeMissing = () => {
    setCleaning("impute");
    setTimeout(() => {
      // Find numeric columns and compute mean/median for default substitution
      const numericMeans: Record<string, number> = {};
      columns.forEach(col => {
        if (col.type === "numeric") {
          const vals = data.map(r => Number(r[col.name])).filter(v => !isNaN(v) && v !== null);
          const mean = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
          numericMeans[col.name] = Math.round(mean * 10) / 10;
        }
      });

      const imputedData = data.map(row => {
        const newRow = { ...row };
        columns.forEach(col => {
          if (newRow[col.name] === null || newRow[col.name] === undefined || newRow[col.name] === "") {
            if (col.type === "numeric") {
              newRow[col.name] = numericMeans[col.name] || 0;
            } else if (col.type === "date") {
              newRow[col.name] = new Date().toISOString().split("T")[0]; // default to today
            } else {
              newRow[col.name] = "Standard-N/A";
            }
          }
        });
        return newRow;
      });

      const currentVer = activeDataset.versionHistory[activeDataset.versionHistory.length - 1]?.version || "v1.0";
      const nextVer = getNextVersion(currentVer);

      const updatedDataset: Dataset = {
        ...activeDataset,
        data: imputedData,
        versionHistory: [
          ...activeDataset.versionHistory,
          {
            version: nextVer,
            date: new Date().toISOString().split("T")[0],
            description: `Imputed ${diagnostics.missingValues} null cells using column aggregation averages.`
          }
        ]
      };

      onUpdateDataset(updatedDataset);
      setCleaning(null);
      setFeedback(`Success! Imputed ${diagnostics.missingValues} missing values.`);
      triggerConfetti();
      setTimeout(() => setFeedback(null), 4000);
    }, 600);
  };

  // 4. Action: Trim Whitespace
  const handleTrimWhitespace = () => {
    setCleaning("trim");
    setTimeout(() => {
      const trimmedData = data.map(row => {
        const newRow = { ...row };
        columns.forEach(col => {
          if (typeof newRow[col.name] === "string") {
            newRow[col.name] = newRow[col.name].trim();
          }
        });
        return newRow;
      });

      const currentVer = activeDataset.versionHistory[activeDataset.versionHistory.length - 1]?.version || "v1.0";
      const nextVer = getNextVersion(currentVer);

      const updatedDataset: Dataset = {
        ...activeDataset,
        data: trimmedData,
        versionHistory: [
          ...activeDataset.versionHistory,
          {
            version: nextVer,
            date: new Date().toISOString().split("T")[0],
            description: `Whitespace optimization: Trimmed paddings across ${diagnostics.untrimmedStrings} text fields.`
          }
        ]
      };

      onUpdateDataset(updatedDataset);
      setCleaning(null);
      setFeedback("Success! Cleaned trailing whitespace paddings.");
      triggerConfetti();
      setTimeout(() => setFeedback(null), 4000);
    }, 600);
  };

  const hasIssues = diagnostics.missingValues > 0 || diagnostics.duplicateRows > 0 || diagnostics.untrimmedStrings > 0;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-panel p-6 rounded-2xl glow-purple flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-white to-violet-300 bg-clip-text text-transparent flex items-center gap-2 mb-1">
            <Sparkles className="w-5 h-5 text-violet-400" />
            AI Data Cleaning Assistant
          </h2>
          <p className="text-xs text-muted-foreground">
            Audit database integrity. Detect and correct null indices, duplicated logs, and whitespace bloating.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 p-4 rounded-xl flex items-center gap-3 animate-pulse-glow">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Diagnostics Results Panel */}
        <div className="lg:col-span-1 glass-panel p-6 rounded-2xl space-y-5 h-fit">
          <h3 className="text-sm font-semibold text-white flex items-center gap-1.5 border-b border-white/8 pb-2">
            <Zap className="w-4 h-4 text-violet-400" />
            Database Diagnostic
          </h3>

          <div className="space-y-4 text-xs">
            {/* Missing Values Diagnostic */}
            <div className="flex items-center justify-between p-3 bg-white/5 border border-white/5 rounded-xl">
              <div>
                <span className="block font-semibold text-white">Missing Values</span>
                <span className="text-[10px] text-muted-foreground">Empty or null cells</span>
              </div>
              <span className={`font-mono text-sm font-bold px-2 py-0.5 rounded ${
                diagnostics.missingValues > 0 ? "bg-rose-950/30 border border-rose-800/30 text-rose-400" : "bg-emerald-950/30 border border-emerald-800/30 text-emerald-400"
              }`}>
                {diagnostics.missingValues}
              </span>
            </div>

            {/* Duplicate Rows Diagnostic */}
            <div className="flex items-center justify-between p-3 bg-white/5 border border-white/5 rounded-xl">
              <div>
                <span className="block font-semibold text-white">Duplicate Records</span>
                <span className="text-[10px] text-muted-foreground">Redundant lines</span>
              </div>
              <span className={`font-mono text-sm font-bold px-2 py-0.5 rounded ${
                diagnostics.duplicateRows > 0 ? "bg-amber-950/30 border border-amber-800/30 text-amber-400" : "bg-emerald-950/30 border border-emerald-800/30 text-emerald-400"
              }`}>
                {diagnostics.duplicateRows}
              </span>
            </div>

            {/* String Padding Diagnostic */}
            <div className="flex items-center justify-between p-3 bg-white/5 border border-white/5 rounded-xl">
              <div>
                <span className="block font-semibold text-white">Whitespace Bloat</span>
                <span className="text-[10px] text-muted-foreground">Spaces before/after values</span>
              </div>
              <span className={`font-mono text-sm font-bold px-2 py-0.5 rounded ${
                diagnostics.untrimmedStrings > 0 ? "bg-sky-950/30 border border-sky-800/30 text-sky-400" : "bg-emerald-950/30 border border-emerald-800/30 text-emerald-400"
              }`}>
                {diagnostics.untrimmedStrings}
              </span>
            </div>
          </div>

          <div className="bg-violet-950/20 p-3 rounded-xl border border-violet-800/30 text-[11px] text-slate-300 leading-relaxed">
            Fixing diagnostics creates a cloned dataset version, updating charts and tables automatically.
          </div>
        </div>

        {/* Cleaning Action Board */}
        <div className="lg:col-span-2 glass-panel p-6 rounded-2xl space-y-5">
          <h3 className="text-sm font-semibold text-white flex items-center gap-1.5 border-b border-white/8 pb-2">
            <FileCheck className="w-4 h-4 text-emerald-400" />
            Suggested Cleaning Recipes
          </h3>

          {!hasIssues ? (
            <div className="p-8 text-center text-xs text-muted-foreground border border-dashed border-white/10 rounded-xl space-y-2 py-12">
              <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="font-semibold text-white">Database is pristine!</p>
              <p>No formatting, missing values, or duplication warnings active.</p>
            </div>
          ) : (
            <div className="space-y-4">
              
              {/* Impute missing values box */}
              {diagnostics.missingValues > 0 && (
                <div className="p-4 bg-white/5 border border-white/5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="font-semibold text-xs text-white flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-violet-400" />
                      Impute Empty Data Cells
                    </span>
                    <p className="text-xs text-muted-foreground leading-normal">
                      Automatically detects {diagnostics.missingValues} null indices. Substitution replaces numeric nulls with mean values and string nulls with 'Standard-N/A'.
                    </p>
                  </div>
                  <button
                    onClick={handleImputeMissing}
                    disabled={cleaning !== null}
                    className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:opacity-90 transition-opacity text-white rounded-xl text-xs font-semibold shrink-0"
                  >
                    {cleaning === "impute" ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      "Impute Nulls"
                    )}
                  </button>
                </div>
              )}

              {/* Duplicate removal box */}
              {diagnostics.duplicateRows > 0 && (
                <div className="p-4 bg-white/5 border border-white/5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="font-semibold text-xs text-white flex items-center gap-1.5">
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                      Deduct Duplicate Records
                    </span>
                    <p className="text-xs text-muted-foreground leading-normal">
                      Removes {diagnostics.duplicateRows} identical logged lines. Maintains the original transaction row index to prevent indexing offsets.
                    </p>
                  </div>
                  <button
                    onClick={handleDropDuplicates}
                    disabled={cleaning !== null}
                    className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:opacity-90 transition-opacity text-white rounded-xl text-xs font-semibold shrink-0"
                  >
                    {cleaning === "dedup" ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      "Drop Duplicates"
                    )}
                  </button>
                </div>
              )}

              {/* Trim whitespace box */}
              {diagnostics.untrimmedStrings > 0 && (
                <div className="p-4 bg-white/5 border border-white/5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="font-semibold text-xs text-white flex items-center gap-1.5">
                      <AlignLeft className="w-3.5 h-3.5 text-sky-400" />
                      Trim Trailing Whitespace
                    </span>
                    <p className="text-xs text-muted-foreground leading-normal">
                      Optimizes string indexes for search. Trims leading and trailing spaces across {diagnostics.untrimmedStrings} fields.
                    </p>
                  </div>
                  <button
                    onClick={handleTrimWhitespace}
                    disabled={cleaning !== null}
                    className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:opacity-90 transition-opacity text-white rounded-xl text-xs font-semibold shrink-0"
                  >
                    {cleaning === "trim" ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      "Trim Whitespace"
                    )}
                  </button>
                </div>
              )}

            </div>
          )}
        </div>
      </div>
    </div>
  );
}
