'use client';

import React, { useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircleHeart, Send, Trash2 } from 'lucide-react';
import {
  addEntryCommentAction,
  deleteEntryCommentAction,
} from '@/app/actions/couple-actions';
import { formatDisplayName } from '@/lib/utils';
import type { EntryComment } from '@/types/database';

const FEELING_BADGES = [
  'Inolvidable ✨',
  'Paz total 🤍',
  'Mariposas 🦋',
  'Risas mil 😂',
  'Más unidos ♥',
];

interface MutualCommentsSectionProps {
  relationshipId: string;
  targetType: 'memory' | 'date_met';
  targetId: string;
  currentUserId: string;
  currentUserName: string;
  comments: EntryComment[];
  onCommentAdded: (comment: EntryComment) => void;
  onCommentDeleted: (commentId: string) => void;
}

export function MutualCommentsSection({
  relationshipId,
  targetType,
  targetId,
  currentUserId,
  currentUserName,
  comments,
  onCommentAdded,
  onCommentDeleted,
}: MutualCommentsSectionProps) {
  const [isOpen, setIsOpen] = useState(comments.length > 0);
  const [selectedFeeling, setSelectedFeeling] = useState<string>(
    FEELING_BADGES[0]
  );
  const [text, setText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setErrorMsg(null);

    const cleanAuthor = formatDisplayName(currentUserName);

    startTransition(async () => {
      const res = await addEntryCommentAction({
        relationshipId,
        targetType,
        targetId,
        authorName: cleanAuthor,
        feelingBadge: selectedFeeling,
        commentText: text.trim(),
      });

      if (!res.ok || !res.comment) {
        setErrorMsg(res.error || 'No se pudo publicar el comentario.');
        return;
      }

      onCommentAdded(res.comment);
      setText('');
      setIsOpen(true);
    });
  };

  const handleDelete = (id: string) => {
    onCommentDeleted(id);
    startTransition(async () => {
      await deleteEntryCommentAction(id);
    });
  };

  return (
    <div className="mt-3 pt-3 border-t border-nh-surface space-y-2.5">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-nh-primary hover:underline"
      >
        <MessageCircleHeart className="w-3.5 h-3.5" />
        <span>
          ¿Cómo nos sentimos ese día?{' '}
          {comments.length > 0 ? `(${comments.length})` : '· Dejar nota'}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3 overflow-hidden pt-1"
          >
            {comments.length > 0 && (
              <div className="space-y-2">
                {comments.map((cmt) => {
                  const isMine = cmt.user_id === currentUserId;
                  return (
                    <div
                      key={cmt.id}
                      className={`p-3 rounded-2xl border text-xs space-y-1 ${
                        isMine
                          ? 'bg-nh-bg border-[#E8DAD4]'
                          : 'bg-rose-50/45 border-rose-200/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="text-nh-primary font-semibold">
                            {formatDisplayName(cmt.author_name)}
                          </strong>
                          {cmt.feeling_badge && (
                            <span className="px-2 py-0.5 rounded-full bg-white text-[10px] font-medium text-nh-muted-dark border border-nh-border-strong">
                              {cmt.feeling_badge}
                            </span>
                          )}
                        </div>

                        {isMine && (
                          <button
                            type="button"
                            onClick={() => handleDelete(cmt.id)}
                            aria-label="Eliminar comentario"
                            className="text-nh-muted hover:text-rose-700 p-0.5"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <p className="text-nh-ink leading-relaxed whitespace-pre-line">
                        {cmt.comment_text}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Formulario para agregar sentimiento / comentario mutuo */}
            <form onSubmit={handleSubmit} className="space-y-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {FEELING_BADGES.map((badge) => {
                  const active = selectedFeeling === badge;
                  return (
                    <button
                      key={badge}
                      type="button"
                      onClick={() => setSelectedFeeling(badge)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap border transition-colors ${
                        active
                          ? 'bg-nh-primary text-white border-nh-primary'
                          : 'bg-nh-bg text-nh-muted-dark border-nh-border-strong'
                      }`}
                    >
                      {badge}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Escribe cómo te sentiste o un recuerdo bonito..."
                  className="flex-1 px-3.5 py-2.5 rounded-2xl bg-nh-bg border border-nh-border-strong text-xs focus:outline-none focus:border-nh-primary"
                />
                <button
                  type="submit"
                  disabled={isPending || !text.trim()}
                  aria-label="Enviar comentario"
                  className="px-3.5 py-2.5 rounded-2xl bg-nh-primary text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>

              {errorMsg && (
                <p className="text-[11px] text-rose-700">{errorMsg}</p>
              )}
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
