import React from 'react';

const PageContainer = React.memo(function PageContainer({ children, className = '', ...props }) {
  return (
    <div className={`min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 ${className}`} {...props}>
      {children}
    </div>
  );
});

export default PageContainer;