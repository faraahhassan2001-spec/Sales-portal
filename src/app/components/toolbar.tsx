import React from 'react';

/** Secondary toolbar under the page header: search, filters, actions, pagination. */
export function Toolbar({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-center gap-2 border-b border-border bg-card px-6 py-3 shadow-[0_3px_12px_-6px_rgba(0,11,37,0.10)] ${className}`}>
      {children}
    </div>
  );
}
