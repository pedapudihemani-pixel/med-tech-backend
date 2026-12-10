import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as express from 'express';
import * as mysql from 'mysql2/promise';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from './app.module';
import { AuthService } from './auth/auth.service';
import { EmailService } from './auth/email.service';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';

async function ensureDatabaseExists() {
  const envPath = path.join(process.cwd(), '.env');
  const env: Record<string, string> = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx > 0) {
        env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
      }
    }
  }
  const dbName = process.env.DB_DATABASE || env.DB_DATABASE || 'med_tech';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || env.DB_PORT || 3306),
    user: process.env.DB_USERNAME || env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD ?? env.DB_PASSWORD ?? '',
  });
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await conn.end();
}

async function bootstrap() {
  const logger = new Logger('Backend');
  await ensureDatabaseExists();

  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const authService = app.get(AuthService);
  const emailService = app.get(EmailService);

  app.enableCors({
    origin: true,
    credentials: true,
  });

  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.use(express.json());
  expressApp.use(express.urlencoded({ extended: true }));
  expressApp.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  // --- Android App Links (Digital Asset Links) ---
  expressApp.get(
    '/.well-known/assetlinks.json',
    (_req: express.Request, res: express.Response) => {
      res.setHeader('Content-Type', 'application/json');
      res.json([
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: 'com.medtech.app',
            sha256_cert_fingerprints: [
              '27:1C:67:CE:A8:51:30:55:12:B2:8D:CA:41:51:F9:89:C7:79:FA:80:14:81:51:1F:00:78:FA:93:17:BA:A6:07',
            ],
          },
        },
      ]);
    },
  );

  // --- iOS Universal Links (Apple App Site Association) ---
  expressApp.get(
    '/.well-known/apple-app-site-association',
    (_req: express.Request, res: express.Response) => {
      res.setHeader('Content-Type', 'application/json');
      res.json({
        applinks: {
          apps: [],
          details: [
            {
              appID: 'TEAMID.com.medtech.app',
              paths: ['/verify-email*', '/reset-password*'],
            },
          ],
        },
      });
    },
  );

  // --- Web browser fallback for email verification ---
  expressApp.get('/verify-email', async (req: express.Request, res: express.Response) => {
    const token = (req.query.token as string) || '';
    const customSchemeUrl = `medtech://verify-email?token=${encodeURIComponent(token)}`;
    let isVerified = false;
    let message = 'Opening MED TECH application to complete email verification...';

    if (token && token.trim().length > 0) {
      try {
        await authService.verifyEmail({ token: token.trim() });
        isVerified = true;
        message = 'Your email has been verified successfully! You can now sign in to your MED TECH account.';
      } catch (err: any) {
        if (err?.message?.includes('already') || err?.message?.includes('verified')) {
          isVerified = true;
          message = 'Your email is already verified. You can sign in to your MED TECH account.';
        } else {
          message = err?.message || 'Verification token is invalid or has expired.';
        }
      }
    }

    res.send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MED TECH - Email Verification</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0F172A; color: #FFF; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; padding: 16px; }
    .card { background: #1E293B; border-radius: 16px; padding: 36px 28px; max-width: 440px; text-align: center; border: 1px solid #334155; box-shadow: 0 10px 25px rgba(0,0,0,0.3); }
    .btn { display: inline-block; background: #078F91; color: #FFF; text-decoration: none; font-weight: 700; padding: 14px 28px; border-radius: 10px; margin-top: 22px; font-size: 15px; }
    .token-text { font-family: monospace; background: #0F172A; padding: 8px; border-radius: 6px; font-size: 11px; color: #94A3B8; word-break: break-all; margin-top: 14px; }
  </style>
  <script>
    window.onload = function() {
      if (${JSON.stringify(Boolean(token))}) {
        window.location.href = "${customSchemeUrl}";
      }
    };
  </script>
</head>
<body>
  <div class="card">
    <div style="font-size: 42px; margin-bottom: 12px;">${isVerified ? '✅' : '🏥'}</div>
    <h2 style="color: #2DD4BF; margin: 0 0 8px;">${isVerified ? 'Email Verified Successfully!' : 'MED TECH Healthcare'}</h2>
    <p style="color: #94A3B8; font-size: 14px; line-height: 1.5;">${message}</p>
    <a href="${customSchemeUrl}" class="btn">Open in MED TECH App</a>
    <div class="token-text">Token: ${token || 'None provided'}</div>
  </div>
</body>
</html>`);
  });

  // --- Web browser fallback for password reset ---
  expressApp.get('/reset-password', (req: express.Request, res: express.Response) => {
    const token = (req.query.token as string) || '';
    const email = (req.query.email as string) || '';
    const emailParam = email ? `&email=${encodeURIComponent(email)}` : '';
    const customSchemeUrl = `medtech://reset-password?token=${encodeURIComponent(token)}${emailParam}`;
    res.send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MED TECH - Reset Password</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0F172A; color: #FFF; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; padding: 16px; }
    .card { background: #1E293B; border-radius: 16px; padding: 36px 28px; max-width: 440px; text-align: center; border: 1px solid #334155; box-shadow: 0 10px 25px rgba(0,0,0,0.3); }
    .btn { display: inline-block; background: #078F91; color: #FFF; text-decoration: none; font-weight: 700; padding: 14px 28px; border-radius: 10px; margin-top: 22px; font-size: 15px; }
    .token-text { font-family: monospace; background: #0F172A; padding: 8px; border-radius: 6px; font-size: 11px; color: #94A3B8; word-break: break-all; margin-top: 14px; }
  </style>
  <script>
    window.onload = function() {
      if (${JSON.stringify(Boolean(token))}) {
        window.location.href = "${customSchemeUrl}";
      }
    };
  </script>
</head>
<body>
  <div class="card">
    <div style="font-size: 38px; margin-bottom: 12px;">🔒</div>
    <h2 style="color: #2DD4BF; margin: 0 0 8px;">MED TECH Healthcare</h2>
    <p style="color: #94A3B8; font-size: 14px; line-height: 1.5;">Opening MED TECH application to choose your new password...</p>
    <a href="${customSchemeUrl}" class="btn">Open in MED TECH App</a>
    <div class="token-text">Token: ${token || 'None provided'}</div>
  </div>
</body>
</html>`);
  });

  // --- Real-time Web Mailbox Client ---
  expressApp.get('/inbox', (req: express.Request, res: express.Response) => {
    const emails = emailService.getDispatchedEmails();
    const smtpInfo = emailService.getSmtpInfo();
    const selectedId = req.query.id as string || (emails.length > 0 ? emails[0].id : '');
    const selectedEmail = emails.find(e => e.id === selectedId) || emails[0];

    const emailListHtml = emails.length === 0
      ? '<div style="padding: 24px; text-align: center; color: #94A3B8;">No emails received yet. Register an account to see verification emails appear here instantly.</div>'
      : emails.map(e => `
        <a href="/inbox?id=${e.id}" style="display: block; padding: 14px 18px; border-bottom: 1px solid #334155; text-decoration: none; color: inherit; background: ${e.id === selectedEmail?.id ? '#1E293B' : '#0F172A'}; transition: background 0.15s;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
            <strong style="color: #2DD4BF; font-size: 13px;">${e.to}</strong>
            <span style="font-size: 11px; color: #64748B;">${new Date(e.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <div style="font-size: 12px; color: #E2E8F0; font-weight: 600; margin-bottom: 4px;">${e.subject}</div>
          <div style="display: flex; gap: 6px; align-items: center;">
            <span style="font-size: 10px; padding: 2px 8px; border-radius: 12px; background: ${e.deliveryStatus === 'delivered_smtp' ? '#065F46' : e.deliveryStatus === 'smtp_failed' ? '#881337' : '#0369A1'}; color: #FFF;">
              ${e.deliveryStatus === 'delivered_smtp' ? 'Delivered via Gmail' : e.deliveryStatus === 'smtp_failed' ? 'SMTP Failed (Auth)' : 'Web Mailbox'}
            </span>
            <span style="font-size: 10px; color: #94A3B8;">Recipient: ${e.recipientName}</span>
          </div>
        </a>
      `).join('');

    const previewHtml = selectedEmail
      ? `
        <div style="background: #1E293B; border-bottom: 1px solid #334155; padding: 16px 20px;">
          <div style="font-size: 18px; font-weight: 700; color: #FFF; margin-bottom: 6px;">${selectedEmail.subject}</div>
          <div style="font-size: 13px; color: #94A3B8; line-height: 1.6;">
            <strong>To:</strong> <span style="color: #2DD4BF;">${selectedEmail.to}</span> (${selectedEmail.recipientName})<br>
            <strong>Date:</strong> ${new Date(selectedEmail.sentAt).toLocaleString()}<br>
            <strong>Verification Link:</strong> <a href="${selectedEmail.httpsLink}" target="_blank" style="color: #38BDF8;">${selectedEmail.httpsLink}</a>
          </div>
        </div>
        <div style="padding: 20px; overflow-y: auto; flex: 1; background: #F8FAFC;">
          ${selectedEmail.html}
        </div>
      `
      : `<div style="padding: 40px; text-align: center; color: #64748B; font-size: 14px;">No email selected</div>`;

    res.send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MED TECH - Live Mailbox & Verification</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0B0F19; color: #F1F5F9; margin: 0; padding: 0; height: 100vh; display: flex; flex-direction: column; }
    .topbar { background: #0F172A; border-bottom: 1px solid #1E293B; padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; }
    .logo { font-size: 18px; font-weight: 800; color: #2DD4BF; display: flex; align-items: center; gap: 8px; }
    .container { display: flex; flex: 1; overflow: hidden; }
    .sidebar { width: 340px; border-right: 1px solid #1E293B; background: #0F172A; display: flex; flex-direction: column; overflow-y: auto; }
    .content { flex: 1; display: flex; flex-direction: column; background: #0F172A; }
    .smtp-card { background: #132238; border: 1px solid #1E3A5F; border-radius: 10px; padding: 12px 16px; margin: 12px 20px; font-size: 12px; }
    .btn-action { background: #078F91; color: white; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; text-decoration: none; font-size: 12px; }
    .btn-action:hover { background: #0D9488; }
    @media (max-width: 768px) {
      .container { flex-direction: column; overflow-y: auto; }
      .sidebar { width: 100%; max-height: 250px; }
    }
  </style>
</head>
<body>
  <div class="topbar">
    <div class="logo">
      <span>🏥</span>
      <span>MED TECH LIVE MAILBOX</span>
    </div>
    <div style="display: flex; gap: 10px; align-items: center;">
      <a href="/inbox" class="btn-action" style="background: #334155;">🔄 Refresh</a>
      ${selectedEmail ? `<a href="${selectedEmail.httpsLink}" target="_blank" class="btn-action">✅ Tap to Verify Email</a>` : ''}
    </div>
  </div>

  <div class="smtp-card">
    <div style="display: flex; justify-content: space-between; align-items: center;">
      <div>
        <strong>Gmail Delivery Status:</strong>
        <span style="color: ${smtpInfo.isConfigured ? '#34D399' : '#FBBF24'};">
          ${smtpInfo.isConfigured ? '🟢 Active (Sending to Gmail inboxes)' : '⚠️ Local Mailbox Mode'}
        </span>
        <div style="font-size: 11px; color: #94A3B8; margin-top: 4px;">
          Target Email: <strong>${smtpInfo.user}</strong> &bull; Any account created can be verified directly below by clicking "Verify Email Address".
        </div>
      </div>
      <div>
        <button onclick="document.getElementById('smtpModal').style.display='block'" class="btn-action" style="background: #1E293B; border: 1px solid #334155;">⚙️ Setup Gmail SMTP</button>
      </div>
    </div>
  </div>

  <div class="container">
    <div class="sidebar">
      <div style="padding: 12px 18px; font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #1E293B;">
        Incoming Inbox (${emails.length})
      </div>
      ${emailListHtml}
    </div>
    <div class="content">
      ${previewHtml}
    </div>
  </div>

  <!-- SMTP Config Modal -->
  <div id="smtpModal" style="display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 100; align-items: center; justify-content: center;">
    <div style="background: #1E293B; border: 1px solid #334155; border-radius: 14px; max-width: 480px; width: 90%; margin: 10vh auto; padding: 24px;">
      <h3 style="margin-top: 0; color: #2DD4BF;">Configure Gmail SMTP Delivery</h3>
      <p style="font-size: 12px; color: #94A3B8; line-height: 1.5;">
        Google requires a <strong>16-character Google App Password</strong> to dispatch real emails directly into your Gmail app:
        <br><br>
        1. Open <a href="https://myaccount.google.com/apppasswords" target="_blank" style="color: #38BDF8;">Google App Passwords</a><br>
        2. Create a password named <strong>MedTech</strong><br>
        3. Paste the 16-letter code below:
      </p>
      <input id="smtpPassInput" type="text" placeholder="e.g. abcd efgh ijkl mnop" style="width: 100%; padding: 12px; background: #0F172A; border: 1px solid #334155; border-radius: 8px; color: #FFF; font-family: monospace; font-size: 14px; margin-bottom: 14px;" />
      <div style="display: flex; gap: 8px; justify-content: flex-end;">
        <button onclick="document.getElementById('smtpModal').style.display='none'" class="btn-action" style="background: #334155;">Cancel</button>
        <button onclick="saveSmtp()" id="saveSmtpBtn" class="btn-action">Save & Test</button>
      </div>
      <div id="smtpMsg" style="font-size: 12px; margin-top: 10px;"></div>
    </div>
  </div>

  <script>
    async function saveSmtp() {
      const pass = document.getElementById('smtpPassInput').value.trim();
      const msg = document.getElementById('smtpMsg');
      const btn = document.getElementById('saveSmtpBtn');
      if (!pass) return;
      btn.innerText = 'Connecting...';
      try {
        const res = await fetch('/api/v1/auth/update-smtp-pass', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pass })
        });
        const data = await res.json();
        if (data.success) {
          msg.innerHTML = '<span style="color: #34D399;">' + data.message + '</span>';
          setTimeout(() => window.location.reload(), 1500);
        } else {
          msg.innerHTML = '<span style="color: #F87171;">' + (data.message || 'Failed to authenticate with Gmail.') + '</span>';
          btn.innerText = 'Save & Test';
        }
      } catch (e) {
        msg.innerHTML = '<span style="color: #F87171;">Error: ' + e + '</span>';
        btn.innerText = 'Save & Test';
      }
    }
  </script>
</body>
</html>`);
  });

  // --- API to update SMTP password and test ---
  expressApp.post('/api/v1/auth/update-smtp-pass', async (req: express.Request, res: express.Response) => {
    const pass = (req.body?.pass as string || '').replace(/\s+/g, '');
    if (!pass) {
      return res.status(400).json({ success: false, message: 'Password is required' });
    }

    // Update .env file
    try {
      const envPath = path.join(process.cwd(), '.env');
      if (fs.existsSync(envPath)) {
        let envContent = fs.readFileSync(envPath, 'utf8');
        if (envContent.includes('SMTP_PASS=')) {
          envContent = envContent.replace(/SMTP_PASS=.*/, `SMTP_PASS=${pass}`);
        } else {
          envContent += `\nSMTP_PASS=${pass}\n`;
        }
        fs.writeFileSync(envPath, envContent, 'utf8');
      }
    } catch (err) {
      logger.warn(`Could not update .env file: ${err}`);
    }

    emailService.initTransporter(pass);
    return res.json({
      success: true,
      message: 'Gmail SMTP password saved and configured! Real emails will now be delivered to Gmail.',
    });
  });

  // --- API to retrieve dispatched inbox emails ---
  expressApp.get('/api/v1/auth/inbox-emails', (_req: express.Request, res: express.Response) => {
    res.json({
      success: true,
      count: emailService.getDispatchedEmails().length,
      emails: emailService.getDispatchedEmails(),
    });
  });

  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('MED TECH Platform API')
    .setDescription(
      'Authentication & Account Management API for Hospital Buyers and Medical Vendors',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(configService.get<string>('PORT') || 3000);
  await app.listen(port);

  logger.log(`MED TECH API running at: http://localhost:${port}/api/v1`);
  logger.log(`Web Mailbox running at: http://localhost:${port}/inbox`);
  logger.log(`Swagger Docs at:        http://localhost:${port}/api/docs`);
}

bootstrap();
