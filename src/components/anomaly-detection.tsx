"use client";

import React, { useMemo } from "react";
import { 
  AlertTriangle, 
  CheckCircle, 
  HelpCircle, 
  Info,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  TrendingDown
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";

interface AnomalyDetectionProps {
  activeDataset: Dataset;
}

interface Anomaly {
  id: string;
  type: string;
  field: string;
  value: any;
  rowIdx: number;
  rowIdentifier: string;
  severity: "critical" | "warning" | "notice";
  description: string;
  recommendation: string;
}

export default function AnomalyDetection({ activeDataset }: AnomalyDetectionProps) {
  const data = activeDataset.data;
  const columns = activeDataset.columns;

  const anomalies = useMemo(() => {
    const list: Anomaly[] = [];
    if (!data.length) return list;

    // Helper: Find a name field to identify rows
    const nameCol = columns.find(c => ["orderid", "customerid", "sku", "name", "itemname"].includes(c.name.toLowerCase()))?.name || columns[0].name;

    // 1. Check for Duplicate Records
    const seenRows = new Set<string>();
    data.forEach((row, idx) => {
      const stringified = JSON.stringify(row);
      if (seenRows.has(stringified)) {
        list.push({
          id: `dup_${idx}`,
          type: "Duplicate Record",
          field: "All Columns",
          value: `Row Index: ${idx}`,
          rowIdx: idx,
          rowIdentifier: String(row[nameCol] || idx),
          severity: "warning",
          description: "This transaction/record contains identical fields to another row in the database, implying a duplicate logging error.",
          recommendation: "Run Data Cleaning Assistant to drop duplicates."
        });
      } else {
        seenRows.add(stringified);
      }
    });

    // 2. Check Z-Score Outliers on Numeric Columns
    const numericCols = columns.filter(c => c.type === "numeric");
    numericCols.forEach(col => {
      // Calculate mean
      const vals = data.map(r => Number(r[col.name])).filter(v => !isNaN(v) && v !== null);
      if (vals.length < 3) return;

      const mean = vals.reduce((acc, v) => acc + v, 0) / vals.length;
      
      // Calculate std deviation
      const sqDiffSum = vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0);
      const stdDev = Math.sqrt(sqDiffSum / (vals.length - 1 || 1));

      if (stdDev === 0) return;

      // Scan rows for z-score > 2.0
      data.forEach((row, idx) => {
        const val = Number(row[col.name]);
        if (isNaN(val) || val === null) return;

        const zScore = (val - mean) / stdDev;
        if (Math.abs(zScore) > 2.2) {
          const absZ = Math.abs(zScore).toFixed(2);
          const direction = zScore > 0 ? "elevated" : "depressed";
          
          list.push({
            id: `z_${col.name}_${idx}`,
            type: "Statistical Outlier (Z-Score)",
            field: col.name,
            value: val.toLocaleString(),
            rowIdx: idx,
            rowIdentifier: String(row[nameCol] || idx),
            severity: Math.abs(zScore) > 3.0 ? "critical" : "warning",
            description: `Field '${col.name}' is highly ${direction} with a Z-score of ${zScore > 0 ? "+" : ""}${absZ}. This is statistical deviation.`,
            recommendation: "Review the original entry source. Outliers can represent reporting typos or extreme transactions."
          });
        }
      });
    });

    // 3. Domain Specific Heuristic Rules
    data.forEach((row, idx) => {
      // Rule 3A: Negative Profit (Sales records)
      if (row.Profit !== undefined && Number(row.Profit) < 0) {
        list.push({
          id: `neg_prof_${idx}`,
          type: "Margin Erosion",
          field: "Profit",
          value: `$${row.Profit}`,
          rowIdx: idx,
          rowIdentifier: String(row[nameCol] || idx),
          severity: "critical",
          description: `Transaction yielded a negative profit of $${Math.abs(row.Profit)}. Net margins are negative.`,
          recommendation: "Review applied discount rates or cost configurations for this product SKU."
        });
      }

      // Rule 3B: Churn threats (Customer records)
      if (row.SupportTickets !== undefined && Number(row.SupportTickets) >= 6 && row.Churn === "No") {
        list.push({
          id: `churn_threat_${idx}`,
          type: "Escalation Threat",
          field: "SupportTickets",
          value: `${row.SupportTickets} tickets`,
          rowIdx: idx,
          rowIdentifier: String(row[nameCol] || idx),
          severity: "critical",
          description: `Customer has logged ${row.SupportTickets} support tickets and remains active but presents a severe risk of churn.`,
          recommendation: "Flag for immediate Customer Success follow-up. Provide priority support resolution."
        });
      }

      // Rule 3C: Elevated defect rates (Inventory records)
      if (row.DefectRate !== undefined && Number(row.DefectRate) > 3.0) {
        list.push({
          id: `defect_spike_${idx}`,
          type: "Quality Control Issue",
          field: "DefectRate",
          value: `${row.DefectRate}%`,
          rowIdx: idx,
          rowIdentifier: String(row[nameCol] || idx),
          severity: "warning",
          description: `Product shipments from supplier show a ${row.DefectRate}% defect rate, which is higher than the 1.5% quality baseline.`,
          recommendation: "Flag supplier contract for renegotiation or quality audit check."
        });
      }

      // Rule 3D: Missing required charges (Customer charges null)
      if (row.MonthlyCharges !== undefined && row.TotalCharges === null) {
        list.push({
          id: `null_charge_${idx}`,
          type: "Data Incomplete",
          field: "TotalCharges",
          value: "null",
          rowIdx: idx,
          rowIdentifier: String(row[nameCol] || idx),
          severity: "notice",
          description: "The Customer account possesses monthly bills but the total cumulative charge column is blank.",
          recommendation: "Run Data Cleaning Assistant to automatically recalculate and populate the cumulative charge."
        });
      }
    });

    return list;
  }, [data, columns]);

  // Split by severity
  const criticalCount = anomalies.filter(a => a.severity === "critical").length;
  const warningCount = anomalies.filter(a => a.severity === "warning").length;
  const noticeCount = anomalies.filter(a => a.severity === "notice").length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-panel p-6 rounded-2xl glow-rose flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold bg-gradient-to-r from-white to-rose-300 bg-clip-text text-transparent flex items-center gap-2 mb-1">
            <ShieldAlert className="w-5 h-5 text-rose-500 animate-pulse" />
            Automated Anomaly Scan
          </h2>
          <p className="text-xs text-muted-foreground">
            Statistical scanning engine identifies outliers, duplicate values, and operational rule violations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[10px] text-rose-400 bg-rose-950/40 border border-rose-800/30 px-3 py-1.5 rounded-xl font-mono">
            {criticalCount} Critical
          </span>
          <span className="text-[10px] text-amber-400 bg-amber-950/40 border border-amber-800/30 px-3 py-1.5 rounded-xl font-mono">
            {warningCount} Warnings
          </span>
        </div>
      </div>

      {anomalies.length === 0 ? (
        <div className="glass-panel p-12 rounded-2xl flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-4">
          <div className="p-4 bg-emerald-950/20 rounded-full border border-emerald-500/20 glow-emerald">
            <ShieldCheck className="w-10 h-10 text-emerald-400" />
          </div>
          <h3 className="text-base font-semibold text-white">Database Healthy</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            No statistical outliers (Z-score &gt; 2.2), duplicate logs, or quality anomalies detected in 
            <span className="font-semibold text-indigo-300"> {activeDataset.name}</span>.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="glass-panel p-5 rounded-2xl border-l-4 border-rose-500 bg-rose-950/10 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase">Critical Violations</span>
                <h3 className="text-2xl font-extrabold text-white mt-1">{criticalCount}</h3>
              </div>
              <AlertTriangle className="w-8 h-8 text-rose-500/40" />
            </div>
            <div className="glass-panel p-5 rounded-2xl border-l-4 border-amber-500 bg-amber-950/10 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase">Warning Anomalies</span>
                <h3 className="text-2xl font-extrabold text-white mt-1">{warningCount}</h3>
              </div>
              <AlertTriangle className="w-8 h-8 text-amber-500/40" />
            </div>
            <div className="glass-panel p-5 rounded-2xl border-l-4 border-sky-500 bg-sky-950/10 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase">Notice Indicators</span>
                <h3 className="text-2xl font-extrabold text-white mt-1">{noticeCount}</h3>
              </div>
              <Info className="w-8 h-8 text-sky-500/40" />
            </div>
          </div>

          {/* Anomalies List */}
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <h3 className="text-sm font-semibold text-white">Scanned Anomalies ({anomalies.length})</h3>
            <div className="space-y-3.5 max-h-[450px] overflow-y-auto pr-1.5">
              {anomalies.map((anomaly) => (
                <div 
                  key={anomaly.id}
                  className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-200 hover:scale-[1.01] ${
                    anomaly.severity === "critical"
                      ? "bg-rose-950/10 border-rose-500/20 hover:border-rose-500/40"
                      : anomaly.severity === "warning"
                      ? "bg-amber-950/10 border-amber-500/20 hover:border-amber-500/40"
                      : "bg-sky-950/10 border-sky-500/20 hover:border-sky-500/40"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                        anomaly.severity === "critical"
                          ? "bg-rose-500 text-white"
                          : anomaly.severity === "warning"
                          ? "bg-amber-500 text-black"
                          : "bg-sky-500 text-white"
                      }`}>
                        {anomaly.severity}
                      </span>
                      <span className="font-semibold text-xs text-white">{anomaly.type}</span>
                      <span className="text-muted-foreground text-[10px] font-mono">
                        ({anomaly.rowIdentifier})
                      </span>
                    </div>
                    
                    <p className="text-xs text-slate-300 leading-normal">
                      {anomaly.description}
                    </p>

                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground pt-1.5">
                      <span className="font-mono">Field:</span>
                      <span className="text-slate-300 bg-white/5 border border-white/5 px-1.5 py-0.5 rounded font-mono">
                        {anomaly.field}
                      </span>
                      <span className="font-mono">Val:</span>
                      <span className="text-rose-400 font-mono font-semibold">
                        {anomaly.value}
                      </span>
                    </div>
                  </div>

                  {/* Recommendation Card */}
                  <div className="md:w-72 bg-black/30 p-3 rounded-lg border border-white/5 shrink-0 text-[11px] space-y-1">
                    <span className="text-indigo-400 font-semibold flex items-center gap-1">
                      <ArrowRight className="w-3.5 h-3.5" />
                      Suggested Action
                    </span>
                    <p className="text-slate-300 leading-normal">
                      {anomaly.recommendation}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
