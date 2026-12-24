import nodemailer from "nodemailer";

export type EmailMessage = {
  subject: string;
  text: string;
  html?: string;
};

export async function sendNotificationEmail(message: EmailMessage): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM;
  const to = process.env.NOTIFICATION_EMAIL_TO;

  if (!host || !user || !password || !from || !to) return false;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass: password }
  });

  await transporter.sendMail({
    from,
    to,
    subject: message.subject,
    text: message.text,
    html: message.html
  });

  return true;
}
