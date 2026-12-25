// Sends emails with Resend. https://resend.com/docs/api-reference/emails/send-email

export function connectResend(settings) {
  if (!settings.resendApiKey) {
    return null;
  }
  return {
    async send({ to, subject, text, html, key }) {
      let response;
      try {
        response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + settings.resendApiKey,
            'Content-Type': 'application/json',
            'Idempotency-Key': key, // Resend sends the same key only once
          },
          body: JSON.stringify({ from: settings.emailFrom, to: [to], subject, text, html }),
          signal: AbortSignal.timeout(15000),
        });
      } catch (error) {
        error.canTryAgain = true; // no connection
        throw error;
      }
      if (!response.ok) {
        const error = new Error('Resend answered ' + response.status);
        // Too many at once, or a problem on their side. Anything else, like a wrong address, stays wrong.
        error.canTryAgain = response.status === 429 || response.status >= 500;
        throw error;
      }
    },
  };
}
