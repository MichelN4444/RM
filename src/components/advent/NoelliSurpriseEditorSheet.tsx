'use client';

import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ImagePlus,
  Video,
  Mic,
  Music,
  Mail,
  FileText,
  Gift,
  Lightbulb,
  Eye,
  Check,
  Trash2,
  Square,
  Upload,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  ADVENT_SURPRISE_IDEAS,
  formatFileSize,
  parseMusicLink,
} from '@/lib/advent-utils';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { AdventSurpriseRevealModal } from './AdventSurpriseRevealModal';
import type {
  AdventAttachment,
  AdventAttachmentType,
  AdventDay,
} from '@/types/database';

interface NoelliSurpriseEditorSheetProps {
  day: AdventDay;
  partnerName: string;
  myName: string;
  onSave: (updatedDay: AdventDay) => void;
  onClose: () => void;
}

export function NoelliSurpriseEditorSheet({
  day,
  partnerName,
  myName,
  onSave,
  onClose,
}: NoelliSurpriseEditorSheetProps) {
  const [title, setTitle] = useState(day.title || '');
  const [message, setMessage] = useState(day.message || '');
  const [attachments, setAttachments] = useState<AdventAttachment[]>(
    day.attachments || []
  );

  // Sub-paneles interactivos para añadir cada tipo de contenido
  const [activeComposer, setActiveComposer] =
    useState<AdventAttachmentType | null>(null);
  const [showIdeas, setShowIdeas] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);

  // Campos temporales del compositor activo
  const [itemTitle, setItemTitle] = useState('');
  const [itemText, setItemText] = useState('');
  const [musicUrl, setMusicUrl] = useState('');

  // Grabadora de voz integrada (Web Audio / MediaRecorder)
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const resetComposerFields = () => {
    setItemTitle('');
    setItemText('');
    setMusicUrl('');
    setActiveComposer(null);
  };

  // Subida híbrida: Supabase Storage en producción o URL local inmediata en modo Demo
  const uploadOrReadLocalFile = async (file: File): Promise<string> => {
    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${day.relationship_id}/advent/day-${day.day_number}/${Date.now()}_${safeName}`;
        const { error } = await supabase.storage
          .from('couple-media')
          .upload(path, file, { upsert: false });

        if (!error) {
          const { data } = await supabase.storage
            .from('couple-media')
            .createSignedUrl(path, 60 * 60 * 24 * 365);
          if (data?.signedUrl) return data.signedUrl;
        }
      } catch {
        // Fallback local si falla red
      }
    }

    // En modo interactivo local: DataURL para persistencia ligera (< 3.5MB) o Blob URL para videos pesados
    if (file.size <= 3.5 * 1024 * 1024) {
      return await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
    }
    return URL.createObjectURL(file);
  };

  const handleFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'photo' | 'video' | 'audio' | 'doc'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingFile(true);
    const url = await uploadOrReadLocalFile(file);
    setIsUploadingFile(false);

    const defaultLabels: Record<'photo' | 'video' | 'audio' | 'doc', string> = {
      photo: 'Foto especial',
      video: 'Vídeo para ti',
      audio: 'Audio dedicado',
      doc: file.name,
    };

    const newAtt: AdventAttachment = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      day_id: day.id,
      calendar_id: day.calendar_id,
      relationship_id: day.relationship_id,
      type,
      title: itemTitle.trim() || defaultLabels[type],
      content_text: itemText.trim() || null,
      media_url: url,
      external_url: null,
      music_provider: null,
      file_name: file.name,
      file_size_bytes: file.size,
      mime_type: file.type,
      duration_seconds: null,
      sort_order: attachments.length,
      created_at: new Date().toISOString(),
    };

    setAttachments((prev) => [...prev, newAtt]);
    resetComposerFields();
  };

  // Iniciar grabación de nota de voz desde el micrófono del móvil/PC
  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      setRecordingSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);

        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const voiceFile = new File([blob], `nota-voz-dia-${day.day_number}.webm`, {
          type: 'audio/webm',
        });
        const audioUrl = await uploadOrReadLocalFile(voiceFile);

        const newAtt: AdventAttachment = {
          id: `att-voice-${Date.now()}`,
          day_id: day.id,
          calendar_id: day.calendar_id,
          relationship_id: day.relationship_id,
          type: 'audio',
          title: itemTitle.trim() || `Nota de voz de ${myName}`,
          content_text: itemText.trim() || null,
          media_url: audioUrl,
          external_url: null,
          music_provider: null,
          file_name: voiceFile.name,
          file_size_bytes: blob.size,
          mime_type: 'audio/webm',
          duration_seconds: Math.max(1, recordingSeconds),
          sort_order: attachments.length,
          created_at: new Date().toISOString(),
        };

        setAttachments((prev) => [...prev, newAtt]);
        setIsRecording(false);
        resetComposerFields();
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      alert(
        'Permite el acceso al micrófono en tu navegador o sube un archivo de audio desde tu teléfono.'
      );
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
  };

  const handleAddMusicLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!musicUrl.trim()) return;
    const parsed = parseMusicLink(musicUrl);

    const newAtt: AdventAttachment = {
      id: `att-music-${Date.now()}`,
      day_id: day.id,
      calendar_id: day.calendar_id,
      relationship_id: day.relationship_id,
      type: 'music',
      title: itemTitle.trim() || `Canción en ${parsed.providerLabel}`,
      content_text: itemText.trim() || null,
      media_url: null,
      external_url: parsed.cleanUrl,
      music_provider: parsed.provider,
      file_name: null,
      file_size_bytes: null,
      mime_type: null,
      duration_seconds: null,
      sort_order: attachments.length,
      created_at: new Date().toISOString(),
    };

    setAttachments((prev) => [...prev, newAtt]);
    resetComposerFields();
  };

  const handleAddLetterOrGift = (
    e: React.FormEvent,
    type: 'letter' | 'gift'
  ) => {
    e.preventDefault();
    if (!itemText.trim() && !itemTitle.trim()) return;

    const newAtt: AdventAttachment = {
      id: `att-${type}-${Date.now()}`,
      day_id: day.id,
      calendar_id: day.calendar_id,
      relationship_id: day.relationship_id,
      type,
      title:
        itemTitle.trim() ||
        (type === 'letter'
          ? `Carta del Día ${day.day_number}`
          : 'Vale sorpresa especial'),
      content_text: itemText.trim(),
      media_url: null,
      external_url: null,
      music_provider: null,
      file_name: null,
      file_size_bytes: null,
      mime_type: null,
      duration_seconds: null,
      sort_order: attachments.length,
      created_at: new Date().toISOString(),
    };

    setAttachments((prev) => [...prev, newAtt]);
    resetComposerFields();
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const buildUpdatedDay = (): AdventDay => ({
    ...day,
    title: title.trim() || null,
    message: message.trim() || null,
    is_ready: Boolean(
      title.trim() || message.trim() || attachments.length > 0
    ),
    attachments,
  });

  const handleSaveSurprise = () => {
    onSave(buildUpdatedDay());
  };

  const parsedMusicPreview = musicUrl.trim() ? parseMusicLink(musicUrl) : null;

  const formattedUnlock = new Date(
    `${day.unlock_date}T00:00:00`
  ).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'long',
  });

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 48 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 48 }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          className="w-full max-w-md h-[93dvh] sm:h-auto sm:max-h-[92dvh] bg-[#F7F3EA] text-[#2B4C3E] rounded-t-[32px] sm:rounded-[32px] shadow-2xl border border-[#E2DBD0] flex flex-col overflow-hidden"
        >
          {/* Barra Superior Inspirada en Noelli */}
          <div className="px-5 py-4 flex items-center justify-between border-b border-[#E7E0D3] shrink-0">
            <div className="w-16" />
            <h2 className="text-base font-bold tracking-tight text-[#2B4C3E]">
              Tu sorpresa
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-full border border-[#DFD8CA] bg-[#FAF7F0] text-[#A9383B] text-xs font-semibold hover:bg-[#EFE9DC] transition-colors"
            >
              Cerrar
            </button>
          </div>

          {/* Cuerpo Desplazable */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
            {/* Encabezado Día + Candado de Fecha */}
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-3xl font-serif font-semibold text-[#2B4C3E]">
                Día {day.day_number}
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A6B60] bg-[#EAEEE8] px-2.5 py-1 rounded-full">
                <Lock className="w-3 h-3 text-[#A9383B]" />
                Abre para {partnerName}: {formattedUnlock}
              </span>
            </div>

            {/* Caja de Mensaje Estilo Noelli */}
            <div className="rounded-xl border border-[#DDD6C7] bg-[#FBF8F1] p-4 space-y-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Título opcional (ej. Abre esto con tu café de la mañana)"
                className="w-full pb-2.5 border-b border-[#E3DDD0] bg-transparent text-xs font-medium text-[#2B4C3E] placeholder:text-[#8E897E] focus:outline-none"
              />
              <div>
                <label className="block text-xs font-medium text-[#6B7065] mb-1.5">
                  Mensaje de este día
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Escribe algo que solo tú podrías decirle."
                  className="w-full bg-transparent font-serif text-lg leading-snug text-[#3B3933] placeholder:text-[#78746A] focus:outline-none resize-none"
                />
              </div>
            </div>

            {/* Sección: Añade algo especial + Botón Ideas */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-[#2B4C3E]">
                  Añade algo especial
                </h4>
                <button
                  type="button"
                  onClick={() => setShowIdeas((v) => !v)}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#2B4C3E] hover:opacity-80"
                >
                  <Lightbulb className="w-4 h-4 text-[#B23A3B]" />
                  <span>Ideas</span>
                </button>
              </div>

              {/* Drawer de Ideas Románticas al pulsar 💡 Ideas */}
              <AnimatePresence>
                {showIdeas && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-3.5 rounded-2xl bg-[#EFECE3] border border-[#DDD6C7] space-y-2.5 mb-2">
                      <div className="flex items-center justify-between text-xs font-bold text-[#2B4C3E]">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-[#A9383B]" />
                          Inspiración rápida (toca una para usarla)
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowIdeas(false)}
                          className="text-[#A9383B]"
                        >
                          Ocultar
                        </button>
                      </div>
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {ADVENT_SURPRISE_IDEAS.map((idea) => (
                          <button
                            key={idea.id}
                            type="button"
                            onClick={() => {
                              if (!message.trim()) {
                                setMessage(idea.messageSuggestion);
                              }
                              setActiveComposer(idea.category);
                              setShowIdeas(false);
                            }}
                            className="w-full text-left p-2.5 rounded-xl bg-[#FAF7F0] hover:bg-white border border-[#E2DBD0] transition-colors"
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#A9383B]">
                              {idea.badge}
                            </span>
                            <p className="text-xs font-medium text-[#2B4C3E] mt-0.5">
                              {idea.attachmentHint}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Cuadrícula de Tarjetas Táctiles (Sin restricciones PRO + Incluye Docs) */}
              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    ['photo', 'Foto', 'Galería', ImagePlus],
                    ['video', 'Vídeo', 'Clip / Móvil', Video],
                    ['audio', 'Audio', 'Voz / MP3', Mic],
                    ['music', 'Música', 'Spotify · iMusic', Music],
                    ['letter', 'Carta', 'Sobre sellado', Mail],
                    ['doc', 'Docs', 'PDF · Boletos', FileText],
                  ] as [
                    AdventAttachmentType,
                    string,
                    string,
                    React.ComponentType<{ className?: string }>
                  ][]
                ).map(([type, label, sub, Icon]) => {
                  const isSelected = activeComposer === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() =>
                        setActiveComposer(isSelected ? null : type)
                      }
                      className={`py-4 px-2 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all border ${
                        isSelected
                          ? 'bg-[#2B4C3E] text-[#F7F3EA] border-[#2B4C3E] shadow-sm'
                          : 'bg-[#EBEEE8] text-[#2B4C3E] border-transparent hover:border-[#C8D3C6]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-sm font-medium leading-none">
                        {label}
                      </span>
                      <span
                        className={`text-[10px] ${
                          isSelected ? 'text-[#D3DDD5]' : 'text-[#6D7A70]'
                        }`}
                      >
                        {sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Séptima tarjeta complementaria: Regalo / Vale Romántico */}
              <button
                type="button"
                onClick={() =>
                  setActiveComposer(activeComposer === 'gift' ? null : 'gift')
                }
                className={`w-full py-3 px-4 rounded-2xl flex items-center justify-center gap-2 text-sm font-medium transition-all border ${
                  activeComposer === 'gift'
                    ? 'bg-[#2B4C3E] text-[#F7F3EA] border-[#2B4C3E]'
                    : 'bg-[#EBEEE8] text-[#2B4C3E] border-transparent hover:border-[#C8D3C6]'
                }`}
              >
                <Gift className="w-4 h-4" />
                <span>Añadir Regalo o Vale Canjeable de Pareja</span>
              </button>

              {/* Sub-Formularios Dinámicos según el Tipo de Adjunto Elegido */}
              <AnimatePresence mode="wait">
                {activeComposer && (
                  <motion.div
                    key={activeComposer}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="rounded-2xl bg-[#FAF7F0] border border-[#D8D0C1] p-4 space-y-3 shadow-xs"
                  >
                    {/* COMPOSITOR DE MÚSICA (SPOTIFY / APPLE MUSIC - iMUSIC) */}
                    {activeComposer === 'music' && (
                      <form onSubmit={handleAddMusicLink} className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#2B4C3E]">
                            Enlace de Spotify o Apple Music (iMusic)
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAEEE8] text-[#2B4C3E] font-semibold">
                            Reproductor integrado
                          </span>
                        </div>

                        <input
                          type="url"
                          required
                          value={musicUrl}
                          onChange={(e) => setMusicUrl(e.target.value)}
                          placeholder="https://open.spotify.com/track/... o https://music.apple.com/..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DDD6C7] text-xs text-[#2B4C3E] focus:outline-none focus:border-[#2B4C3E]"
                        />

                        <input
                          type="text"
                          value={itemTitle}
                          onChange={(e) => setItemTitle(e.target.value)}
                          placeholder="Título o nombre de la canción (opcional)"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DDD6C7] text-xs"
                        />

                        <input
                          type="text"
                          value={itemText}
                          onChange={(e) => setItemText(e.target.value)}
                          placeholder="Dedicatoria breve (ej. Escúchala en el minuto 1:24 ♥)"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DDD6C7] text-xs"
                        />

                        {parsedMusicPreview?.embedUrl && (
                          <div className="pt-1">
                            <p className="text-[10px] text-[#6B7065] mb-1">
                              Vista previa detectada ({parsedMusicPreview.providerLabel}):
                            </p>
                            <iframe
                              title="Vista previa musical"
                              src={parsedMusicPreview.embedUrl}
                              width="100%"
                              height={152}
                              allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                              className="rounded-xl border-0 w-full"
                            />
                          </div>
                        )}

                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-[#2B4C3E] text-white text-xs font-semibold"
                        >
                          Adjuntar canción a este día
                        </button>
                      </form>
                    )}

                    {/* COMPOSITOR DE AUDIO (GRABAR VOZ EN VIVO O SUBIR ARCHIVO) */}
                    {activeComposer === 'audio' && (
                      <div className="space-y-3">
                        <span className="text-xs font-bold text-[#2B4C3E] block">
                          Grabar nota de voz o subir audio
                        </span>

                        <input
                          type="text"
                          value={itemTitle}
                          onChange={(e) => setItemTitle(e.target.value)}
                          placeholder="Título del audio (ej. Buenos días, mi amor)"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DDD6C7] text-xs"
                        />

                        <div className="grid grid-cols-2 gap-2.5">
                          {!isRecording ? (
                            <button
                              type="button"
                              onClick={startVoiceRecording}
                              className="py-3 px-3 rounded-xl bg-[#A9383B] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                            >
                              <Mic className="w-4 h-4" />
                              <span>Grabar voz ahora</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={stopVoiceRecording}
                              className="py-3 px-3 rounded-xl bg-rose-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 animate-pulse"
                            >
                              <Square className="w-3.5 h-3.5 fill-current" />
                              <span>Detener ({recordingSeconds}s)</span>
                            </button>
                          )}

                          <label className="cursor-pointer py-3 px-3 rounded-xl bg-[#2B4C3E] text-white text-xs font-semibold flex items-center justify-center gap-1.5">
                            <Upload className="w-4 h-4" />
                            <span>Subir MP3/M4A</span>
                            <input
                              type="file"
                              accept="audio/*"
                              onChange={(e) => handleFileSelected(e, 'audio')}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* COMPOSITOR DE FOTO / VÍDEO / DOCUMENTO (PDF, DOCS) */}
                    {(activeComposer === 'photo' ||
                      activeComposer === 'video' ||
                      activeComposer === 'doc') && (
                      <div className="space-y-3">
                        <span className="text-xs font-bold text-[#2B4C3E] block">
                          {activeComposer === 'photo' &&
                            'Subir fotografía especial'}
                          {activeComposer === 'video' &&
                            'Subir vídeo desde tu teléfono'}
                          {activeComposer === 'doc' &&
                            'Adjuntar Documento (PDF, entradas, carta Word, itinerario)'}
                        </span>

                        <input
                          type="text"
                          value={itemTitle}
                          onChange={(e) => setItemTitle(e.target.value)}
                          placeholder={
                            activeComposer === 'doc'
                              ? 'Nombre del documento (ej. Boletos Concierto / Menú Secreto)'
                              : 'Título o pie de foto/vídeo'
                          }
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DDD6C7] text-xs"
                        />

                        <input
                          type="text"
                          value={itemText}
                          onChange={(e) => setItemText(e.target.value)}
                          placeholder="Nota adicional (opcional)"
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DDD6C7] text-xs"
                        />

                        <label className="cursor-pointer w-full py-3.5 px-4 rounded-xl border-2 border-dashed border-[#B7C4B6] bg-[#EBEEE8]/60 hover:bg-[#EBEEE8] text-[#2B4C3E] text-xs font-semibold flex items-center justify-center gap-2 transition-colors">
                          <Upload className="w-4 h-4" />
                          <span>
                            {isUploadingFile
                              ? 'Procesando archivo...'
                              : activeComposer === 'photo'
                              ? 'Seleccionar foto de mi galería'
                              : activeComposer === 'video'
                              ? 'Seleccionar vídeo (.mp4 / .mov)'
                              : 'Seleccionar PDF o Documento (.pdf, .docx, .txt)'}
                          </span>
                          <input
                            type="file"
                            accept={
                              activeComposer === 'photo'
                                ? 'image/*'
                                : activeComposer === 'video'
                                ? 'video/*'
                                : '.pdf,.doc,.docx,.txt,application/pdf'
                            }
                            onChange={(e) =>
                              handleFileSelected(e, activeComposer)
                            }
                            className="hidden"
                          />
                        </label>
                      </div>
                    )}

                    {/* COMPOSITOR DE CARTA O REGALO */}
                    {(activeComposer === 'letter' ||
                      activeComposer === 'gift') && (
                      <form
                        onSubmit={(e) =>
                          handleAddLetterOrGift(e, activeComposer)
                        }
                        className="space-y-3"
                      >
                        <span className="text-xs font-bold text-[#2B4C3E] block">
                          {activeComposer === 'letter'
                            ? 'Redactar carta en sobre lacrado'
                            : 'Crear Regalo o Vale Romántico'}
                        </span>

                        <input
                          type="text"
                          required
                          value={itemTitle}
                          onChange={(e) => setItemTitle(e.target.value)}
                          placeholder={
                            activeComposer === 'letter'
                              ? 'Encabezado del sobre (ej. Léeme cuando me extrañes)'
                              : 'Ej. Vale por desayuno en la cama + masaje'
                          }
                          className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DDD6C7] text-xs"
                        />

                        <textarea
                          rows={4}
                          required
                          value={itemText}
                          onChange={(e) => setItemText(e.target.value)}
                          placeholder={
                            activeComposer === 'letter'
                              ? 'Escribe tu carta completa aquí...'
                              : 'Describe las instrucciones o pista para encontrar su regalo físico...'
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DDD6C7] text-xs font-serif"
                        />

                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-[#2B4C3E] text-white text-xs font-semibold"
                        >
                          {activeComposer === 'letter'
                            ? 'Sellar carta y adjuntar'
                            : 'Adjuntar regalo al día'}
                        </button>
                      </form>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Lista de Adjuntos de Este Día */}
            <div className="space-y-2.5 pb-2">
              <h4 className="text-base font-bold text-[#2B4C3E]">
                Adjuntos de este día
              </h4>

              {attachments.length === 0 ? (
                <p className="text-xs text-[#6B7065]">
                  Guardado en este dispositivo · Sin adjuntos extra todavía
                </p>
              ) : (
                <div className="space-y-2">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="p-3 rounded-2xl bg-[#EBEEE8] border border-[#D8E0D5] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-[#A9383B] block">
                          {att.type === 'music'
                            ? `Música (${
                                att.music_provider === 'apple_music'
                                  ? 'Apple Music / iMusic'
                                  : 'Spotify'
                              })`
                            : att.type === 'doc'
                            ? 'Documento / PDF'
                            : att.type === 'audio'
                            ? 'Audio / Voz'
                            : att.type === 'video'
                            ? 'Vídeo'
                            : att.type === 'photo'
                            ? 'Fotografía'
                            : att.type === 'letter'
                            ? 'Carta Sellada'
                            : 'Regalo / Vale'}
                        </span>
                        <p className="text-xs font-semibold text-[#2B4C3E] truncate">
                          {att.title || att.file_name || 'Sorpresa adjunta'}
                        </p>
                        {att.file_size_bytes && (
                          <span className="text-[10px] text-[#6B7065]">
                            {formatFileSize(att.file_size_bytes)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeAttachment(att.id)}
                        aria-label="Eliminar adjunto"
                        className="p-2 rounded-xl text-[#A9383B] hover:bg-white/70 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <p className="text-[11px] text-[#6B7065] pt-1">
                    Guardado en este dispositivo y encriptado con candado por fecha
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Barra Inferior Fija Estilo Noelli: Ojo de Vista Previa + Botón Carmesí Guardar */}
          <div className="px-5 py-4 border-t border-[#E5DFD3] bg-[#F7F3EA] flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              title="Ver cómo lo recibirá tu pareja"
              aria-label="Vista previa de la sorpresa"
              className="w-12 h-12 rounded-2xl bg-[#EBEEE8] hover:bg-[#DFE5DC] text-[#2B4C3E] flex items-center justify-center shrink-0 transition-colors"
            >
              <Eye className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleSaveSurprise}
              className="flex-1 h-12 px-5 rounded-2xl bg-[#A9383B] hover:bg-[#922E31] active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-between shadow-md shadow-[#A9383B]/25 transition-all"
            >
              <span>Guardar sorpresa</span>
              <Check className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* Modal de Vista Previa al pulsar el ícono del Ojo */}
      <AnimatePresence>
        {showPreviewModal && (
          <AdventSurpriseRevealModal
            day={buildUpdatedDay()}
            senderName={myName}
            isPreviewMode
            onClose={() => setShowPreviewModal(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
