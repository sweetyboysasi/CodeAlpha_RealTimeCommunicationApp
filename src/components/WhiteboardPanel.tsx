import React from 'react';
import { Eraser, PenTool, Trash2, Type, Undo2 } from 'lucide-react';
import { WhiteboardItem, WhiteboardPoint } from '../types';

interface WhiteboardPanelProps {
  items: WhiteboardItem[];
  onAddItem: (item: Omit<WhiteboardItem, 'authorId' | 'authorName' | 'createdAt'>) => void;
  onUndo: () => void;
  onClear: () => void;
}

const COLORS = ['#0F172A', '#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED'];

export function WhiteboardPanel({ items, onAddItem, onUndo, onClear }: WhiteboardPanelProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const [tool, setTool] = React.useState<'pen' | 'eraser' | 'text'>('pen');
  const [color, setColor] = React.useState('#2563EB');
  const [brushSize, setBrushSize] = React.useState(4);
  const [textDraft, setTextDraft] = React.useState<{ x: number; y: number; value: string } | null>(null);

  const activePointsRef = React.useRef<WhiteboardPoint[] | null>(null);
  const isDrawingRef = React.useRef(false);

  const drawScene = React.useCallback((previewPoints?: WhiteboardPoint[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Subtle dot grid for architectural feel
    ctx.fillStyle = '#E2E8F0';
    const step = 32;
    for (let x = step; x < w; x += step) {
      for (let y = step; y < h; y += step) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    const renderStroke = (
      points: WhiteboardPoint[],
      strokeColor: string,
      strokeSize: number,
      isEraser: boolean
    ) => {
      if (points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = isEraser ? '#FFFFFF' : strokeColor;
      ctx.lineWidth = isEraser ? strokeSize * 2.5 : strokeSize;
      ctx.beginPath();
      ctx.moveTo(points[0].x * w, points[0].y * h);
      if (points.length === 1) {
        ctx.lineTo(points[0].x * w + 0.5, points[0].y * h + 0.5);
      } else {
        for (let i = 1; i < points.length; i += 1) {
          ctx.lineTo(points[i].x * w, points[i].y * h);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const item of items) {
      if (item.type === 'stroke' && item.points) {
        renderStroke(item.points, item.color, item.size, item.tool === 'eraser');
      } else if (item.type === 'text' && item.text && item.x !== undefined && item.y !== undefined) {
        ctx.save();
        ctx.fillStyle = item.color;
        const fontSize = Math.max(14, item.size * 3.5);
        ctx.font = `600 ${fontSize}px "DM Sans", sans-serif`;
        ctx.textBaseline = 'top';
        ctx.fillText(item.text, item.x * w, item.y * h);
        ctx.restore();
      }
    }

    if (previewPoints && previewPoints.length > 0) {
      renderStroke(previewPoints, color, brushSize, tool === 'eraser');
    }
  }, [items, color, brushSize, tool]);

  // Keep canvas resolution synced with container bounds
  React.useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(320, Math.floor(rect.width * dpr));
      const nextH = Math.max(240, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      drawScene(activePointsRef.current || undefined);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [drawScene]);

  React.useEffect(() => {
    drawScene(activePointsRef.current || undefined);
  }, [drawScene]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): WhiteboardPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { x: Number(x.toFixed(4)), y: Number(y.toFixed(4)) };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormalizedPoint(e);
    if (tool === 'text') {
      setTextDraft({ x: pt.x, y: pt.y, value: '' });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    activePointsRef.current = [pt];
    drawScene(activePointsRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activePointsRef.current) return;
    const pt = getNormalizedPoint(e);
    const last = activePointsRef.current[activePointsRef.current.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 0.002) return;
    activePointsRef.current.push(pt);
    drawScene(activePointsRef.current);
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !activePointsRef.current) return;
    const points = activePointsRef.current;
    isDrawingRef.current = false;
    activePointsRef.current = null;
    if (points.length === 0) return;

    const id = `wb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    onAddItem({
      id,
      type: 'stroke',
      tool: tool === 'eraser' ? 'eraser' : 'pen',
      color,
      size: brushSize,
      points: points.slice(0, 2000),
    });
  };

  const commitText = () => {
    if (!textDraft) return;
    const trimmed = textDraft.value.trim();
    if (trimmed) {
      const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      onAddItem({
        id,
        type: 'text',
        color,
        size: brushSize,
        text: trimmed.slice(0, 240),
        x: textDraft.x,
        y: textDraft.y,
      });
    }
    setTextDraft(null);
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#0F1520] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Toolbar */}
      <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/70">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTool('pen')}
            aria-label="Pen tool"
            aria-pressed={tool === 'pen'}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tool === 'pen'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>Pen</span>
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            aria-label="Eraser tool"
            aria-pressed={tool === 'eraser'}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tool === 'eraser'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Eraser</span>
          </button>
          <button
            type="button"
            onClick={() => setTool('text')}
            aria-label="Text tool"
            aria-pressed={tool === 'text'}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              tool === 'text'
                ? 'bg-blue-600 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            <span>Text</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Color palette">
            {COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                onClick={() => setColor(swatch)}
                style={{ backgroundColor: swatch }}
                className={`h-5 w-5 rounded-full cursor-pointer border border-black/20 dark:border-white/35 transition-transform ${
                  color === swatch ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-slate-900 scale-110' : 'hover:scale-105'
                }`}
              />
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>Size</span>
            <input
              type="range"
              min={2}
              max={18}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              aria-label="Brush size"
              className="w-20 accent-blue-600 cursor-pointer"
            />
            <span className="font-mono tabular-nums w-5 text-right">{brushSize}</span>
          </label>

          <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2">
            <button
              type="button"
              onClick={onUndo}
              aria-label="Undo last item"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear whiteboard"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Surface */}
      <div ref={containerRef} className="relative flex-1 min-h-[320px] bg-white touch-none overflow-hidden">
        <canvas
          ref={canvasRef}
          data-testid="whiteboard-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className={`w-full h-full block ${tool === 'text' ? 'cursor-text' : 'cursor-crosshair'}`}
        />

        {textDraft && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitText();
            }}
            style={{
              left: `${Math.min(72, textDraft.x * 100)}%`,
              top: `${Math.min(82, textDraft.y * 100)}%`,
            }}
            className="absolute z-10 flex items-center gap-1 p-1 rounded-lg bg-white border border-blue-500 shadow-lg"
          >
            <input
              type="text"
              autoFocus
              value={textDraft.value}
              onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
              placeholder="Type note..."
              aria-label="Whiteboard text note"
              className="px-2 py-1 text-sm text-slate-900 bg-transparent focus:outline-none w-40"
              onKeyDown={(e) => {
                if (e.key === 'Escape') setTextDraft(null);
              }}
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-medium cursor-pointer"
            >
              Add
            </button>
          </form>
        )}

        <div className="pointer-events-none absolute bottom-2.5 right-3 text-[11px] text-slate-400 font-mono tabular-nums">
          {items.length} {items.length === 1 ? 'item' : 'items'} synced
        </div>
      </div>
    </div>
  );
}
