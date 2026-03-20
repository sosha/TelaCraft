import React, { useState, useEffect, useCallback } from 'react';
import { Settings2, Palette, Type, Layout, RotateCcw, AlignLeft, AlignCenter, AlignRight, FolderOpen } from 'lucide-react';

interface PropertyBarProps {
  properties: Record<string, string>;
  visible: boolean;
  onPropertyChange?: (property: string, value: string) => void;
  overrideMode?: boolean;
  onOverrideToggle?: (val: boolean) => void;
  onBrowseImage?: () => void;
}

export const PropertyBar: React.FC<PropertyBarProps> = ({ 
  properties, 
  visible, 
  onPropertyChange,
  overrideMode = false,
  onOverrideToggle,
  onBrowseImage
}) => {
  const [localProps, setLocalProps] = useState<Record<string, string>>({});

  useEffect(() => {
    if (properties) {
      setLocalProps(properties);
    }
  }, [properties]);

  const debouncedChange = useCallback(
    (() => {
      let timeout: any;
      return (prop: string, val: string) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          onPropertyChange?.(prop, val);
        }, 50);
      };
    })(),
    [onPropertyChange]
  );

  const handleChange = (prop: string, val: string) => {
    setLocalProps(prev => ({ ...prev, [prop]: val }));
    debouncedChange(prop, val);
  };

  if (!visible) return null;

  const parsePx = (val: string) => parseInt(val?.replace('px', '')) || 0;
  const tag = localProps.tag || 'DIV';
  const isImage = tag === 'IMG';

  return (
    <div 
      className="flex flex-col gap-8 text-slate-300 relative h-full items-stretch"
    >
      {/* Selected Tag Indicator (Absolute) */}
      <div className="absolute -top-3 left-0 bg-sky-500 text-white text-[9px] font-black px-2 py-0.5 rounded shadow-lg shadow-sky-500/30 uppercase tracking-widest z-10">
        Selected: {tag}
      </div>

      {/* Group 1: Asset Mode or Identity */}
      <div className="w-full">
        {isImage ? (
          <div className="space-y-4 animate-in fade-in slide-in-from-left duration-300">
            <div className="flex items-center gap-2 text-sky-400 border-b border-white/10 pb-2 mb-2">
              <FolderOpen size={16} />
              <span className="font-bold uppercase tracking-tight text-[11px]">Asset Mode</span>
            </div>
            <div className="space-y-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Image Source</span>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={localProps.src || ''} 
                    onChange={(e) => handleChange('src', e.target.value)}
                    className="bg-[#1e2227] text-[10px] border border-white/5 rounded px-2 py-1 focus:border-sky-500/50 outline-none flex-1 truncate"
                    placeholder="https://..."
                  />
                  <button 
                    onClick={onBrowseImage}
                    className="p-1 px-2 bg-white/5 border border-white/5 rounded hover:bg-sky-500/20 hover:border-sky-500/30 transition-all group"
                    title="Browse for Image"
                  >
                    <FolderOpen size={14} className="text-slate-400 group-hover:text-sky-400" />
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Alt Text</span>
                <input 
                  type="text" 
                  value={localProps.alt || ''} 
                  onChange={(e) => handleChange('alt', e.target.value)}
                  className="bg-[#1e2227] text-[10px] border border-white/5 rounded px-2 py-1 focus:border-sky-500/50 outline-none w-full"
                  placeholder="Image description..."
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sky-400 border-b border-white/10 pb-2 mb-2">
              <Settings2 size={16} />
              <span className="font-bold uppercase tracking-tight text-[11px]">Identity</span>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between group">
                <span className="text-[10px] text-slate-500 uppercase">Background</span>
                <div className="flex items-center gap-2">
                  <Palette size={14} className="text-slate-500 group-hover:text-sky-400" />
                  <input 
                    type="color" 
                    value={localProps.background?.startsWith('rgb') ? '#334155' : localProps.background || '#ffffff'} 
                    onChange={(e) => handleChange('background', e.target.value)}
                    className="w-4 h-4 rounded-md overflow-hidden border-none p-0 cursor-pointer"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between group">
                <span className="text-[10px] text-slate-500 uppercase">Text Color</span>
                <div className="flex items-center gap-2">
                  <Type size={14} className="text-slate-500 group-hover:text-sky-400" />
                  <input 
                    type="color" 
                    value={localProps.color?.startsWith('rgb') ? '#f8fafc' : localProps.color || '#ffffff'} 
                    onChange={(e) => handleChange('color', e.target.value)}
                    className="w-4 h-4 rounded-md overflow-hidden border-none p-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Group 2: Typography */}
      {!isImage && (
        <div className="w-full space-y-4">
          <div className="flex items-center gap-2 text-sky-400 border-b border-white/10 pb-2 mb-2">
            <Type size={16} />
            <span className="font-bold uppercase tracking-tight text-[11px]">Typography</span>
          </div>
          <div className="space-y-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span className="text-[10px] text-slate-500 uppercase">Size</span>
                <span className="text-[10px] text-sky-400">{parsePx(localProps['font-size'] || '16px')}px</span>
              </div>
              <input 
                type="range" min="8" max="120" 
                value={parsePx(localProps['font-size'] || '16px')}
                onChange={(e) => handleChange('font-size', `${e.target.value}px`)}
                className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-500 uppercase">Weight</span>
              <select 
                value={localProps['font-weight'] || '400'}
                onChange={(e) => handleChange('font-weight', e.target.value)}
                className="bg-[#1e2227] text-[10px] border border-white/5 rounded px-2 py-1 focus:outline-none w-24"
              >
                <option value="300">Light</option>
                <option value="400">Regular</option>
                <option value="600">Semi</option>
                <option value="700">Bold</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-500 uppercase">Align</span>
              <div className="flex gap-1 bg-black/20 p-0.5 rounded">
                <button onClick={() => handleChange('text-align', 'left')} className={`p-1 rounded ${localProps['text-align'] === 'left' ? 'bg-sky-500' : ''}`}><AlignLeft size={12}/></button>
                <button onClick={() => handleChange('text-align', 'center')} className={`p-1 rounded ${localProps['text-align'] === 'center' ? 'bg-sky-500' : ''}`}><AlignCenter size={12}/></button>
                <button onClick={() => handleChange('text-align', 'right')} className={`p-1 rounded ${localProps['text-align'] === 'right' ? 'bg-sky-500' : ''}`}><AlignRight size={12}/></button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Group 3: Box Model */}
      <div className="w-full space-y-4">
        <div className="flex items-center gap-2 text-sky-400 border-b border-white/10 pb-2 mb-2">
          <Layout size={16} />
          <span className="font-bold uppercase tracking-tight text-[11px]">Box Model</span>
        </div>
        <div className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between">
              <span className="text-[10px] text-slate-500 uppercase">Padding</span>
              <span className="text-[10px] text-emerald-400">{parsePx(localProps.padding || '0px')}px</span>
            </div>
            <input 
              type="range" min="0" max="100" 
              value={parsePx(localProps.padding || '0px')}
              onChange={(e) => handleChange('padding', `${e.target.value}px`)}
              className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between">
              <span className="text-[10px] text-slate-500 uppercase">Margin</span>
              <span className="text-[10px] text-rose-400">{parsePx(localProps.margin || '0px')}px</span>
            </div>
            <input 
              type="range" min="0" max="100" 
              value={parsePx(localProps.margin || '0px')}
              onChange={(e) => handleChange('margin', `${e.target.value}px`)}
              className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
            />
          </div>
        </div>
      </div>

      {/* Group 4: Actions */}
      <div className="w-full space-y-4 pb-12">
        <div className="flex items-center gap-2 text-sky-400 border-b border-white/10 pb-2 mb-2">
          <RotateCcw size={16} />
          <span className="font-bold uppercase tracking-tight text-[11px]">Actions</span>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-500 uppercase">Engine</span>
            <button 
              onClick={() => onOverrideToggle?.(!overrideMode)}
              className={`w-8 h-4 rounded-full p-0.5 transition-colors ${overrideMode ? 'bg-amber-500' : 'bg-slate-700'}`}
            >
              <div className={`w-3 h-3 bg-white rounded-full transition-transform ${overrideMode ? 'translate-x-4' : ''}`} />
            </button>
          </div>
          <button 
            onClick={() => onPropertyChange?.('reset', '')}
            className="w-full py-1.5 bg-white/5 border border-white/5 rounded text-[10px] font-bold hover:bg-white/10 transition-all"
          >
            Reset Styles
          </button>
        </div>
      </div>
    </div>
  );
};
