import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

/**
 * In-app confirmation for trade responses. Replaces window.prompt/confirm, which
 * are frequently blocked inside the published mobile app shell.
 */
export default function SwapResponseDialog({
  isOpen,
  onClose,
  title,
  description,
  noteLabel = 'Note (optional)',
  placeholder = '',
  requireNote = false,
  confirmLabel = 'Confirm',
  confirmClass = 'bg-green-600 hover:bg-green-700',
  isPending = false,
  onConfirm,
}) {
  const [note, setNote] = useState('');

  useEffect(() => { if (isOpen) setNote(''); }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle className="text-sm">{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {description && <p className="text-xs text-slate-400">{description}</p>}
          <div className="space-y-1">
            <Label className="text-xs">{noteLabel}</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={placeholder}
              className="bg-slate-800/50 border-slate-700/50 min-h-[70px] text-xs"
            />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={isPending} className="flex-1 border-slate-600 text-slate-300 h-9 text-xs">
              Cancel
            </Button>
            <Button
              onClick={() => onConfirm(note.trim())}
              disabled={isPending || (requireNote && !note.trim())}
              className={`flex-1 h-9 text-xs font-bold ${confirmClass}`}
            >
              {isPending ? 'Working…' : confirmLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}