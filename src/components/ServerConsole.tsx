import React, { useState, useEffect, useRef } from 'react';
import { Terminal, ChevronUp, ChevronDown, Trash2 } from 'lucide-react';

interface ServerConsoleProps {
  logs: string[];
  onClear: () => void;
}

export const ServerConsole: React.FC<ServerConsoleProps> = ({ logs, onClear }) => {
  const [isOpen, setIsOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className={`fixed bottom-8 left-0 right-0 bg-slate-900 border-t border-white/10 transition-all duration-300 z-40 ${isOpen ? 'h-48' : 'h-0'}`}>
      {/* Tab/Toggle */}
      <div 
        className="absolute -top-7 left-4 bg-slate-900 border-t border-x border-white/10 px-3 py-1 rounded-t-md flex items-center gap-2 cursor-pointer hover:bg-slate-800 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Terminal size={14} className="text-sky-400" />
        <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">Server Logs</span>
        {isOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </div>

      {/* Toolbar */}
      {isOpen && (
        <div className="absolute top-2 right-4 flex items-center gap-2 z-50">
          <button 
            onClick={onClear}
            className="p-1 hover:bg-white/5 rounded text-slate-500 hover:text-white transition-colors"
            title="Clear Logs"
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}

      {/* Log Content */}
      <div 
        ref={scrollRef}
        className="h-full overflow-auto p-4 font-mono text-[11px] leading-relaxed text-slate-300 selection:bg-sky-500/30"
      >
        {logs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-600 italic">
            No active logs. Start a server to see output.
          </div>
        ) : (
          logs.map((log, i) => {
            const isError = log.includes('ERROR:');
            return (
              <div key={i} className={`mb-1 ${isError ? 'text-rose-400' : ''}`}>
                <span className="opacity-30 mr-2 flex-shrink-0">[{i + 1}]</span>
                <span>{log}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
