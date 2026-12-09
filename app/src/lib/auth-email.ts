import nodemailer from "nodemailer";

type AuthEmail = { to: string; subject: string; text: string };

export async function sendAuthEmail({ to, subject, text }: AuthEmail) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, AUTH_EMAIL_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !AUTH_EMAIL_FROM) {
    throw new Error("邮箱验证和密码找回需要先配置 SMTP 邮件服务。");
  }

  const port = Number(SMTP_PORT ?? 587);
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });

  await transporter.sendMail({ from: AUTH_EMAIL_FROM, to, subject, text });
}
