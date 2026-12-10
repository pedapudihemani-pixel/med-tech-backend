const nodemailer = require('./node_modules/nodemailer');
nodemailer.createTestAccount().then(acc => {
  console.log('USER:', acc.user);
  console.log('PASS:', acc.pass);
  const tp = nodemailer.createTransport({
    host: acc.smtp.host,
    port: acc.smtp.port,
    secure: acc.smtp.secure,
    auth: { user: acc.user, pass: acc.pass }
  });
  tp.sendMail({
    from: 'test@medtech.com',
    to: 'pedapudihemani@gmail.com',
    subject: 'Verify Email',
    html: '<a href="http://192.168.1.49:3000/verify-email?token=test">Verify Email</a>'
  }).then(info => {
    console.log('URL:', nodemailer.getTestMessageUrl(info));
  }).catch(console.error);
}).catch(console.error);
