import nodemailer from 'nodemailer';

export interface NotificationEmailParams {
  to: string;
  subject: string;
  html: string;
}

/**
 * Envía correos de notificación 100% gratis usando:
 * 1) Gmail SMTP (preferido: funciona con cualquier destinatario usando Contraseña de Aplicación de Google, sin dominio propio)
 * 2) Resend API (respaldo si está configurada RESEND_API_KEY)
 */
export async function sendNotificationEmail(
  params: NotificationEmailParams
): Promise<{ sent: boolean; provider?: 'gmail' | 'resend'; error?: string }> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '').trim();

  if (gmailUser && gmailPass) {
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
      });

      await transporter.sendMail({
        from: `"Nuestra Historia 💌" <${gmailUser}>`,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });

      return { sent: true, provider: 'gmail' };
    } catch (err) {
      return {
        sent: false,
        provider: 'gmail',
        error: err instanceof Error ? err.message : 'Error al enviar por Gmail',
      };
    }
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const fromEmail =
        process.env.RESEND_FROM_EMAIL?.trim() ||
        'Nuestra Historia <onboarding@resend.dev>';

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          html: params.html,
        }),
      });

      if (!res.ok) {
        return {
          sent: false,
          provider: 'resend',
          error: `Resend status ${res.status}`,
        };
      }

      return { sent: true, provider: 'resend' };
    } catch (err) {
      return {
        sent: false,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Error al enviar por Resend',
      };
    }
  }

  return { sent: false };
}

export function isEmailNotificationsConfigured(): boolean {
  const hasGmail = Boolean(
    process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim()
  );
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  return hasGmail || hasResend;
}
