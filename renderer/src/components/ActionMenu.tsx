import { useState, useRef, useEffect } from 'react';

interface ActionMenuProps {
  onViewInDice: () => void;
  onDecline?: () => void;
  onRevert?: () => void;
}

export function ActionMenu({ onViewInDice, onDecline, onRevert }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div ref={menuRef} className="relative inline-block">
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setOpen((p) => !p)}
          className={`flex items-center justify-center gap-2 rounded-md border px-3 py-1 text-sm font-medium transition-colors ${
            open
              ? 'border-indigo-400 bg-indigo-600 text-white'
              : 'border-gray-300 text-gray-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700'
          }`}
        >
          Actions
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M4 6l4 4 4-4z" />
          </svg>
        </button>
      </div>

      {open && (
        <div className="absolute right-0 z-50 mt-1 w-52 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-500">
            Actions
          </p>
          <button
            onClick={() => { setOpen(false); onViewInDice(); }}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-50"
          >
            <span className="text-gray-400">↗</span> View in Dice
          </button>
          {onRevert && (
            <button
              onClick={() => { setOpen(false); onRevert(); }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-50"
            >
              <span className="text-gray-400">↺</span> Revert To Workflow
            </button>
          )}
          {onDecline && (
            <button
              onClick={() => { setOpen(false); onDecline(); }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-red-600 transition-colors hover:bg-red-50"
            >
              <span className="text-red-400">✕</span> Decline
            </button>
          )}
        </div>
      )}
    </div>
  );
}
