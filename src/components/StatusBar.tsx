import React from 'react';
import { Layers, Server, Globe, ToggleLeft, ToggleRight, FolderSearch } from 'lucide-react';

interface ServerStatus {
  active: boolean;
  runtime: string;
  port: number;
}

interface StatusBarProps {
  currentFilePath: string;
  serverStatus: ServerStatus;
  designMode: boolean;
  onToggleDesignMode: () => void;
  onOpenSettings: () => void;
  onToggleFileExplorer?: () => void;
  isFileExplorerVisible?: boolean;
  saveStatus?: 'saved' | 'saving' | 'error';
  isDirty?: boolean;
  onSave?: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({ 
  currentFilePath, 
  serverStatus, 
  designMode, 
  onToggleDesignMode,
  onOpenSettings,
  onToggleFileExplorer,
  isFileExplorerVisible = true,
  saveStatus = 'saved',
  isDirty = false,
  onSave
}) => {
  return (
    <footer 
      className="border-t border-white/5 flex items-center justify-between px-4 text-[11px] font-medium text-slate-400 select-none shrink-0 z-50"
      style={{ height: '30px', backgroundColor: '#1e2227' }}
    >
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 overflow-hidden whitespace-nowrap">
          <FolderSearch size={14} className="text-slate-500" />
          <span className="truncate max-w-sm flex items-center gap-1.5">
            {currentFilePath || 'No file selected'}
            {isDirty && <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" title="Unsaved Changes"></span>}
          </span>
          {currentFilePath && (
            <span className={`ml-2 px-1.5 py-0.5 rounded-sm text-[9px] font-bold uppercase transition-all ${
              saveStatus === 'saving' ? 'bg-amber-500/20 text-amber-500 animate-pulse' : 
              saveStatus === 'error' ? 'bg-rose-500/20 text-rose-500' : 
              'bg-emerald-500/20 text-emerald-500 opacity-60'
            }`}>
              {saveStatus}
            </span>
          )}
        </div>

        {isDirty && (
          <button 
            onClick={onSave}
            className="flex items-center gap-1.5 px-2 py-0.5 bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded hover:bg-sky-500/30 transition-all cursor-pointer font-black uppercase tracking-tighter text-[9px]"
          >
            Save Changes
          </button>
        )}
        
        <div className="flex items-center gap-3 border-l border-white/5 pl-4">
          <button 
            onClick={onToggleFileExplorer}
            className={`flex items-center gap-1.5 transition-colors cursor-pointer hover:text-white ${isFileExplorerVisible ? 'text-sky-400' : 'text-slate-500'}`}
          >
            <FolderSearch size={14} />
            <span>Explorer</span>
          </button>
        </div>

        <div className="flex items-center gap-3 border-l border-white/5 pl-4">
          <div className="flex items-center gap-1.5">
            <Server size={14} className={serverStatus.active ? 'text-emerald-400' : 'text-rose-500'} />
            <span className={serverStatus.active ? 'text-emerald-400/80' : 'text-slate-500'}>
              {serverStatus.active ? `Live (${serverStatus.runtime.toUpperCase()})` : 'Offline'}
            </span>
            {serverStatus.active && (
              <span className="text-slate-500 ml-1 opacity-60">
                : {serverStatus.port}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button 
          onClick={onToggleDesignMode}
          className="flex items-center gap-2 hover:text-white transition-colors cursor-pointer group"
        >
          <Layers size={14} className={designMode ? 'text-sky-400' : 'text-slate-500'} />
          <span>Design Mode</span>
          {designMode ? (
            <ToggleRight size={18} className="text-sky-400" />
          ) : (
            <ToggleLeft size={18} className="text-slate-500" />
          )}
        </button>
        
        <div className="flex items-center gap-4 border-l border-white/5 pl-4">
          <button 
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 hover:text-white transition-colors group"
          >
            <Globe size={14} className="text-slate-500 group-hover:text-sky-400 transition-colors" />
            <span>Settings</span>
          </button>
          <span className="opacity-40">|</span>
          <span>UTF-8</span>
        </div>
      </div>
    </footer>
  );
};
