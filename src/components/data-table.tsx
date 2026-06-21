"use client";

import React, { useState, useMemo } from "react";
import { 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  SlidersHorizontal,
  Download
} from "lucide-react";
import { Dataset } from "@/data/sample-datasets";

interface DataTableProps {
  activeDataset: Dataset;
}

export default function DataTable({ activeDataset }: DataTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({});
  const [showColumnConfig, setShowColumnConfig] = useState(false);

  const data = activeDataset.data;
  const columns = activeDataset.columns;

  // Initialize visible columns if not set
  const colsConfig = useMemo(() => {
    const config: Record<string, boolean> = {};
    columns.forEach(col => {
      config[col.name] = visibleColumns[col.name] !== false;
    });
    return config;
  }, [columns, visibleColumns]);

  const toggleColumn = (colName: string) => {
    setVisibleColumns(prev => ({
      ...prev,
      [colName]: prev[colName] === false
    }));
  };

  // Filter Data
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const term = searchTerm.toLowerCase();

    return data.filter(row => {
      return Object.values(row).some(val => 
        val !== null && val !== undefined && String(val).toLowerCase().includes(term)
      );
    });
  }, [data, searchTerm]);

  // Reset pagination on search
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, rowsPerPage]);

  // Paginated Data
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * rowsPerPage;
    return filteredData.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredData, currentPage, rowsPerPage]);

  const totalPages = Math.ceil(filteredData.length / rowsPerPage);

  const exportToCSV = () => {
    if (!data.length) return;
    const headers = columns.map(c => c.name).join(",");
    const rows = data.map(row => 
      columns.map(c => {
        const val = row[c.name];
        if (val === null || val === undefined) return '""';
        const strVal = String(val).replace(/"/g, '""');
        return strVal.includes(",") || strVal.includes("\n") || strVal.includes('"') 
          ? `"${strVal}"` 
          : strVal;
      }).join(",")
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${activeDataset.name.toLowerCase().replace(/\s+/g, "_")}_export.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Search and Config Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-4 rounded-2xl">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input 
            type="text"
            placeholder="Search records..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white/5 border border-white/8 rounded-xl pl-10 pr-4 py-2 text-sm text-white placeholder-muted-foreground focus:outline-none focus:border-violet-500/80 focus:ring-1 focus:ring-violet-500/50"
          />
        </div>

        <div className="flex items-center gap-3">
          {/* Column Toggle Button */}
          <div className="relative">
            <button
              onClick={() => setShowColumnConfig(!showColumnConfig)}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/8 rounded-xl text-sm font-medium text-white hover:bg-white/10 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
              Columns
            </button>
            {showColumnConfig && (
              <div className="absolute right-0 mt-2 w-56 bg-slate-900 border border-white/10 rounded-xl shadow-2xl p-3 z-30 space-y-2">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                  Toggle Columns
                </span>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {columns.map(col => (
                    <label key={col.name} className="flex items-center gap-2.5 text-xs text-slate-300 hover:text-white cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={colsConfig[col.name]}
                        onChange={() => toggleColumn(col.name)}
                        className="rounded text-violet-600 focus:ring-violet-500 bg-white/5 border-white/10"
                      />
                      <span className="truncate">{col.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity glow-indigo"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Main Grid Table */}
      <div className="glass-panel rounded-2xl overflow-hidden border border-white/8">
        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-white/5 text-muted-foreground border-b border-white/8 sticky top-0 z-10">
                {columns.map(col => colsConfig[col.name] && (
                  <th key={col.name} className="p-3.5 font-semibold uppercase tracking-wider font-mono">
                    {col.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {paginatedData.length > 0 ? (
                paginatedData.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/5 transition-colors">
                    {columns.map(col => colsConfig[col.name] && (
                      <td key={col.name} className="p-3.5 font-medium text-white max-w-[200px] truncate">
                        {row[col.name] === null || row[col.name] === undefined 
                          ? <span className="text-rose-400 font-semibold italic">null</span> 
                          : String(row[col.name])}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={columns.length} className="p-8 text-center text-muted-foreground font-medium">
                    No matching records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="bg-black/20 p-4 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2.5">
            <span>Show Rows</span>
            <select
              value={rowsPerPage}
              onChange={(e) => setRowsPerPage(Number(e.target.value))}
              className="bg-white/5 border border-white/8 rounded-lg px-2.5 py-1 text-white font-mono focus:outline-none focus:border-violet-500"
            >
              {[5, 10, 25, 50].map(size => (
                <option key={size} value={size} className="bg-slate-900 text-white">{size}</option>
              ))}
            </select>
            <span className="font-mono">
              | Showing {filteredData.length > 0 ? (currentPage - 1) * rowsPerPage + 1 : 0} - {Math.min(currentPage * rowsPerPage, filteredData.length)} of {filteredData.length} records
            </span>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="p-1.5 rounded-lg bg-white/5 border border-white/8 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-white/5 text-white transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              
              {Array.from({ length: totalPages }).map((_, i) => {
                const pageNum = i + 1;
                const isCurrent = currentPage === pageNum;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-7 h-7 rounded-lg font-mono font-semibold transition-all ${
                      isCurrent 
                        ? "bg-violet-600 text-white shadow-inner" 
                        : "bg-white/5 border border-white/8 text-muted-foreground hover:text-white hover:bg-white/10"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="p-1.5 rounded-lg bg-white/5 border border-white/8 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-white/5 text-white transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
