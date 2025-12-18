
import React from 'react';
import { BatchItem } from '../types';

interface BatchPanelProps {
  items: BatchItem[];
  onRemove: (id: string) => void;
  onClear: () => void;
  onDownloadAll: () => void;
  isProcessing: boolean;
}

const BatchPanel: React.FC<BatchPanelProps> = ({ items, onRemove, onClear, onDownloadAll, isProcessing }) => {
  if (items.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full max-h-[600px]">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
        <div>
          <h3 className="text-sm font-bold text-slate-800">Batch Queue</h3>
          <p className="text-[10px] text-slate-500 font-medium">{items.filter(i => i.status === 'completed').length} / {items.length} Completed</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={onDownloadAll}
            disabled={isProcessing || items.every(i => i.status !== 'completed')}
            className="text-[10px] px-2 py-1 bg-indigo-600 text-white rounded font-bold hover:bg-indigo-700 disabled:opacity-50"
          >
            Download All
          </button>
          <button 
            onClick={onClear}
            disabled={isProcessing}
            className="text-[10px] px-2 py-1 bg-white border border-slate-200 text-slate-600 rounded font-bold hover:bg-slate-50 disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
        {items.map((item) => (
          <div key={item.id} className="group relative flex items-center gap-3 p-2 rounded-xl border border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/30 transition-all">
            <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
              <img src={item.current} alt="Thumbnail" className="w-full h-full object-cover" />
              {item.status === 'processing' && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${
                  item.status === 'completed' ? 'text-emerald-600' : 
                  item.status === 'error' ? 'text-rose-600' : 
                  item.status === 'processing' ? 'text-indigo-600' : 'text-slate-400'
                }`}>
                  {item.status}
                </span>
                {item.status !== 'processing' && !isProcessing && (
                  <button onClick={() => onRemove(item.id)} className="text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </button>
                )}
              </div>
              <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                <div className={`h-full transition-all duration-500 ${
                  item.status === 'completed' ? 'w-full bg-emerald-500' : 
                  item.status === 'processing' ? 'w-1/2 bg-indigo-500 animate-pulse' : 
                  item.status === 'error' ? 'w-full bg-rose-500' : 'w-0'
                }`}></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BatchPanel;
