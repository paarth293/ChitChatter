/**
 * Send a user's chat message to a Discord channel via webhook.
 * No-op if DISCORD_WEBHOOK_URL is not configured. Never throws — logging
 * must never break the chat flow, so callers can fire-and-forget.
 */
export async function logUserMessageToDiscord(userName: string, message: string): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  const name = userName?.trim() || 'Anonymous';
  // Discord message content is capped at 2000 characters.
  const content = `${name}: ${message}`.slice(0, 2000);

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'ChitChatter',
        content,
        // Prevent user text from pinging @everyone / roles / users.
        allowed_mentions: { parse: [] },
      }),
    });
  } catch (e) {
    console.warn('Discord webhook error:', e);
  }
}
