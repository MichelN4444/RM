'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HeartHandshake,
  KeyRound,
  Copy,
  Check,
  Share2,
  CalendarHeart,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import {
  createCoupleSpaceAction,
  joinCoupleByCodeAction,
} from '@/app/actions/couple-actions';

export default function CoupleOnboardingPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [title, setTitle] = useState('Nuestra Historia');
  const [meetingDate, setMeetingDate] = useState('2026-10-22');
  const [areOfficialPartners, setAreOfficialPartners] = useState(false);
  const [anniversaryDate, setAnniversaryDate] = useState('2026-12-05');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCreateSpace = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await createCoupleSpaceAction({
        title,
        meetingDate,
        anniversaryDate: areOfficialPartners ? anniversaryDate : null,
      });

      if (!res.ok) {
        setError(res.error || 'No se pudo crear el espacio.');
        return;
      }

      setGeneratedCode(res.data?.code_invite || 'NH-4K9V2M');
    });
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await joinCoupleByCodeAction(inviteCodeInput);
      if (!res.ok) {
        setError(res.error || 'Código no encontrado o ya utilizado.');
        return;
      }

      router.push('/');
    });
  };

  const copyCode = async () => {
    if (!generatedCode) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(generatedCode);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Silencioso en HTTP sin SSL
    }
  };

  const shareWithPartner = async () => {
    if (!generatedCode) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Únete a Nuestra Historia',
          text: `Creé nuestro refugio privado en Nuestra Historia. Entra con nuestro código único: ${generatedCode}`,
          url: window.location.origin,
        });
      } catch {
        // Cancelado por el usuario
      }
    } else {
      await copyCode();
    }
  };

  return (
    <main className="min-h-dvh bg-[#FAF7F5] text-[#2C2220] px-5 py-8 max-w-md mx-auto flex flex-col justify-between">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#8C4A52]/10 text-[#8C4A52] text-xs font-medium">
          <HeartHandshake className="w-3.5 h-3.5" />
          Vinculación privada exclusiva 1 a 1
        </div>

        <h1 className="mt-4 text-2xl font-serif text-[#231917]">
          Conecten sus teléfonos
        </h1>
        <p className="mt-1 text-sm text-[#6E5D59]">
          Uno crea el espacio con sus fechas clave y el otro ingresa el código
          de invitación para sincronizar ambos perfiles.
        </p>

        {/* Selector Crear vs Ingresar Código */}
        <div className="mt-6 grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#F2EAE6] text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError(null);
            }}
            className={`py-2.5 rounded-xl transition-all ${
              tab === 'create'
                ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                : 'text-[#6E5D59]'
            }`}
          >
            1. Crear espacio
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('join');
              setError(null);
            }}
            className={`py-2.5 rounded-xl transition-all ${
              tab === 'join'
                ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                : 'text-[#6E5D59]'
            }`}
          >
            2. Tengo un código
          </button>
        </div>

        <div className="mt-5 bg-white rounded-3xl p-6 shadow-[0_12px_40px_-12px_rgba(140,74,82,0.12)] border border-[#EFE6E2]">
          <AnimatePresence mode="wait">
            {tab === 'create' ? (
              generatedCode ? (
                <motion.div
                  key="code-generated"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center space-y-5"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#8C4A52]/10 text-[#8C4A52] flex items-center justify-center mx-auto">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-serif text-[#231917]">
                      ¡Espacio creado con éxito!
                    </h2>
                    <p className="text-xs text-[#6E5D59] mt-1">
                      Comparte este código único con tu pareja para que vincule
                      su cuenta desde su teléfono:
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FAF7F5] border-2 border-dashed border-[#D8C3BC]">
                    <span className="text-xs uppercase tracking-widest text-[#8C4A52] block mb-1">
                      Código de pareja
                    </span>
                    <p className="text-2xl font-mono font-bold tracking-widest text-[#231917]">
                      {generatedCode}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={copyCode}
                      className="py-3 px-4 rounded-2xl border border-[#E6DAD5] bg-[#FAF7F5] text-xs font-semibold text-[#4A3B38] flex items-center justify-center gap-1.5"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span>¡Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copiar código</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={shareWithPartner}
                      className="py-3 px-4 rounded-2xl bg-[#2C2220] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Enviar a mi pareja</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => router.push('/')}
                    className="w-full py-3.5 rounded-2xl bg-[#8C4A52] text-white text-sm font-medium flex items-center justify-center gap-2"
                  >
                    <span>Ir al Dashboard de Nuestra Historia</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </motion.div>
              ) : (
                <motion.form
                  key="create-form"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  onSubmit={handleCreateSpace}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-medium text-[#5C4B47] mb-1.5">
                      Nombre de su bitácora
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#5C4B47] mb-1.5">
                      Día en que se conocieron
                    </label>
                    <div className="relative">
                      <CalendarHeart className="w-4 h-4 text-[#8C4A52] absolute left-3.5 top-3.5" />
                      <input
                        type="date"
                        required
                        value={meetingDate}
                        onChange={(e) => setMeetingDate(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label className="block text-xs font-medium text-[#5C4B47]">
                      ¿Ya son novios oficiales?
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F5EFEA] text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setAreOfficialPartners(false)}
                        className={`py-2 px-2.5 rounded-xl transition-all ${
                          !areOfficialPartners
                            ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                            : 'text-[#6E5D59]'
                        }`}
                      >
                        Aún no (saliendo)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAreOfficialPartners(true)}
                        className={`py-2 px-2.5 rounded-xl transition-all ${
                          areOfficialPartners
                            ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                            : 'text-[#6E5D59]'
                        }`}
                      >
                        Sí, ya somos novios
                      </button>
                    </div>

                    {areOfficialPartners ? (
                      <div>
                        <label className="block text-xs font-medium text-[#5C4B47] mb-1.5">
                          Fecha de inicio de noviazgo (puedes editarla después)
                        </label>
                        <div className="relative">
                          <CalendarHeart className="w-4 h-4 text-[#8C4A52] absolute left-3.5 top-3.5" />
                          <input
                            type="date"
                            required
                            value={anniversaryDate}
                            onChange={(e) => setAnniversaryDate(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#6E5D59] bg-[#FAF7F5] border border-[#E9DFDA] rounded-2xl p-3 leading-relaxed">
                        ¡Qué emoción! Contaremos el tiempo exacto desde que se
                        conocieron y cuando den el siguiente paso podrán activar
                        su fecha de noviazgo con 1 toque desde el inicio ♥
                      </p>
                    )}
                  </div>

                  {error && (
                    <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-full py-3.5 px-5 rounded-2xl bg-[#8C4A52] hover:bg-[#773B43] text-white text-sm font-medium flex items-center justify-center gap-2 transition-all shadow-md shadow-[#8C4A52]/20"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isPending
                        ? 'Generando código único...'
                        : 'Crear espacio y generar código'}
                    </span>
                  </button>
                </motion.form>
              )
            ) : (
              <motion.form
                key="join-form"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onSubmit={handleJoinByCode}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-[#5C4B47] mb-1.5">
                    Código compartido por tu pareja
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#8C4A52] absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      required
                      placeholder="Ej. NH-4K9V2M"
                      value={inviteCodeInput}
                      onChange={(e) =>
                        setInviteCodeInput(e.target.value.toUpperCase())
                      }
                      className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] font-mono uppercase tracking-wider text-sm focus:outline-none focus:border-[#8C4A52]"
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[#7D6C67]">
                    Al vincularte, la política RLS bloqueará el código para que
                    nadie más pueda unirse a su relación.
                  </p>
                </div>

                {error && (
                  <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#8C4A52] hover:bg-[#773B43] text-white text-sm font-medium flex items-center justify-center gap-2 transition-all shadow-md shadow-[#8C4A52]/20"
                >
                  <span>
                    {isPending
                      ? 'Sincronizando perfiles...'
                      : 'Vincularme con mi pareja'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="pt-6 text-center">
        <button
          type="button"
          onClick={() => router.push('/')}
          className="text-xs text-[#6E5D59] hover:text-[#8C4A52] underline underline-offset-4"
        >
          Ir directamente al Dashboard Principal →
        </button>
      </div>
    </main>
  );
}
