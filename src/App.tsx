import { useState, useEffect, useCallback, useRef } from 'react';
import { FileExplorer } from './components/FileExplorer';
import { EditorComponent } from './components/Editor';
import { Preview } from './components/Preview';
import { StatusBar } from './components/StatusBar';
import { PropertyBar } from './components/PropertyBar';
import { ServerConsole } from './components/ServerConsole';
import { SettingsModal } from './components/SettingsModal';
import { CommandBar } from './components/CommandBar';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';
import { 
  updateASTCodeSurgically, 
  updateASTTextSurgically,
  tagCodeWithLines
} from './services/ASTParser';

function App() {
  const getLanguage = (path: string) => {
    const ext = path.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'js':
      case 'jsx': return 'javascript';
      case 'ts':
      case 'tsx': return 'typescript';
      case 'html': return 'html';
      case 'css': return 'css';
      case 'json': return 'json';
      case 'php': return 'php';
      default: return 'plaintext';
    }
  };

  const [designMode, setDesignMode] = useState(false);
  const [files, setFiles] = useState<any[]>([]);
  const [currentFilePath, setCurrentFilePath] = useState('');
  const [selectedProps, setSelectedProps] = useState<Record<string, string>>({});
  const [overrideMode, setOverrideMode] = useState(false);
  const [serverStatus, setServerStatus] = useState({ active: false, runtime: 'none', port: 0 });
  const [logs, setLogs] = useState<string[]>([]);
  const [config, setConfig] = useState({ gemini_api_key: '' });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [code, setCode] = useState('');
  const [isFileExplorerVisible, setIsFileExplorerVisible] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [revealLine, setRevealLine] = useState<number | undefined>();
  const [cursorLine, setCursorLine] = useState<number | undefined>();
  const [isDirty, setIsDirty] = useState(false);

  const loadFiles = useCallback(async () => {
    try {
      const res = await invoke<any[]>('native_list_files', { path: '.' });
      setFiles(res);
    } catch (err) {
      console.error('Failed to load files:', err);
    }
  }, []);

  const saveFile = useCallback(async (contentToSave: string) => {
    if (!currentFilePath) return;
    setSaveStatus('saving');
    try {
      await invoke('native_save_file', { path: currentFilePath, content: contentToSave });
      setSaveStatus('saved');
      setIsDirty(false);
    } catch (error) {
      console.error('Save error:', error);
      setSaveStatus('error');
    }
  }, [currentFilePath]);

  // Handle Ctrl+S for manual saving
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveFile(code);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [code, saveFile]);

  // Helper to update code and track dirty state
  const updateCode = (newCode: string) => {
    if (newCode !== code) {
      setCode(newCode);
      setIsDirty(true);
    }
  };

  const handleFileClick = useCallback(async (path: string) => {
    try {
      const content = await invoke<string>('native_read_file', { path });
      const taggedContent = tagCodeWithLines(content);
      setCode(taggedContent);
      setCurrentFilePath(path);
      setRevealLine(undefined); // Reset specific line focus
      setIsDirty(false); // Reset dirty state for new file
      
      const runtime = await invoke<string>('native_detect_project_type', { path: '.' });
      if (runtime !== 'none') {
        setLogs(prev => [...prev, `Detected runtime: ${runtime}`]);
      }
    } catch (err) {
      console.error('Failed to read file:', err);
    }
  }, []);

  const handleOpenFile = useCallback(async () => {
    if ((window as any).__isDialogOpen) return;
    (window as any).__isDialogOpen = true;
    try {
      const selected = await open({
        multiple: false,
        filters: [{
          name: 'Web Files',
          extensions: ['html', 'php', 'css', 'js', 'tsx', 'ts']
        }]
      });
      if (selected && !Array.isArray(selected)) {
        await handleFileClick(selected);
      }
    } catch (err) {
      console.error('Failed to open file dialog:', err);
    } finally {
      // Small timeout to prevent immediate double-fires from bubbling
      setTimeout(() => { (window as any).__isDialogOpen = false; }, 300);
    }
  }, [handleFileClick]);

  const handleSave = useCallback(async () => {
    if (!currentFilePath) return;
    try {
      await invoke('native_save_file', { path: currentFilePath, content: code });
      setLogs(prev => [...prev, `File saved: ${currentFilePath}`]);
      setIsDirty(false); // Mark as not dirty after manual save
    } catch (err) {
      console.error('Failed to save file:', err);
      setLogs(prev => [...prev, `ERROR saving file: ${err}`]);
    }
  }, [currentFilePath, code]);

  const callbacksRef = useRef({ handleOpenFile, handleSave });
  useEffect(() => {
    callbacksRef.current = { handleOpenFile, handleSave };
  }, [handleOpenFile, handleSave]);

  useEffect(() => {
    const unlistenOpenPromise = listen('menu-open', () => {
      callbacksRef.current.handleOpenFile();
    });
    const unlistenSavePromise = listen('menu-save', () => {
      callbacksRef.current.handleSave();
    });

    return () => {
      unlistenOpenPromise.then(fn => fn());
      unlistenSavePromise.then(fn => fn());
    };
  }, []);

  useEffect(() => {
    const unlistenLogPromise = listen<string>('server-log', (event) => {
      setLogs(prev => [...prev, event.payload]);
    });

    const init = async () => {
      await loadFiles();
      
      try {
        const conf = await invoke<{ gemini_api_key: string }>('native_get_config');
        setConfig(conf);
      } catch (err) {
        console.error('Failed to fetch config:', err);
      }

      const runtime = await invoke<string>('native_detect_project_type', { path: '.' });
      if (runtime !== 'none') {
        try {
          const port = await invoke<number>('native_start_server', { runtime, path: '.' });
          setServerStatus({ active: true, runtime, port });
        } catch (e) {
          console.error('Failed to start server:', e);
          setLogs(prev => [...prev, `ERROR: ${e}`]);
        }
      }
    };
    init();

    return () => {
      unlistenLogPromise.then(fn => fn());
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsAIOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelect = (_rect: DOMRect, props: Record<string, string>) => {
    setSelectedProps(props);
    if (props.line) {
      setRevealLine(parseInt(props.line));
    }
  };

  const handleVisualUpdate = (lineNum: number, properties: Record<string, string>) => {
    let newCode = code;
    Object.entries(properties).forEach(([prop, val]) => {
      newCode = updateASTCodeSurgically(newCode, lineNum, prop, val);
    });
    updateCode(newCode);
  };

  const handleTextUpdate = (lineNum: number, newText: string) => {
    const newCode = updateASTTextSurgically(code, lineNum, newText);
    updateCode(newCode);
  };

  const handleManualSave = () => {
    saveFile(code);
  };

  const handleBrowseImage = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [{
          name: 'Image',
          extensions: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp']
        }]
      });

      if (selected && typeof selected === 'string') {
        // Try to make path relative to project
        let finalPath = selected;
        // Simple relative path logic: if it's in the same drive and looks like it's in the project
        // For a more robust solution we'd use path.relative from a node-like environment
        // But since we are in a web context, we can do some simple string manipulation
        const projectRoot = 'c:\\Users\\user\\Documents\\TelaCraft'; // We could detect this
        if (selected.startsWith(projectRoot)) {
          finalPath = selected.replace(projectRoot, '').replace(/^[\\\/]/, '').replace(/\\/g, '/');
        }
        
        handlePropertyChange('src', finalPath);
      }
    } catch (error) {
      console.error('File browse error:', error);
    }
  };

  const handlePropertyChange = (prop: string, val: string) => {
    if (prop === 'reset') {
      return;
    }
    
    const line = parseInt(selectedProps.line || '0');
    if (line > 0) {
      updateCodeSurgically(line, prop, val);
    }
  };

  const updateCodeSurgically = (lineNum: number, prop: string, val: string) => {
    if (overrideMode) return; // In override mode, don't mutate file
    const newCode = updateASTCodeSurgically(code, lineNum, prop, val);
    updateCode(newCode);
  };

  const handleAIApply = (result: any) => {
    if (typeof result === 'object' && result !== null) {
      Object.entries(result).forEach(([prop, val]) => {
        handlePropertyChange(prop, val as string);
      });
    } else if (typeof result === 'string') {
      const lineNum = parseInt(selectedProps.line || '0');
      if (lineNum > 0) {
        const lines = code.split('\n');
        lines[lineNum - 1] = result;
        updateCode(lines.join('\n'));
      } else {
        updateCode(result);
      }
    }
  };

  const handleSaveConfig = async (newKey: string) => {
    const newConfig = { ...config, gemini_api_key: newKey };
    try {
      await invoke('native_update_config', { config: newConfig });
      setConfig(newConfig);
    } catch (err) {
      console.error('Failed to save config:', err);
    }
  };

  const [inspectorHeight, setInspectorHeight] = useState(300);
  const [isResizing, setIsResizing] = useState(false);
  
  const isResizingRef = useRef(false);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const lastHeightRef = useRef(300);

  const startResizing = useCallback(() => {
    isResizingRef.current = true;
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => {
    if (isResizingRef.current) {
      isResizingRef.current = false;
      setIsResizing(false);
      setInspectorHeight(lastHeightRef.current);
    }
  }, []);

  const resize = useCallback((e: MouseEvent) => {
    if (isResizingRef.current && inspectorRef.current) {
      const newHeight = window.innerHeight - e.clientY;
      if (newHeight > 100 && newHeight < window.innerHeight - 150) {
        lastHeightRef.current = newHeight;
        inspectorRef.current.style.height = `${newHeight}px`;
      }
    }
  }, []);

  useEffect(() => {
    window.addEventListener('mousemove', resize);
    window.addEventListener('mouseup', stopResizing);
    return () => {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
    };
  }, [resize, stopResizing]);

  return (
    <div 
      className={`bg-[#0b0e14] text-slate-200 ${isResizing ? 'cursor-ns-resize' : ''}`}
      style={{ 
        height: '100vh', 
        width: '100vw', 
        display: 'flex', 
        flexDirection: 'column', 
        overflow: 'hidden' 
      }}
    >
      {/* Resizing Overlay to capture all events */}
      {isResizing && (
        <div 
          className="fixed inset-0 z-[9999] cursor-ns-resize"
          style={{ backgroundColor: 'transparent' }}
        />
      )}
      
      {/* Top Section: Main Workspace */}
      <main 
        className={`flex-1 flex overflow-hidden ${isResizing ? 'pointer-events-none' : ''}`}
        style={{ flexDirection: 'row' }}
      >
        {isFileExplorerVisible && (
          <aside className="w-48 border-r border-white/5 bg-[#10141b] overflow-y-auto">
            <FileExplorer 
              files={files} 
              onFileClick={handleFileClick} 
              onOpenFile={handleOpenFile}
              currentPath={currentFilePath}
            />
          </aside>
        )}
        
        {/* Center: Preview (Design View) - Main Point */}
        <section className="flex-1 h-full bg-[#0d1117] flex flex-col relative min-w-0 border-r border-white/5 font-sans">
          <Preview 
            codeSnippet={code} 
            designMode={designMode}
            onSelect={handleSelect}
            onTextUpdate={handleTextUpdate}
            onVisualUpdate={handleVisualUpdate}
            cursorLine={cursorLine}
          />
        </section>

        {/* Right Sidebar: Code + Properties */}
        <aside className="w-96 border-l border-white/5 bg-[#161b22] flex flex-col overflow-hidden relative">
          <div className="flex-1 relative">
            <EditorComponent 
              language={getLanguage(currentFilePath)} 
              value={code} 
              onChange={(val) => updateCode(val || '')} 
              revealLine={revealLine}
              onCursorChange={setCursorLine}
            />
          </div>
          
          {/* Draggable Resizer - Improved Hit Area */}
          <div 
            onMouseDown={startResizing}
            className="group h-1.5 relative cursor-ns-resize z-50 transition-all bg-white/5 hover:bg-sky-500/50"
            title="Drag to resize Inspector"
          >
            <div className="absolute inset-x-0 -top-1 -bottom-1 z-1" /> {/* Larger invisible grab zone */}
          </div>

          <div 
            ref={inspectorRef}
            style={{ height: `${inspectorHeight}px` }}
            className="bg-[#1c2128] overflow-y-auto custom-scrollbar p-6 relative shadow-2xl"
          >
            <PropertyBar 
              properties={selectedProps} 
              visible={true} 
              onPropertyChange={handlePropertyChange}
              overrideMode={overrideMode}
              onOverrideToggle={setOverrideMode}
              onBrowseImage={handleBrowseImage}
            />
          </div>
        </aside>
      </main>

      {/* Server Console Wrapper (Floating or Conditional) */}
      <ServerConsole logs={logs} onClear={() => setLogs([])} />

      {/* Status Bar: Very Bottom */}
      <StatusBar 
        currentFilePath={currentFilePath} 
        serverStatus={serverStatus}
        isFileExplorerVisible={isFileExplorerVisible}
        onToggleFileExplorer={() => setIsFileExplorerVisible(!isFileExplorerVisible)}
        saveStatus={saveStatus}
        isDirty={isDirty}
        onSave={handleManualSave}
        designMode={designMode} 
        onToggleDesignMode={() => setDesignMode(!designMode)} 
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        apiKey={config.gemini_api_key}
        onSave={handleSaveConfig}
      />

      <CommandBar 
        isOpen={isAIOpen} 
        onClose={() => setIsAIOpen(false)} 
        apiKey={config.gemini_api_key}
        context={{
          html: selectedProps.tag ? `<${selectedProps.tag}>...</${selectedProps.tag}>` : code,
          line: parseInt(selectedProps.line || '0')
        }}
        onApply={handleAIApply}
      />
    </div>
  );
}

export default App;
