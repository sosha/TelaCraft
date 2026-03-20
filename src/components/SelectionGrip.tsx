import React, { useRef } from 'react';

export type DragAction = 'move' | 'nw' | 'ne' | 'sw' | 'se';

interface SelectionGripProps {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  onDragStart?: () => void;
  onDrag?: (action: DragAction, deltaX: number, deltaY: number) => void;
  onDragEnd?: () => void;
}

export const SelectionGrip: React.FC<SelectionGripProps> = ({ 
  x, y, width, height, visible, onDragStart, onDrag, onDragEnd 
}) => {
  if (!visible) return null;

  const handleSize = 6;
  const offset = 2; // Offset from the actual element

  const style: React.CSSProperties = {
    position: 'absolute',
    top: `${y - offset}px`,
    left: `${x - offset}px`,
    width: `${width + (offset * 2)}px`,
    height: `${height + (offset * 2)}px`,
    border: '2px solid #38bdf8',
    pointerEvents: 'none',
    zIndex: 100,
  };

  const handleStyle: React.CSSProperties = {
    position: 'absolute',
    width: `${handleSize}px`,
    height: `${handleSize}px`,
    backgroundColor: 'white',
    border: '1px solid #38bdf8',
    pointerEvents: 'auto',
  };

  const isDragging = useRef(false);
  const dragAction = useRef<DragAction>('move');
  const startPos = useRef({ x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent, action: DragAction) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    isDragging.current = true;
    dragAction.current = action;
    startPos.current = { x: e.clientX, y: e.clientY };
    onDragStart?.();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;
    startPos.current = { x: e.clientX, y: e.clientY };
    onDrag?.(dragAction.current, dx, dy);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    isDragging.current = false;
    try {
      (e.target as Element).releasePointerCapture(e.pointerId);
    } catch (err) {}
    onDragEnd?.();
  };

  const handleProps = (action: DragAction) => ({
    onPointerDown: (e: React.PointerEvent) => handlePointerDown(e, action),
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerUp,
  });

  return (
    <div 
      style={{ ...style, pointerEvents: 'auto', cursor: 'move' }}
      {...handleProps('move')}
    >
      {/* Corner Handles */}
      <div 
        style={{ ...handleStyle, top: `-${handleSize / 2}px`, left: `-${handleSize / 2}px`, cursor: 'nw-resize' }} 
        {...handleProps('nw')} 
      />
      <div 
        style={{ ...handleStyle, top: `-${handleSize / 2}px`, right: `-${handleSize / 2}px`, cursor: 'ne-resize' }} 
        {...handleProps('ne')} 
      />
      <div 
        style={{ ...handleStyle, bottom: `-${handleSize / 2}px`, left: `-${handleSize / 2}px`, cursor: 'sw-resize' }} 
        {...handleProps('sw')} 
      />
      <div 
        style={{ ...handleStyle, bottom: `-${handleSize / 2}px`, right: `-${handleSize / 2}px`, cursor: 'se-resize' }} 
        {...handleProps('se')} 
      />
      
      {/* Label Tag */}
      <div className="absolute -top-6 left-0 bg-sky-500 text-white text-[10px] px-1.5 py-0.5 rounded-t font-bold uppercase tracking-wider">
        Selected
      </div>
    </div>
  );
};
