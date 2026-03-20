import React, { useState, useRef, useEffect } from 'react';
import { SelectionGrip } from './SelectionGrip';
import { RotateCcw } from 'lucide-react';

interface PreviewProps {
  designMode: boolean;
  onSelect?: (elementRect: DOMRect, properties: Record<string, string>) => void;
  onVisualUpdate?: (line: number, properties: Record<string, string>) => void;
  onTextUpdate?: (line: number, newText: string) => void;
  onTabChange?: (tab: 'live' | 'design') => void;
  overrideStyles?: Record<string, string>;
  serverUrl?: string; // For Proxy Bridge
  codeSnippet?: string; // Real code content for direct render
  cursorLine?: number; 
}

export const Preview: React.FC<PreviewProps> = ({ 
  designMode, 
  onSelect, 
  onVisualUpdate, 
  onTextUpdate,
  onTabChange,
  overrideStyles, 
  serverUrl, 
  codeSnippet,
  cursorLine
}) => {
  const [activeTab, setActiveTab] = useState<'live' | 'design'>(designMode ? 'design' : 'live');
  const [engine, setEngine] = useState<'chromium' | 'gecko' | 'webkit'>('chromium');
  const isServerLive = !!serverUrl;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [selectedRect, setSelectedRect] = useState<any>(null);
  const [selectedElement, setSelectedElement] = useState<HTMLElement | null>(null);
  const lastUpdateCode = useRef<string>('');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Apply live overrides (restored to fix lint and provide visual feedback)
  useEffect(() => {
    if (selectedElement && overrideStyles) {
      Object.entries(overrideStyles).forEach(([prop, val]) => {
        (selectedElement.style as any)[prop] = val;
      });
    }
  }, [overrideStyles, selectedElement]);

  // Sync activeTab with designMode prop if needed
  useEffect(() => {
    setActiveTab(designMode ? 'design' : 'live');
  }, [designMode]);

  // ResizeObserver to track the selected element
  useEffect(() => {
    if (!selectedElement || !scrollContainerRef.current || activeTab !== 'design' || engine !== 'chromium') return;

    // Don't observe synthetic elements (from iframe bridge)
    if (!(selectedElement instanceof Element)) return;

    const resizeObserver = new ResizeObserver(() => {
      const rect = selectedElement.getBoundingClientRect();
      const sRect = scrollContainerRef.current!.getBoundingClientRect();
      
      setSelectedRect({
        x: rect.left - sRect.left + scrollContainerRef.current!.scrollLeft,
        y: rect.top - sRect.top + scrollContainerRef.current!.scrollTop,
        width: rect.width,
        height: rect.height
      });
    });

    resizeObserver.observe(selectedElement);
    return () => resizeObserver.disconnect();
  }, [selectedElement, activeTab, engine]);

  const handleElementClick = (e: React.MouseEvent) => {
    if (activeTab !== 'design' || engine !== 'chromium') return;
    
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    setSelectedElement(target);
    const rect = target.getBoundingClientRect();
    const scrollContainer = scrollContainerRef.current;

    if (scrollContainer) {
      const sRect = scrollContainer.getBoundingClientRect();
      
      const relativeRect = {
        x: rect.left - sRect.left + scrollContainer.scrollLeft,
        y: rect.top - sRect.top + scrollContainer.scrollTop,
        width: rect.width,
        height: rect.height
      };
      
      setSelectedRect(relativeRect);
      
      // Send properties for the bar
      const computedStyle = (target instanceof Element) ? window.getComputedStyle(target) : (target as any).style;
      onSelect?.(rect, { // Use original rect for mapping later if needed
        background: computedStyle.backgroundColor || computedStyle.background,
        color: computedStyle.color,
        width: `${Math.round(rect.width)}px`,
        height: `${Math.round(rect.height)}px`,
        tag: target.tagName,
        line: target.getAttribute('data-tl-line') || '0',
      });
    }
  };

  const handleDragStart = () => {
    if (!selectedElement) return;
    if (selectedElement instanceof HTMLElement) {
      const computed = window.getComputedStyle(selectedElement);
      if (computed.position === 'static') {
        selectedElement.style.position = 'relative';
      }
    }
  };

  const handleDrag = (action: string, dx: number, dy: number) => {
    if (!selectedElement) return;
    
    // Parse current inline styles (falling back to 0)
    const currentLeft = parseFloat(selectedElement.style.left || '0');
    const currentTop = parseFloat(selectedElement.style.top || '0');
    const rect = selectedElement.getBoundingClientRect();
    const currentWidth = rect.width;
    const currentHeight = rect.height;

    const newStyles: any = {};

    if (action === 'move') {
      newStyles.left = `${currentLeft + dx}px`;
      newStyles.top = `${currentTop + dy}px`;
    } else if (action === 'se') {
      newStyles.width = `${currentWidth + dx}px`;
      newStyles.height = `${currentHeight + dy}px`;
    } else if (action === 'nw') {
      newStyles.left = `${currentLeft + dx}px`;
      newStyles.top = `${currentTop + dy}px`;
      newStyles.width = `${currentWidth - dx}px`;
      newStyles.height = `${currentHeight - dy}px`;
    } else if (action === 'ne') {
      newStyles.top = `${currentTop + dy}px`;
      newStyles.width = `${currentWidth + dx}px`;
      newStyles.height = `${currentHeight - dy}px`;
    } else if (action === 'sw') {
      newStyles.left = `${currentLeft + dx}px`;
      newStyles.width = `${currentWidth - dx}px`;
      newStyles.height = `${currentHeight + dy}px`;
    }

    // Update "virtual" or direct element style
    Object.assign(selectedElement.style, newStyles);
    
    // Broadcast back to iframe for optimistic preview
    const iframe = scrollContainerRef.current?.querySelector('iframe');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({
        type: 'APPLY_STYLE',
        line: selectedElement.getAttribute('data-tl-line'),
        styles: newStyles
      }, '*');
    }

    // Force property bar sync
    const line = selectedElement.getAttribute('data-tl-line') || '0';
    if (onSelect && parseInt(line) > 0) {
      // Cast to satisfy Record<string, string> by only taking string values
      const filteredStyles: Record<string, string> = {};
      Object.entries(selectedElement.style).forEach(([k, v]) => {
        if (typeof v === 'string') filteredStyles[k] = v;
      });

      onSelect(selectedElement.getBoundingClientRect() as DOMRect, {
        ...filteredStyles,
        tag: selectedElement.tagName,
        line: line,
      });
    }
  };

  const handleDragEnd = () => {
    if (!selectedElement) return;
    const line = selectedElement.getAttribute('data-tl-line') || '0';
    const lineNum = parseInt(line);
    if (lineNum > 0 && onVisualUpdate) {
      onVisualUpdate(lineNum, {
        position: selectedElement.style.position || 'relative',
        left: selectedElement.style.left || '0px',
        top: selectedElement.style.top || '0px',
        width: selectedElement.style.width || 'auto',
        height: selectedElement.style.height || 'auto'
      });
    }
  };

  // Send highlight command to iframe when cursorLine changes
  useEffect(() => {
    if (iframeRef.current && cursorLine) {
      iframeRef.current.contentWindow?.postMessage({
        type: 'SHOW_HIGHLIGHT',
        line: String(cursorLine)
      }, '*');
    }
  }, [cursorLine]);

  // Handle messages from the iframe selection bridge
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data.type === 'ELEMENT_SELECTED') {
        const { line, rect, styles, tag, attributes } = e.data;
        const scrollContainer = scrollContainerRef.current;
        if (scrollContainer) {
          // Adjust rect relative to parent scroll container
          const adjustedRect = {
            x: rect.x + scrollContainer.scrollLeft, 
            y: rect.y + scrollContainer.scrollTop,
            width: rect.width,
            height: rect.height
          };

          setSelectedRect(adjustedRect);
          
          setSelectedElement({
            getAttribute: (attr: string) => attr === 'data-tl-line' ? line : (attributes?.[attr] || null),
            tagName: tag,
            style: { ...styles },
            getBoundingClientRect: () => ({
              ...adjustedRect,
              left: adjustedRect.x,
              top: adjustedRect.y,
              right: adjustedRect.x + adjustedRect.width,
              bottom: adjustedRect.y + adjustedRect.height
            })
          } as any);

          onSelect?.(rect as DOMRect, { ...styles, ...attributes, line, tag });
        }
      } else if (e.data.type === 'TEXT_UPDATED') {
        const { line, text, fullCode } = e.data;
        if (fullCode) {
          lastUpdateCode.current = fullCode;
        }

        // Activate typing lock to prevent srcDoc reloads during active input
        isTypingDesignRef.current = true;
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          isTypingDesignRef.current = false;
        }, 1500);

        if (line && onTextUpdate) {
          onTextUpdate(parseInt(line), text);
        }
      } else if (e.data.type === 'VISUAL_SYNC') {
        // Handle full code sync from design if needed
        if (e.data.code) {
          lastUpdateCode.current = e.data.code;
        }
        
        isTypingDesignRef.current = true;
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          isTypingDesignRef.current = false;
        }, 1500);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onSelect, onTextUpdate]);

  const [memoizedSrcDoc, setMemoizedSrcDoc] = useState('');
  const isTypingDesignRef = useRef(false);
  const typingTimeoutRef = useRef<any>(null);

  // Manage srcDoc manually to avoid reloads when DESIGN view is the source of truth
  useEffect(() => {
    if (!codeSnippet) return;
    
    // Only update if the incoming code is radically different or we don't have an internal record
    // This allows the iframe to stay stable while typing in ডিজাইন mode
    if (codeSnippet === lastUpdateCode.current) {
      return;
    }

    // If the user is actively typing in the design view, skip the refresh to avoid focus loss
    if (isTypingDesignRef.current) {
      return;
    }

    lastUpdateCode.current = codeSnippet;
    
    // ...
    const selectionBridge = `
                <script>
                  let activeEditElement = null;

                  document.addEventListener('click', (e) => {
                    const target = e.target;
                    
                    // Direct Text Editing: Enable contenteditable for text tags
                    const textTags = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'SPAN', 'A', 'LI', 'BUTTON', 'DIV', 'SECTION', 'MAIN', 'ARTICLE'];
                    if (textTags.includes(target.tagName) && !target.querySelector('*')) {
                      // Only allow direct editing if it's a leaf text node or has no children
                      target.contentEditable = "true";
                      target.style.outline = "2px solid #0ea5e9";
                      target.style.outlineOffset = "2px";
                      target.focus();
                      activeEditElement = target;
                    }

                    target.addEventListener('blur', () => {
                      target.contentEditable = "false";
                      target.style.outline = "none";
                    }, { once: true });

                    e.preventDefault();
                    e.stopPropagation();
                    
                    const rect = target.getBoundingClientRect();
                    const computed = window.getComputedStyle(target);
                    
                    // Collect interesting attributes for Image Mode, etc.
                    const attributes = {};
                    if (target.tagName === 'IMG') {
                      attributes.src = target.src;
                      attributes.alt = target.alt;
                    }

                    window.parent.postMessage({
                      type: 'ELEMENT_SELECTED',
                      line: target.getAttribute('data-tl-line') || '0',
                      tag: target.tagName,
                      attributes,
                      rect: {
                        x: rect.x,
                        y: rect.y,
                        width: rect.width,
                        height: rect.height
                      },
                      styles: {
                        background: computed.backgroundColor,
                        color: computed.color,
                        width: computed.width,
                        height: computed.height,
                        left: computed.left,
                        top: computed.top,
                        position: computed.position,
                        padding: computed.padding,
                        margin: computed.margin
                      }
                    }, '*');
                  }, true);

                  // Sync text changes back to parent
                  document.addEventListener('input', (e) => {
                    if (e.target.contentEditable === "true") {
                      window.parent.postMessage({
                        type: 'TEXT_UPDATED',
                        line: e.target.getAttribute('data-tl-line'),
                        text: e.target.innerText
                      }, '*');
                    }
                  });

                    window.addEventListener('message', (e) => {
                      if (e.data.type === 'APPLY_STYLE' && e.data.line) {
                        const el = document.querySelector('[data-tl-line="' + e.data.line + '"]');
                        if (el) {
                          Object.assign(el.style, e.data.styles);
                        }
                      } else if (e.data.type === 'SHOW_HIGHLIGHT' && e.data.line) {
                        // Remove previous highlights and labels
                        document.querySelectorAll('.tl-highlight').forEach(el => {
                          el.classList.remove('tl-highlight');
                          el.style.outline = '';
                          el.style.boxShadow = '';
                        });
                        document.querySelectorAll('.tl-tag-label').forEach(el => el.remove());

                        const el = document.querySelector('[data-tl-line="' + e.data.line + '"]');
                        if (el) {
                          el.classList.add('tl-highlight');
                          el.style.outline = '2px solid #0ea5e9';
                          el.style.outlineOffset = '2px';
                          el.style.boxShadow = '0 0 15px rgba(14, 165, 233, 0.4)';
                          el.style.transition = 'all 0.1s ease';
                          
                          // Floating tag label
                          const label = document.createElement('div');
                          label.className = 'tl-tag-label';
                          label.innerText = el.tagName;
                          label.style.position = 'absolute';
                          const rect = el.getBoundingClientRect();
                          label.style.top = (rect.top + window.scrollY - 18) + 'px';
                          label.style.left = (rect.left + window.scrollX) + 'px';
                          label.style.backgroundColor = '#0ea5e9';
                          label.style.color = 'white';
                          label.style.fontSize = '9px';
                          label.style.fontWeight = 'black';
                          label.style.padding = '2px 4px';
                          label.style.borderRadius = '2px 2px 0 0';
                          label.style.zIndex = '100000';
                          label.style.pointerEvents = 'none';
                          label.style.fontFamily = 'sans-serif';
                          document.body.appendChild(label);

                          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                      }
                    });
                  </script>
    `;

    setMemoizedSrcDoc(codeSnippet + selectionBridge);
  }, [codeSnippet, activeTab, engine]);

  return (
    <div className="h-full flex flex-col relative group overflow-hidden bg-[#0b0e14]" style={{ position: 'relative' }}>
      {/* Tab Header */}
      <div className="flex items-center px-4 bg-[#141a21] border-b border-white/5 h-11 shrink-0 gap-6">
        <div className="flex bg-black/30 p-1 rounded-lg gap-1 border border-white/5">
          <button 
            onClick={() => {
              setActiveTab('design');
              onTabChange?.('design');
            }}
            className={`px-5 py-1.5 text-[10px] font-black tracking-widest uppercase rounded-md transition-all ${activeTab === 'design' ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/20' : 'text-slate-500 hover:text-slate-300'}`}
          >
            Design
          </button>
          <button 
            onClick={() => {
              setActiveTab('live');
              onTabChange?.('live');
            }}
            className={`px-5 py-1.5 text-[10px] font-black tracking-widest uppercase rounded-md transition-all ${activeTab === 'live' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'text-slate-500 hover:text-slate-300'}`}
          >
            Live
          </button>
        </div>
        
        <div className="flex-1" />

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-black/20 px-3 py-1 rounded-md border border-white/5 gap-2">
            <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Engine</span>
            <select 
              value={engine}
              onChange={(e) => setEngine(e.target.value as any)}
              className="bg-transparent text-sky-400 text-[10px] font-black border-none outline-none cursor-pointer hover:text-sky-300 transition-colors"
            >
              <option value="chromium" className="bg-[#141a21]">Chromium</option>
              <option value="gecko" className="bg-[#141a21]">Gecko</option>
              <option value="webkit" className="bg-[#141a21]">WebKit</option>
            </select>
          </div>
          
          <button className="p-2 text-slate-500 hover:text-sky-400 hover:bg-white/5 rounded-md transition-all">
            <RotateCcw size={14} />
          </button>
        </div>
      </div>
      
      <div 
        ref={scrollContainerRef}
        className={`flex-1 overflow-auto p-8 scroll-smooth transition-colors ${activeTab === 'live' ? 'bg-white' : 'bg-white/95'}`}
        style={{ position: 'relative' }}
      >
        {/* Engine Status Overlay (Subtle) */}
        {engine !== 'chromium' && (
          <div className="absolute top-2 right-2 z-50 flex items-center gap-2 bg-[#1e2227]/90 px-3 py-1 rounded-full border border-sky-500/20 backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
            </span>
            <span className="text-[10px] font-bold text-sky-400 uppercase tracking-tighter">
              {engine} BRIDGE ACTIVE (SIMULATED)
            </span>
          </div>
        )}

        {codeSnippet && (codeSnippet.trim().startsWith('<') || codeSnippet.trim().includes('<!DOCTYPE')) ? (
          <div className="w-full h-full relative bg-white">
            <iframe 
              ref={iframeRef}
              srcDoc={memoizedSrcDoc} 
              className="w-full h-full border-none transition-all"
              style={{ pointerEvents: activeTab === 'design' ? 'auto' : 'auto' }}
              title="HTML Preview"
              onLoad={() => {
                if (activeTab === 'design') {
                  // Design mode initialization
                }
              }}
            />
          </div>
        ) : isServerLive ? (
          <div className="w-full h-full relative">
            <iframe 
              src={serverUrl} 
              className={`w-full h-full border-none transition-all ${activeTab === 'design' ? 'pointer-events-none opacity-50' : 'pointer-events-auto'}`}
              title="Live Preview"
            />
          </div>
        ) : (
          <div className="w-full h-full relative bg-white">
            <div className="max-w-md mx-auto space-y-6 pt-12 pb-24">
              <div className="max-w-md mx-auto space-y-6">
                <h1 
                  data-tl-line="60"
                  className={`hero-title text-4xl font-extrabold text-slate-900 transition-all duration-200 p-2 ${activeTab === 'design' ? 'hover:bg-sky-100/50 cursor-crosshair rounded' : ''}`}
                  onClick={handleElementClick}
                >
                  Design Your Future with TelaCraft
                </h1>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'design' && engine === 'chromium' && selectedRect && (
          <SelectionGrip 
            x={(selectedRect as any).x} 
            y={(selectedRect as any).y} 
            width={(selectedRect as any).width} 
            height={(selectedRect as any).height} 
            visible={true} 
            onDragStart={handleDragStart}
            onDrag={handleDrag}
            onDragEnd={handleDragEnd}
          />
        )}
      </div>
    </div>
  );
};
