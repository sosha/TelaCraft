import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, X, Loader2, Image as ImageIcon } from 'lucide-react';
import { AIContext, callGemini, analyzeImage } from '../services/AIGemini';

interface CommandBarProps {
  isOpen: boolean;
  onClose: () => void;
  apiKey: string;
  context: AIContext;
  onApply: (result: any) => void;
}

export const CommandBar: React.FC<CommandBarProps> = ({ isOpen, onClose, apiKey, context, onApply }) => {
  const [prompt, setPrompt] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPrompt('');
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !apiKey) {
      if (!apiKey) setError('Please set your Gemini API Key in Settings first.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    try {
      const result = await callGemini(apiKey, prompt, context);
      onApply(result);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !apiKey) return;

    setIsProcessing(true);
    setError(null);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = (reader.result as string).split(',')[1];
        const result = await analyzeImage(apiKey, base64);
        onApply({ html: result });
        onClose();
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] z-[200] flex items-start justify-center pt-[15vh] p-4">
      <div className="w-full max-w-2xl bg-[#0f172a] border border-sky-500/30 rounded-2xl shadow-[0_0_50px_-12px_rgba(14,165,233,0.3)] overflow-hidden animate-in fade-in slide-in-from-top-4 duration-300">
        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="flex items-center px-4 py-3 gap-3 border-b border-white/5">
            <Sparkles size={20} className="text-sky-400 animate-pulse" />
            <input 
              ref={inputRef}
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask the AI Artisan... (e.g. 'Make this section Kenyan Flag green')"
              className="flex-1 bg-transparent border-none text-white text-lg focus:outline-none placeholder:text-slate-600"
              disabled={isProcessing}
            />
            {isProcessing ? (
              <Loader2 size={20} className="text-slate-400 animate-spin" />
            ) : (
              <button type="button" onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
                <X size={20} />
              </button>
            )}
          </div>

          <div className="px-4 py-2 bg-slate-900/50 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 hover:text-sky-400 cursor-pointer transition-colors uppercase tracking-widest">
                <ImageIcon size={14} />
                Vision (Screenshot)
                <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={isProcessing} />
              </label>
              <div className="h-3 w-px bg-white/5" />
              <span className="text-[10px] text-slate-500 uppercase tracking-widest">
                Context: {context.line ? `Line ${context.line}` : 'Global'}
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-600">Enter to generate</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-white/5 text-[10px] text-slate-400 font-mono">⏎</kbd>
            </div>
          </div>
          
          {error && (
            <div className="px-4 py-2 bg-rose-500/10 border-t border-rose-500/20 text-rose-400 text-xs italic">
              {error}
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
