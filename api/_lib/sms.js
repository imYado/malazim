// Text messages for password reset codes.
// Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM (a Twilio number or sender ID) in Vercel to turn it on.
// Without them, sendSms() returns false and the site says texts are not set up yet.
export const smsReady = () => !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM);

// 07XXXXXXXXX -> +9647XXXXXXXXX
const intl = (phone) => '+964' + String(phone).replace(/^0/, '');

export async function sendSms(phone, text) {
  if (!smsReady()) return false;
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(sid + ':' + process.env.TWILIO_AUTH_TOKEN).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: intl(phone), From: process.env.TWILIO_FROM, Body: text }).toString()
  });
  if (!r.ok) { console.error('sms failed', r.status, await r.text().catch(() => '')); return false; }
  return true;
}
