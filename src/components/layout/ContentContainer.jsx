import React from 'react';

const ContentContainer = React.memo(function ContentContainer({ children, className = '', maxWidth = '7xl' }) {
  const maxWidthClasses = {
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
  };
  
  return (
    <div className={`${maxWidthClasses[maxWidth] || 'max-w-7xl'} mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-20 md:pb-8 ${className}`}>
      {children}
    </div>
  );
});

export default ContentContainer;