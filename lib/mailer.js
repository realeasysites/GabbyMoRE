// Optional email alerts for new leads. Needs SMTP_USER, SMTP_PASS, NOTIFY_EMAIL.
// Same pattern as other Real Easy Sites builds: sent from the Real Easy Sites Gmail, reply-to is the visitor.
const nodemailer = require('nodemailer');

const { SMTP_HOST = 'smtp.gmail.com', SMTP_PORT = '465', SMTP_USER, SMTP_PASS, NOTIFY_EMAIL, SITE_URL } = process.env;

let transport = null;
if (SMTP_USER && SMTP_PASS && NOTIFY_EMAIL) {
  transport = nodemailer.createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS }
  });
}

const KIND = { buy: 'Buying', sell: 'Selling', value: 'Home value request', hello: 'General question' };

async function notifyLead(lead) {
  if (!transport) return;
  const lines = [
    `${KIND[lead.kind] || lead.kind} — for ${lead.agent === 'either' ? 'Gabby & Mo' : lead.agent === 'gabby' ? 'Gabby' : 'Mo'}`,
    '',
    `Name: ${lead.name}`,
    lead.phone && `Phone: ${lead.phone}`,
    lead.email && `Email: ${lead.email}`,
    lead.address && `Property: ${lead.address}`,
    lead.timeline && `Timeline: ${lead.timeline}`,
    lead.budget && `Budget: ${lead.budget}`,
    lead.message && `\n${lead.message}`,
    SITE_URL && `\nView in dashboard: ${SITE_URL.replace(/\/$/, '')}/admin`
  ].filter(Boolean);
  try {
    await transport.sendMail({
      from: `"Gabby & Mo website" <${SMTP_USER}>`,
      to: NOTIFY_EMAIL,
      replyTo: lead.email || undefined,
      subject: `New ${(KIND[lead.kind] || 'website').toLowerCase()} lead: ${lead.name}`,
      text: lines.join('\n')
    });
  } catch (err) {
    console.error('Lead email failed:', err.message);
  }
}

module.exports = { notifyLead, emailEnabled: () => !!transport };
