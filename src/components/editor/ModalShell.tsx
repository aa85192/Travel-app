import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // Handle ESC key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  // Portal to <body> so the modal escapes the per-tab <motion.div>'s
  // transform — without this the modal's `position: fixed` is contained by
  // that ancestor and the BottomNav paints on top of the modal's footer.
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        // Constrain to 100dvh (with 100vh fallback baked in via inline style
        // cascade is not possible — we accept that pre-Safari-15.4 falls
        // back to layout viewport, which is still better than items-end on
        // an unbounded container).
        <div
          className="fixed inset-x-0 top-0 z-[60] flex items-end sm:items-center justify-center sm:p-4"
          style={{ height: '100dvh' }}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />

          {/* Modal Content */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-lg bg-milk-tea-50 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-dvh sm:max-h-[90vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-milk-tea-200 bg-white/50 backdrop-blur-md sticky top-0 z-10">
              <h3 className="text-lg font-bold text-milk-tea-900 font-display">
                {title}
              </h3>
              <button
                onClick={onClose}
                aria-label="關閉"
                className="p-2 rounded-full hover:bg-milk-tea-100 text-milk-tea-500 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body — `min-h-0` is required so the flex child can shrink below
                its content size, otherwise the body grows to fit its children
                (pushing the footer off-screen) and `overflow-y-auto` never
                kicks in. */}
            <div
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div
                className="px-6 pt-4 border-t border-milk-tea-200 bg-white/50 backdrop-blur-md"
                style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
