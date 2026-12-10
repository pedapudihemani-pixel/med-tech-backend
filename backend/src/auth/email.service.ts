import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import * as fs from 'fs';
import * as path from 'path';

export interface DispatchedEmail {
  id: string;
  to: string;
  recipientName: string;
  type: 'verification' | 'password_reset';
  subject: string;
  token: string;
  httpsLink: string;
  customSchemeLink: string;
  html: string;
  sentAt: string;
  deliveryStatus: 'delivered_smtp' | 'simulated_inbox' | 'smtp_failed';
  smtpError?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter | null = null;
  private readonly appDomain: string;
  private senderEmail: string;
  private dispatchedEmails: DispatchedEmail[] = [];
  private readonly storePath: string;

  constructor(private readonly configService: ConfigService) {
    this.storePath = path.join(process.cwd(), 'mailbox_store.json');
    this.loadStore();

    const rawDomain =
      this.configService.get<string>('APP_DEEP_LINK_DOMAIN') ||
      this.configService.get<string>('APP_URL') ||
      '';

    this.appDomain = rawDomain && !rawDomain.includes('app.medtech.com')
      ? rawDomain
      : 'http://192.168.1.49:3000';

    const user = this.configService.get<string>('SMTP_USER');
    this.senderEmail =
      this.configService.get<string>('SMTP_FROM') ||
      (user ? `"MED TECH Healthcare" <${user}>` : '"MED TECH Healthcare" <pedapudihemani@gmail.com>');

    this.initTransporter();
  }

  public initTransporter(passOverride?: string) {
    const host = this.configService.get<string>('SMTP_HOST') || 'smtp.gmail.com';
    const port = Number(this.configService.get<string>('SMTP_PORT') || 587);
    const user = this.configService.get<string>('SMTP_USER') || 'pedapudihemani@gmail.com';
    const pass = passOverride !== undefined
      ? passOverride
      : (this.configService.get<string>('SMTP_PASS') || '');

    if (host && user && pass.trim().length > 0) {
      try {
        if (host.includes('gmail') || host === 'smtp.gmail.com') {
          this.transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user, pass: pass.replace(/\s+/g, '') },
          });
        } else {
          this.transporter = nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            auth: { user, pass },
          });
        }
        this.logger.log(`[EmailService] Configured SMTP transport host=${host} user=${user}`);
      } catch (err) {
        this.transporter = null;
        this.logger.warn(`[EmailService] SMTP init failed, falling back to simulated mailer: ${err}`);
      }
    } else {
      this.transporter = null;
      this.logger.log(
        `[EmailService] SMTP credentials not set; running in development simulator mode. Verification and reset links are logged directly to console & /inbox.`,
      );
    }
  }

  public isSmtpConfigured(): boolean {
    return this.transporter !== null;
  }

  public getSmtpInfo() {
    return {
      host: this.configService.get<string>('SMTP_HOST') || 'smtp.gmail.com',
      user: this.configService.get<string>('SMTP_USER') || 'pedapudihemani@gmail.com',
      isConfigured: this.transporter !== null,
    };
  }

  private loadStore() {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        this.dispatchedEmails = JSON.parse(raw);
      }
    } catch {
      this.dispatchedEmails = [];
    }
  }

  private saveDispatchedEmail(email: DispatchedEmail) {
    this.dispatchedEmails.unshift(email);
    if (this.dispatchedEmails.length > 50) {
      this.dispatchedEmails = this.dispatchedEmails.slice(0, 50);
    }
    try {
      fs.writeFileSync(this.storePath, JSON.stringify(this.dispatchedEmails, null, 2), 'utf8');
    } catch (e) {
      this.logger.warn(`Failed to persist mailbox store: ${e}`);
    }
  }

  public getDispatchedEmails(): DispatchedEmail[] {
    return [...this.dispatchedEmails];
  }

  public getLatestEmailFor(email: string): DispatchedEmail | undefined {
    const normalized = email.trim().toLowerCase();
    return this.dispatchedEmails.find((e) => e.to.toLowerCase() === normalized);
  }

  /**
   * Builds the App Link (HTTPS) and Custom Scheme Link for email verification.
   */
  getVerificationLinks(token: string) {
    const cleanDomain = this.appDomain.replace(/\/+$/, '');
    return {
      httpsLink: `${cleanDomain}/verify-email?token=${encodeURIComponent(token)}`,
      customSchemeLink: `medtech://verify-email?token=${encodeURIComponent(token)}`,
    };
  }

  /**
   * Builds the App Link (HTTPS) and Custom Scheme Link for password reset.
   */
  getResetLinks(token: string, email?: string) {
    const cleanDomain = this.appDomain.replace(/\/+$/, '');
    const emailParam = email ? `&email=${encodeURIComponent(email)}` : '';
    return {
      httpsLink: `${cleanDomain}/reset-password?token=${encodeURIComponent(token)}${emailParam}`,
      customSchemeLink: `medtech://reset-password?token=${encodeURIComponent(token)}${emailParam}`,
    };
  }

  async sendVerificationEmail(email: string, token: string, userName?: string): Promise<boolean> {
    const { httpsLink, customSchemeLink } = this.getVerificationLinks(token);
    const displayName = userName || 'Medical Professional';
    const html = this.buildVerificationHtml(displayName, httpsLink, customSchemeLink, token);

    let deliveryStatus: 'delivered_smtp' | 'simulated_inbox' | 'smtp_failed' = 'simulated_inbox';
    let smtpError: string | undefined;

    this.logger.log(`
================================================================================
📧 [EMAIL VERIFICATION DISPATCHED]
To:           ${email}
Recipient:    ${displayName}
Token:        ${token}
App Link:     ${httpsLink}
Custom Link:  ${customSchemeLink}
Web Mailbox:  ${this.appDomain}/inbox
Expires In:   24 Hours
================================================================================`);

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: this.senderEmail,
          to: email,
          subject: 'Verify your MED TECH Healthcare Account',
          html,
        });
        deliveryStatus = 'delivered_smtp';
        this.logger.log(`[EmailService] Verification email delivered to ${email}`);
      } catch (err: any) {
        deliveryStatus = 'smtp_failed';
        smtpError = err?.message || String(err);
        this.logger.error(`[EmailService] Failed to send email via SMTP to ${email}: ${smtpError}`);
      }
    }

    const emailRecord: DispatchedEmail = {
      id: Math.random().toString(36).substring(2, 10),
      to: email,
      recipientName: displayName,
      type: 'verification',
      subject: 'Verify your MED TECH Healthcare Account',
      token,
      httpsLink,
      customSchemeLink,
      html,
      sentAt: new Date().toISOString(),
      deliveryStatus,
      smtpError,
    };

    this.saveDispatchedEmail(emailRecord);
    return deliveryStatus === 'delivered_smtp' || deliveryStatus === 'simulated_inbox';
  }

  async sendPasswordResetEmail(email: string, token: string, userName?: string): Promise<boolean> {
    const { httpsLink, customSchemeLink } = this.getResetLinks(token, email);
    const displayName = userName || 'User';
    const html = this.buildPasswordResetHtml(displayName, httpsLink, customSchemeLink, token);

    let deliveryStatus: 'delivered_smtp' | 'simulated_inbox' | 'smtp_failed' = 'simulated_inbox';
    let smtpError: string | undefined;

    this.logger.log(`
================================================================================
🔒 [PASSWORD RESET DISPATCHED]
To:           ${email}
Recipient:    ${displayName}
Token:        ${token}
App Link:     ${httpsLink}
Custom Link:  ${customSchemeLink}
Web Mailbox:  ${this.appDomain}/inbox
Expires In:   15 Minutes
================================================================================`);

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: this.senderEmail,
          to: email,
          subject: 'Reset your MED TECH Password',
          html,
        });
        deliveryStatus = 'delivered_smtp';
        this.logger.log(`[EmailService] Password reset email delivered to ${email}`);
      } catch (err: any) {
        deliveryStatus = 'smtp_failed';
        smtpError = err?.message || String(err);
        this.logger.error(`[EmailService] Failed to send email via SMTP to ${email}: ${smtpError}`);
      }
    }

    const emailRecord: DispatchedEmail = {
      id: Math.random().toString(36).substring(2, 10),
      to: email,
      recipientName: displayName,
      type: 'password_reset',
      subject: 'Reset your MED TECH Password',
      token,
      httpsLink,
      customSchemeLink,
      html,
      sentAt: new Date().toISOString(),
      deliveryStatus,
      smtpError,
    };

    this.saveDispatchedEmail(emailRecord);
    return deliveryStatus === 'delivered_smtp' || deliveryStatus === 'simulated_inbox';
  }

  private buildVerificationHtml(name: string, httpsLink: string, customLink: string, token: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify your MED TECH Account</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; color: #1E293B; }
    .card { max-width: 540px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
    .header { background: #078F91; padding: 32px 24px; text-align: center; }
    .header h1 { margin: 0; color: #FFFFFF; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .header p { margin: 6px 0 0; color: #CCFBF1; font-size: 13px; }
    .body { padding: 32px 28px; line-height: 1.6; font-size: 14px; }
    .btn-container { text-align: center; margin: 30px 0; }
    .btn { display: inline-block; background: #078F91; color: #FFFFFF !important; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-size: 15px; box-shadow: 0 4px 8px rgba(7,143,145,0.25); }
    .custom-link { display: block; text-align: center; font-size: 12px; color: #64748B; margin-top: 12px; }
    .footer { border-top: 1px solid #F1F5F9; padding: 20px 28px; font-size: 12px; color: #94A3B8; text-align: center; }
    .token-box { background: #F1F5F9; border-radius: 8px; padding: 10px; font-family: monospace; font-size: 13px; text-align: center; color: #0F172A; word-break: break-all; margin: 16px 0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1>MED TECH HEALTHCARE</h1>
      <p>B2B Medical Procurement & Equipment Escrow</p>
    </div>
    <div class="body">
      <h2 style="font-size: 18px; margin-top: 0; color: #0F172A;">Verify Your Email Address</h2>
      <p>Hello <strong>${name}</strong>,</p>
      <p>Thank you for registering on <strong>MED TECH</strong>. Please verify your email address to activate your healthcare procurement account.</p>
      
      <div class="btn-container">
        <a href="${httpsLink}" class="btn">Verify Email Address</a>
        <a href="${customLink}" class="custom-link">Opening on mobile? Tap here to open directly in MED TECH App</a>
      </div>

      <p style="font-size: 12px; color: #64748B;">If the button above does not work, copy and paste this link into your browser or mobile phone:</p>
      <div class="token-box">${httpsLink}</div>

      <p style="font-size: 12px; color: #94A3B8; margin-top: 24px;">This verification link will expire in 24 hours. If you did not create this account, please ignore this email.</p>
    </div>
    <div class="footer">
      &copy; ${new Date().getFullYear()} MED TECH Healthcare Solutions Pvt. Ltd. All rights reserved.
    </div>
  </div>
</body>
</html>
    `;
  }

  private buildPasswordResetHtml(name: string, httpsLink: string, customLink: string, token: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset your MED TECH Password</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; color: #1E293B; }
    .card { max-width: 540px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
    .header { background: #0F172A; padding: 32px 24px; text-align: center; }
    .header h1 { margin: 0; color: #FFFFFF; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .header p { margin: 6px 0 0; color: #94A3B8; font-size: 13px; }
    .body { padding: 32px 28px; line-height: 1.6; font-size: 14px; }
    .btn-container { text-align: center; margin: 30px 0; }
    .btn { display: inline-block; background: #078F91; color: #FFFFFF !important; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-size: 15px; box-shadow: 0 4px 8px rgba(7,143,145,0.25); }
    .custom-link { display: block; text-align: center; font-size: 12px; color: #64748B; margin-top: 12px; }
    .footer { border-top: 1px solid #F1F5F9; padding: 20px 28px; font-size: 12px; color: #94A3B8; text-align: center; }
    .token-box { background: #F1F5F9; border-radius: 8px; padding: 10px; font-family: monospace; font-size: 13px; text-align: center; color: #0F172A; word-break: break-all; margin: 16px 0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1>MED TECH HEALTHCARE</h1>
      <p>Secure Account Recovery</p>
    </div>
    <div class="body">
      <h2 style="font-size: 18px; margin-top: 0; color: #0F172A;">Password Reset Request</h2>
      <p>Hello <strong>${name}</strong>,</p>
      <p>We received a request to reset the password for your MED TECH account. Click the button below to choose a new password:</p>
      
      <div class="btn-container">
        <a href="${httpsLink}" class="btn">Reset Password</a>
        <a href="${customLink}" class="custom-link">Opening on mobile? Tap here to open directly in MED TECH App</a>
      </div>

      <p style="font-size: 12px; color: #64748B;">If the button does not work, copy and paste this link into your browser or mobile phone:</p>
      <div class="token-box">${httpsLink}</div>

      <p style="font-size: 12px; color: #E11D48; font-weight: 600; margin-top: 24px;">Note: This link is time-sensitive and expires in 15 minutes.</p>
      <p style="font-size: 12px; color: #94A3B8;">If you did not request a password reset, no further action is required. Your password will remain unchanged.</p>
    </div>
    <div class="footer">
      &copy; ${new Date().getFullYear()} MED TECH Healthcare Solutions Pvt. Ltd. All rights reserved.
    </div>
  </div>
</body>
</html>
    `;
  }
}
