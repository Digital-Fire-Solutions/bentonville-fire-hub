import React, { useRef, useEffect } from 'react';

/**
 * SwipeableDrawer - wraps a drawer with swipe-to-close gesture support.
 * Renders an overlay + swipe tracking. Children should be the drawer panel itself.
 * Swipe left 60px or press Escape to close.
 */
export default function SwipeableDrawer({ onClose, children }) {
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = Math.abs(e.changedTouches[0].clientY - touchStartY.current);
    // Swipe left more than 60px and mostly horizontal
    if (dx < -60 && dy < 80) {
      onClose();
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  // Close on Escape key
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-[9998] bg-black/60"
        onClick={onClose}
      />
      {children}
    </div>
  );
}