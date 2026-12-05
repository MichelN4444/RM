'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  Sparkles,
  Mail,
  Lock,
  User,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import {
  signInWithMagicLinkAction,
  signInWithPasswordAction,
} from '@/app/actions/couple-actions';

type AuthMode = 'magic-link' | 'password' | 'signup';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('magic-link');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      if (mode === 'magic-link') {
        const res = await signInWithMagicLinkAction(email);
        if (!res.ok) {
          setFeedback({
            type: 'error',
            text: res.error || 'No se pudo enviar el enlace.',
          });
          return;
        }
        setFeedback({
          type: 'success',
          text:
            res.message ||
            'Enlace mágico enviado. Revisa la bandeja de entrada en tu teléfono.',
        });
        return;
      }

      const res = await signInWithPasswordAction(
        email,
        password,
        mode === 'signup',
        fullName
      );

      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: res.error || 'Credenciales inválidas.',
        });
        return;
      }

      if ('needsEmailConfirmation' in res && res.needsEmailConfirmation) {
        setFeedback({
          type: 'success',
          text:
            res.message ||
            'Cuenta creada. Revisa tu correo para confirmar tu cuenta.',
        });
        return;
      }

      router.push(res.redirectTo || '/onboarding');
    });
  };

  return (
    <main className="min-h-dvh bg-[#FAF7F5] text-[#2C2220] flex flex-col justify-between px-5 py-8 max-w-md mx-auto">
      {/* Encabezado íntimo */}
      <div className="pt-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#8C4A52]/10 text-[#8C4A52] text-xs font-medium">
          <ShieldCheck className="w-3.5 h-3.5" />
          Espacio privado encriptado por pareja
        </div>
        <h1 className="mt-5 text-3xl font-serif tracking-tight text-[#231917]">
          Nuestra Historia
        </h1>
        <p className="mt-1.5 text-sm text-[#6E5D59] leading-relaxed">
          Un refugio íntimo para guardar nuestros días, recuerdos, citas y
          conversaciones que importan.
        </p>
      </div>

      {/* Tarjeta de Autenticación */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-6 bg-white rounded-3xl p-6 shadow-[0_12px_40px_-12px_rgba(140,74,82,0.12)] border border-[#EFE6E2]"
      >
        {/* Selector de método */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F5EFEA] text-xs font-medium mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('magic-link');
              setFeedback(null);
            }}
            className={`py-2.5 rounded-xl transition-all ${
              mode === 'magic-link'
                ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                : 'text-[#6E5D59]'
            }`}
          >
            Magic Link
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('password');
              setFeedback(null);
            }}
            className={`py-2.5 rounded-xl transition-all ${
              mode === 'password'
                ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                : 'text-[#6E5D59]'
            }`}
          >
            Contraseña
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setFeedback(null);
            }}
            className={`py-2.5 rounded-xl transition-all ${
              mode === 'signup'
                ? 'bg-white text-[#8C4A52] shadow-xs font-semibold'
                : 'text-[#6E5D59]'
            }`}
          >
            Crear Cuenta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <AnimatePresence mode="popLayout">
            {mode === 'signup' && (
              <motion.div
                key="fullname-field"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
              >
                <label className="block text-xs font-medium text-[#5C4B47] mb-1.5">
                  Tu nombre o apodo cariñoso
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#9A8883] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. Mateo / Sofía"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div>
            <label className="block text-xs font-medium text-[#5C4B47] mb-1.5">
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#9A8883] absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
              />
            </div>
          </div>

          <AnimatePresence mode="popLayout">
            {mode !== 'magic-link' && (
              <motion.div
                key="password-field"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
              >
                <label className="block text-xs font-medium text-[#5C4B47] mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#9A8883] absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FAF7F5] border border-[#E6DAD5] text-sm focus:outline-none focus:border-[#8C4A52]"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl text-xs flex items-start gap-2.5 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  : 'bg-rose-50 text-rose-900 border border-rose-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#8C4A52] hover:bg-[#773B43] active:scale-[0.99] text-white font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-[#8C4A52]/20 disabled:opacity-60"
          >
            {isPending ? (
              <span>Conectando de forma segura...</span>
            ) : mode === 'magic-link' ? (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Enviar Enlace Mágico</span>
              </>
            ) : mode === 'signup' ? (
              <>
                <span>Crear cuenta y vincular pareja</span>
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <span>Entrar a Nuestra Historia</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-[#F2EAE6] flex items-center justify-between text-xs text-[#7D6C67]">
          <span>¿Quieres probar la experiencia primero?</span>
          <button
            type="button"
            onClick={() => router.push('/onboarding')}
            className="text-[#8C4A52] font-semibold underline underline-offset-4"
          >
            Ver flujo de código →
          </button>
        </div>
      </motion.div>

      <footer className="text-center text-xs text-[#9A8883] flex items-center justify-center gap-1.5">
        <Heart className="w-3.5 h-3.5 text-[#8C4A52] fill-[#8C4A52]" />
        <span>Diseñado para iOS & Android · Multi-tenant RLS</span>
      </footer>
    </main>
  );
}
