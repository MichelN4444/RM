'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  Music,
  Mic,
  Video,
  FileText,
  Mail,
  Gift,
  ExternalLink,
  Download,
  Heart,
  CheckCircle2,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import {
  downloadAdventAttachment,
  formatFileSize,
  isAttachmentDownloadable,
  parseMusicLink,
} from '@/lib/advent-utils';
import type { AdventAttachment, AdventDay } from '@/types/database';

interface AdventSurpriseRevealModalProps {
  day: AdventDay;
  senderName: string;
  isPreviewMode?: boolean;
  onClose: () => void;
}

export function AdventSurpriseRevealModal({
  day,
  senderName,
  isPreviewMode = false,
  onClose,
}: AdventSurpriseRevealModalProps) {
  const [unsealedLetters, setUnsealedLetters] = useState<
    Record<string, boolean>
  >({});
  const [redeemedGifts, setRedeemedGifts] = useState<Record<string, boolean>>(
    {}
  );
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>(
    {}
  );
  const [downloadedIds, setDownloadedIds] = useState<Record<string, boolean>>(
    {}
  );
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);

  const downloadableItems = day.attachments.filter(isAttachmentDownloadable);

  const toggleLetter = (id: string) => {
    setUnsealedLetters((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleRedeem = (id: string) => {
    setRedeemedGifts((prev) => ({ ...prev, [id]: true }));
  };

  const handleDownloadSingle = async (att: AdventAttachment) => {
    setDownloadingIds((prev) => ({ ...prev, [att.id]: true }));
    const ok = await downloadAdventAttachment(att, day.day_number, senderName);
    setDownloadingIds((prev) => ({ ...prev, [att.id]: false }));
    if (ok) {
      setDownloadedIds((prev) => ({ ...prev, [att.id]: true }));
      setTimeout(() => {
        setDownloadedIds((prev) => ({ ...prev, [att.id]: false }));
      }, 2800);
    }
  };

  const handleDownloadAll = async () => {
    if (!downloadableItems.length || isDownloadingAll) return;
    setIsDownloadingAll(true);
    for (const item of downloadableItems) {
      await downloadAdventAttachment(item, day.day_number, senderName);
      await new Promise((r) => setTimeout(r, 350));
    }
    setIsDownloadingAll(false);
  };

  const renderDownloadButton = (
    att: AdventAttachment,
    label = 'Descargar',
    variant: 'green' | 'light' = 'green'
  ) => {
    if (!isAttachmentDownloadable(att)) return null;
    const isBusy = Boolean(downloadingIds[att.id]);
    const isDone = Boolean(downloadedIds[att.id]);

    return (
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        disabled={isBusy}
        onClick={() => handleDownloadSingle(att)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors shrink-0 disabled:opacity-60 ${
          variant === 'light'
            ? 'bg-[#F7F3EA] text-[#2B4C3E] hover:bg-white'
            : 'bg-[#2B4C3E] text-[#F7F3EA] hover:bg-[#1F382D]'
        }`}
      >
        {isDone ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-300" />
            <span>Guardado</span>
          </>
        ) : (
          <>
            <Download className="w-3.5 h-3.5" />
            <span>{isBusy ? 'Bajando...' : label}</span>
          </>
        )}
      </motion.button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30 }}
        className="w-full max-w-md max-h-[92dvh] bg-[#F7F3EA] text-[#2B4C3E] rounded-t-[32px] sm:rounded-[32px] shadow-2xl border border-[#E2DBD0] flex flex-col overflow-hidden"
      >
        {/* Barra Superior Estilo Noelli */}
        <div className="px-5 py-4 border-b border-[#E5DFD3] flex items-center justify-between bg-[#F7F3EA]/95 backdrop-blur-xs shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2B4C3E]/10 text-[#2B4C3E] text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-[#A9383B]" />
            <span>
              {isPreviewMode
                ? `Vista previa · Día ${day.day_number}`
                : `De ${senderName} · Día ${day.day_number}`}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-full border border-[#DDD5C7] bg-[#FBF9F4] text-[#A9383B] text-xs font-semibold hover:bg-[#F2ECE1] transition-colors flex items-center gap-1"
          >
            <span>Cerrar</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Contenido Desbloqueado */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Encabezado del Día */}
          <div className="text-center space-y-1.5 pt-1">
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#6E776B] font-semibold">
              Sorpresa Desbloqueada
            </span>
            <h2 className="text-3xl font-serif font-semibold text-[#2B4C3E]">
              Día {day.day_number}
            </h2>
            {day.title && (
              <p className="text-sm font-medium text-[#A9383B]">{day.title}</p>
            )}
          </div>

          {/* Tarjeta del Mensaje Íntimo */}
          {day.message && (
            <div className="rounded-2xl bg-[#FCF9F2] border border-[#DFD8CA] p-5 shadow-2xs">
              <span className="text-[11px] uppercase tracking-wider text-[#7A8277] block mb-2">
                Mensaje de este día
              </span>
              <p className="font-serif text-lg leading-relaxed text-[#2F3E36] whitespace-pre-line">
                “{day.message}”
              </p>
            </div>
          )}

          {/* Renderizador Rico de Adjuntos Multimedia */}
          {day.attachments.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs uppercase tracking-wider font-bold text-[#2B4C3E]">
                  Especial para ti hoy ({day.attachments.length})
                </h3>

                {downloadableItems.length >= 2 && (
                  <button
                    type="button"
                    disabled={isDownloadingAll}
                    onClick={handleDownloadAll}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2B4C3E]/10 hover:bg-[#2B4C3E]/18 text-[#2B4C3E] text-[11px] font-semibold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#A9383B]" />
                    <span>
                      {isDownloadingAll
                        ? 'Descargando archivos...'
                        : `Guardar todo (${downloadableItems.length})`}
                    </span>
                  </button>
                )}
              </div>

              {day.attachments.map((att: AdventAttachment) => {
                // 1. MÚSICA (SPOTIFY / APPLE MUSIC - iMUSIC) -> Streaming sin descarga
                if (att.type === 'music' && att.external_url) {
                  const parsed = parseMusicLink(att.external_url);
                  return (
                    <div
                      key={att.id}
                      className="rounded-2xl bg-[#EAEEE8] border border-[#D5DDD2] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#2B4C3E]">
                          <Music className="w-4 h-4 text-[#A9383B] shrink-0" />
                          <span>
                            {att.title || `Canción en ${parsed.providerLabel}`}
                          </span>
                        </div>
                        <a
                          href={parsed.cleanUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A9383B] hover:underline shrink-0"
                        >
                          <span>Abrir app</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      {att.content_text && (
                        <p className="text-xs text-[#4C5E54] italic">
                          “{att.content_text}”
                        </p>
                      )}

                      {parsed.embedUrl ? (
                        <iframe
                          title={att.title || 'Reproductor musical'}
                          src={parsed.embedUrl}
                          width="100%"
                          height={parsed.embedHeight}
                          allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                          loading="lazy"
                          className="rounded-xl border-0 w-full shadow-xs"
                        />
                      ) : (
                        <a
                          href={parsed.cleanUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-3 px-4 rounded-xl bg-[#2B4C3E] text-white text-xs font-semibold flex items-center justify-center gap-2"
                        >
                          <Music className="w-4 h-4" />
                          <span>Escuchar en {parsed.providerLabel}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  );
                }

                // 2. FOTO (CON BOTÓN GUARDAR FOTO)
                if (att.type === 'photo' && att.media_url) {
                  return (
                    <div
                      key={att.id}
                      className="rounded-2xl bg-white p-3.5 border border-[#DFD8CA] shadow-xs space-y-3"
                    >
                      <img
                        src={att.media_url}
                        alt={att.title || 'Foto sorpresa'}
                        className="w-full max-h-80 object-cover rounded-xl"
                      />
                      <div className="flex items-center justify-between gap-3 px-0.5">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#2B4C3E] flex items-center gap-1.5">
                            <ImageIcon className="w-3.5 h-3.5 text-[#A9383B] shrink-0" />
                            <span className="truncate">
                              {att.title || 'Fotografía especial'}
                            </span>
                          </p>
                          {att.content_text && (
                            <p className="text-xs text-[#5A655E] mt-0.5">
                              {att.content_text}
                            </p>
                          )}
                        </div>

                        {renderDownloadButton(att, 'Guardar foto')}
                      </div>
                    </div>
                  );
                }

                // 3. VÍDEO (CON BOTÓN GUARDAR VÍDEO)
                if (att.type === 'video' && att.media_url) {
                  return (
                    <div
                      key={att.id}
                      className="rounded-2xl bg-[#20352B] text-[#F7F3EA] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold min-w-0">
                          <Video className="w-4 h-4 text-[#E39A9C] shrink-0" />
                          <span className="truncate">
                            {att.title || 'Vídeo especial para ti'}
                          </span>
                        </div>

                        {renderDownloadButton(att, 'Guardar vídeo', 'light')}
                      </div>

                      <video
                        src={att.media_url}
                        controls
                        playsInline
                        className="w-full max-h-72 rounded-xl bg-black"
                      />
                      {att.content_text && (
                        <p className="text-xs text-[#D7E0D9]">
                          {att.content_text}
                        </p>
                      )}
                    </div>
                  );
                }

                // 4. AUDIO / NOTA DE VOZ (CON BOTÓN DESCARGAR AUDIO)
                if (att.type === 'audio') {
                  return (
                    <div
                      key={att.id}
                      className="rounded-2xl bg-[#EAEEE8] border border-[#D5DDD2] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 text-xs font-semibold text-[#2B4C3E] min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[#A9383B] text-white flex items-center justify-center shrink-0">
                            <Mic className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="block truncate">
                              {att.title || `Nota de voz de ${senderName}`}
                            </span>
                            {att.duration_seconds && (
                              <span className="text-[11px] text-[#6A756B] font-normal">
                                Duración: {att.duration_seconds}s
                              </span>
                            )}
                          </div>
                        </div>

                        {renderDownloadButton(att, 'Guardar audio')}
                      </div>

                      {att.media_url ? (
                        <audio
                          src={att.media_url}
                          controls
                          className="w-full h-10"
                        />
                      ) : (
                        <p className="text-xs text-[#5A655E] italic">
                          Nota de voz preparada para este día.
                        </p>
                      )}

                      {att.content_text && (
                        <p className="text-xs text-[#4C5E54]">
                          {att.content_text}
                        </p>
                      )}
                    </div>
                  );
                }

                // 5. CARTA SELLADA INTERACTIVA (CON OPCIÓN DE DESCARGAR EN .TXT)
                if (att.type === 'letter') {
                  const isOpen = Boolean(unsealedLetters[att.id]);
                  return (
                    <div
                      key={att.id}
                      className="rounded-2xl bg-[#FCF9F2] border border-[#DFD8CA] overflow-hidden shadow-xs"
                    >
                      <button
                        type="button"
                        onClick={() => toggleLetter(att.id)}
                        className="w-full p-4 flex items-center justify-between text-left hover:bg-[#F5EFE2] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[#A9383B] text-white flex items-center justify-center shadow-xs shrink-0">
                            <Mail className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-widest text-[#A9383B] font-bold block">
                              Carta íntima sellada
                            </span>
                            <p className="text-sm font-serif font-semibold text-[#2B4C3E] truncate">
                              {att.title || 'Ábrela cuando estés a solas'}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#2B4C3E] underline shrink-0 ml-2">
                          {isOpen ? 'Doblar' : 'Abrir sobre'}
                        </span>
                      </button>

                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="px-5 pb-5 pt-3 border-t border-dashed border-[#DFD8CA] space-y-3"
                          >
                            <p className="font-serif text-sm leading-relaxed text-[#2C3A33] whitespace-pre-line">
                              {att.content_text}
                            </p>

                            <div className="pt-2 flex justify-end">
                              {renderDownloadButton(att, 'Guardar carta')}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                }

                // 6. DOCUMENTO / PDF / ENTRADAS (CON DESCARGA DIRECTA FORZADA)
                if (att.type === 'doc') {
                  return (
                    <div
                      key={att.id}
                      className="rounded-2xl bg-white border border-[#DFD8CA] p-4 flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#2B4C3E]/10 text-[#2B4C3E] flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#2B4C3E] truncate">
                            {att.title || att.file_name || 'Documento sorpresa'}
                          </p>
                          <p className="text-[11px] text-[#6E776B] truncate">
                            {att.content_text ||
                              formatFileSize(att.file_size_bytes)}
                          </p>
                        </div>
                      </div>

                      {renderDownloadButton(att, 'Descargar')}
                    </div>
                  );
                }

                // 7. REGALO / VALE DE PAREJA
                if (att.type === 'gift') {
                  const isRedeemed = Boolean(redeemedGifts[att.id]);
                  return (
                    <div
                      key={att.id}
                      className="rounded-2xl bg-gradient-to-br from-[#A9383B] to-[#7D2427] text-[#F7F3EA] p-4 space-y-3 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-bold text-rose-100">
                          <Gift className="w-4 h-4" />
                          Regalo / Vale Especial
                        </span>
                        <Heart className="w-4 h-4 fill-rose-200 text-rose-200" />
                      </div>
                      <p className="text-base font-serif font-semibold">
                        {att.title}
                      </p>
                      {att.content_text && (
                        <p className="text-xs text-rose-100/90 leading-relaxed">
                          {att.content_text}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleRedeem(att.id)}
                        className="w-full py-2.5 rounded-xl bg-[#F7F3EA] text-[#A9383B] text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        {isRedeemed ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                            <span>¡Vale reclamado! Avísale a {senderName}</span>
                          </>
                        ) : (
                          <span>Canjear este regalo ahora</span>
                        )}
                      </button>
                    </div>
                  );
                }

                return null;
              })}
            </div>
          ) : (
            !day.message && (
              <p className="text-center text-xs text-[#6E776B] py-6">
                Aún no se han añadido adjuntos a este día.
              </p>
            )
          )}
        </div>
      </motion.div>
    </div>
  );
}
