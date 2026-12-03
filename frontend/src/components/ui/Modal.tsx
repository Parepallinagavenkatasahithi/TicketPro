import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-text-primary/40 backdrop-blur-sm p-4 sm:p-6 md:p-10 flex items-center justify-center"
    >
      <div
        className={`bg-surface w-full ${maxWidthClass} rounded-2xl shadow-2xl border border-border overflow-hidden`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface">
          <div>
            <h3 id={titleId} className="text-lg font-bold text-text-primary">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-text-tertiary">{subtitle}</p>}
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1 rounded-lg text-text-tertiary hover:bg-surface-subtle hover:text-text-primary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
