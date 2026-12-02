import React from 'react';
import { X, Save } from 'lucide-react';
import { Header } from './header';
import { Toolbar } from './toolbar';

interface BrandHeaderProps {
  isDetailView?: boolean;
  brandName?: string;
  onBack?: () => void;
  onSave?: () => void;
  onCancel?: () => void;
}

export function BrandHeader({ isDetailView = false, brandName = 'Brand X', onBack, onSave, onCancel }: BrandHeaderProps) {
  return (
    <div className="w-full shrink-0">
      <Header
        title="Brands"
        crumbs={isDetailView ? [{ label: 'Brands', onClick: onBack }, { label: `${brandName} Details` }] : undefined}
      />
      {isDetailView && (
        <Toolbar>
          <div className="flex-1" />
          <button onClick={onCancel || onBack} className="sp-btn sp-btn-secondary">
            <X size={15} />
            Cancel
          </button>
          <button onClick={onSave} className="sp-btn sp-btn-primary">
            <Save size={15} />
            Save
          </button>
        </Toolbar>
      )}
    </div>
  );
}
