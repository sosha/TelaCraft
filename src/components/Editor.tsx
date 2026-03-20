import React from 'react';
import Editor, { Monaco } from '@monaco-editor/react';

interface EditorComponentProps {
  language: string;
  value: string;
  onChange?: (value: string | undefined) => void;
  revealLine?: number;
  onCursorChange?: (line: number) => void;
}

export const EditorComponent: React.FC<EditorComponentProps> = ({ 
  language, 
  value, 
  onChange,
  revealLine,
  onCursorChange
}) => {
  const editorRef = React.useRef<any>(null);
  const decorationsRef = React.useRef<string[]>([]);

  const handleEditorDidMount = (editor: any, monaco: Monaco) => {
    editorRef.current = editor;
    
    // Custom editor styling and setup
    monaco.editor.defineTheme('tela-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#0f172a',
        'editorLineNumber.foreground': '#334155',
        'editorLineNumber.activeForeground': '#38bdf8'
      }
    });
    monaco.editor.setTheme('tela-dark');

    editor.onDidChangeCursorPosition((e: any) => {
      onCursorChange?.(e.position.lineNumber);
    });
  };

  React.useEffect(() => {
    if (editorRef.current && revealLine) {
      const editor = editorRef.current;
      editor.revealLineInCenter(revealLine);
      
      // Use deltaDecorations for a persistent, visible highlight
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [
        {
          range: new (window as any).monaco.Range(revealLine, 1, revealLine, 1),
          options: {
            isWholeLine: true,
            className: 'tela-line-highlight',
            glyphMarginClassName: 'tela-line-glyph'
          }
        }
      ]);
      
      editor.setSelection({
        startLineNumber: revealLine,
        startColumn: 1,
        endLineNumber: revealLine,
        endColumn: 1
      });
    }
  }, [revealLine]);

  return (
    <div className="h-full flex flex-col">
      <style>{`
        .tela-line-highlight {
          background-color: rgba(14, 165, 233, 0.15) !important;
          border-left: 2px solid #0ea5e9;
          transition: all 0.2s ease;
        }
      `}</style>
      <div className="panel-header glass">Source Code</div>
      <div className="flex-1 bg-[#0f172a]">
        <Editor
          height="100%"
          language={language}
          value={value}
          theme="vs-dark"
          onChange={onChange}
          onMount={handleEditorDidMount}
          options={{
            wordWrap: 'on',
            minimap: { enabled: false },
            fontSize: 12,
            fontFamily: "'Fira Code', 'Monaco', monospace",
            lineNumbers: 'on',
            readOnly: false,
            automaticLayout: true,
            padding: { top: 16, bottom: 16 },
            cursorBlinking: 'smooth',
            smoothScrolling: true,
            lineHeight: 20
          }}
        />
      </div>
    </div>
  );
};
