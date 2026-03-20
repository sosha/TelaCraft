import React, { useState } from 'react';
import { 
  FileText, 
  Folder, 
  ChevronRight, 
  ChevronDown, 
  FileCode,
  Globe
} from 'lucide-react';

interface FileNode {
  name: string;
  path: string;
  is_dir: string; // From Rust as string
}

interface FileExplorerProps {
  files: FileNode[];
  onFileClick: (path: string) => void;
  onOpenFile?: () => void;
  currentPath?: string;
}

export const FileExplorer: React.FC<FileExplorerProps> = ({ files, onFileClick, onOpenFile, currentPath }) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ 'src': true });

  const toggleFolder = (path: string) => {
    setExpanded(prev => ({ ...prev, [path]: !prev[path] }));
  };

  const getIcon = (name: string, isDir: boolean) => {
    if (isDir) return <Folder size={14} className="text-sky-400 fill-sky-400/20" />;
    if (name.endsWith('.tsx') || name.endsWith('.ts')) return <FileCode size={14} className="text-sky-500" />;
    if (name.endsWith('.html')) return <Globe size={14} className="text-orange-500" />;
    if (name.endsWith('.php')) return <FileCode size={14} className="text-indigo-400" />;
    return <FileText size={14} className="text-slate-400" />;
  };

  // Simple flat-to-tree helper or just render flat with indentation logic
  const renderFiles = (parentPath: string = '', level: number = 0) => {
    // Filter files that are direct children of parentPath
    // In our Rust implementation, we returned a flat list with relative paths.
    // Let's assume the flat list is simpler to filter here.
    
    return files
      .filter(f => {
        const parts = f.path.split(/[\\/]/);
        if (parentPath === '') return parts.length === 1;
        const parentParts = parentPath.split(/[\\/]/);
        return parts.length === parentParts.length + 1 && f.path.startsWith(parentPath);
      })
      .map(file => {
        const isDir = file.is_dir === 'true';
        const isExpanded = expanded[file.path];
        const isActive = currentPath === file.path;

        return (
          <div key={file.path}>
            <div 
              className={`flex items-center gap-1.5 px-2 py-1 rounded cursor-pointer group transition-colors ${
                isActive ? 'bg-sky-400/15 text-sky-400' : 'text-slate-400 hover:bg-white/5'
              }`}
              style={{ paddingLeft: `${(level + 1) * 12}px` }}
              onClick={() => isDir ? toggleFolder(file.path) : onFileClick(file.path)}
            >
              {isDir && (isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
              {!isDir && <div className="w-3.5" />}
              {getIcon(file.name, isDir)}
              <span className="text-sm truncate">{file.name}</span>
            </div>
            {isDir && isExpanded && renderFiles(file.path, level + 1)}
          </div>
        );
      });
  };

  return (
    <div className="h-full flex flex-col bg-[#0b0e14]">
      <div className="px-4 h-11 flex items-center justify-between border-b border-white/5 bg-[#141a21]/80 backdrop-blur-md">
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Explorer</span>
        <div className="flex items-center gap-1">
          <button 
            onClick={onOpenFile}
            className="p-1.5 hover:bg-sky-500/10 hover:text-sky-400 text-slate-500 rounded-md transition-all group"
            title="Open File (Native)"
          >
            <Folder size={14} />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto pt-4 px-1">
        {renderFiles()}
      </div>
    </div>
  );
};
