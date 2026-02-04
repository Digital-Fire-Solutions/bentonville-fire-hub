import React, { useState, useRef, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

const PageContainer = React.memo(React.forwardRef(function PageContainer({ children, className = '', style, ...props }, ref) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const touchStartY = useRef(0);
  const scrollContainerRef = useRef(null);
  const queryClient = useQueryClient();

  const handleTouchStart = (e) => {
    if (scrollContainerRef.current?.scrollTop === 0) {
      touchStartY.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e) => {
    if (scrollContainerRef.current?.scrollTop === 0 && !isRefreshing) {
      const currentY = e.touches[0].clientY;
      const distance = currentY - touchStartY.current;
      
      if (distance > 0) {
        setPullDistance(Math.min(distance * 0.5, 80));
      }
    }
  };

  const handleTouchEnd = async () => {
    if (pullDistance > 60 && !isRefreshing) {
      setIsRefreshing(true);
      await queryClient.invalidateQueries({ refetchType: 'active' });
      setTimeout(() => {
        setIsRefreshing(false);
        setPullDistance(0);
      }, 800);
    } else {
      setPullDistance(0);
    }
  };

  return (
    <div 
      ref={(node) => {
        scrollContainerRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      }}
      className={`h-screen overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 ${className}`} 
      style={style}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      {...props}
    >
      {/* Pull to refresh indicator */}
      <div 
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center transition-all duration-200"
        style={{ 
          height: `${pullDistance}px`,
          opacity: pullDistance / 80,
          paddingTop: 'env(safe-area-inset-top)'
        }}
      >
        <div className="bg-slate-800/80 backdrop-blur-sm rounded-full px-4 py-2 flex items-center gap-2">
          <div className={`w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="text-white text-sm font-medium">
            {isRefreshing ? 'Refreshing...' : pullDistance > 60 ? 'Release to refresh' : 'Pull to refresh'}
          </span>
        </div>
      </div>
      {children}
    </div>
  );
}));

export default PageContainer;