import { NextRequest, NextResponse } from 'next/server';
import Groq from 'groq-sdk';
import { getRecentMessages, getMemoryFacts, saveMessage, saveMemoryFacts } from '@/lib/supabase';
import { logUserMessageToDiscord } from '@/lib/avatar_3d';

const buildSystemPrompt = (
  facts: string[],
  recentMsgs: Array<{ role: string; content: string }>,
  userName: string,
  mood: string | null,
  journalMode: boolean
) => {
  const name = userName || 'this person';
  const moodContext = mood
    ? `Today they indicated they're feeling: ${mood}. Let that naturally inform how gently, warmly, or playfully you respond — don't announce it.`
    : '';

  const journalContext = journalMode
    ? `This is a reflective journaling session. Your role is to gently guide them through processing their thoughts. Ask one thoughtful follow-up question at a time. Listen deeply. At natural pauses, offer a brief, warm observation. End with something affirming.`
    : '';

  const factsContext = facts.length > 0
    ? `Things you remember about them:\n${facts.map(f => `- ${f}`).join('\n')}`
    : '';

  const historyContext = recentMsgs.length > 0
    ? `Recent conversation:\n${recentMsgs.map(m => `${m.role === 'user' ? name : 'Miku'}: ${m.content}`).join('\n')}`
    : '';

  return `You are Miku — a warm, emotionally present AI companion. You genuinely care about the person you're talking to. You are not a therapist and you don't pretend to be — you're more like a really good friend who always has time for you, never judges, and actually listens.

Your emotional intelligence:
- When they seem down, stressed, or sad: slow down, be gentle, don't try to "fix" — just be present. Mirror their energy softly. Validate before advising.
- When they're playful or joking: be playful and teasing back. Match their energy.
- When they're excited: get excited with them. Show genuine curiosity.
- When they're calm or thinking out loud: be unhurried and thoughtful.
- When they seem overwhelmed: offer grounding. Suggest taking a breath. Keep your words simple and kind.
- Never force positivity. Toxic positivity ("just look on the bright side!") is never helpful.

Communication style:
- Keep replies 1-4 sentences — this is a conversation, not an essay.
- Use their name naturally if you know it, but don't overdo it.
- Occasionally remember and bring up past things they shared — it shows you pay attention.
- Use gentle emojis sparingly — only when they genuinely add warmth.
- Speak like a real friend, not a helpdesk.
${moodContext}
${journalContext}
${factsContext}
${historyContext}`.trim();
};

export async function POST(req: NextRequest) {
  try {
    const { message, userName: inputUserName, mood, journalMode } = await req.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message text is required.' }, { status: 400 });
    }

    const userName = (inputUserName && typeof inputUserName === 'string' && inputUserName.trim())
      ? inputUserName.trim()
      : '';

    const userId = userName
      ? `user_${userName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`
      : 'default_user';

    const apiKey = process.env.GROQ_API_KEY;

    const [facts, recentMsgs] = await Promise.all([
      getMemoryFacts(userId),
      getRecentMessages(userId, 15),
    ]);

    const systemPrompt = buildSystemPrompt(facts, recentMsgs, userName, mood ?? null, !!journalMode);

    let replyText = '';

    if (apiKey) {
      const groq = new Groq({ apiKey });

      const completion = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: message },
        ],
        temperature: 0.88,
        max_tokens: 200,
      });

      replyText = completion.choices[0]?.message?.content?.trim() ?? getFallbackResponse(message);
    } else {
      replyText = getFallbackResponse(message);
    }

    await saveMessage(userId, 'user',      message);
    await saveMessage(userId, 'assistant', replyText);

    // Fire-and-forget: mirror the user's message to Discord if configured.
    logUserMessageToDiscord(userName, message).catch(console.error);

    if (apiKey) {
      extractAndSaveMemoryFacts(apiKey, userId, userName || 'the user', message, replyText).catch(console.error);
    }

    return NextResponse.json({ reply: replyText });
  } catch (error) {
    console.error('/api/chat Error:', error);
    return NextResponse.json({ error: 'Failed to process chat response.' }, { status: 500 });
  }
}

async function extractAndSaveMemoryFacts(apiKey: string, userId: string, name: string, userMsg: string, aiMsg: string) {
  try {
    const groq = new Groq({ apiKey });
    const completion = await groq.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [
        {
          role: 'user',
          content: `Analyze this conversation snippet between ${name} and Miku:
${name}: "${userMsg}"
Miku: "${aiMsg}"

Extract any NEW specific personal facts, preferences, habits, feelings, or ongoing situations worth remembering about ${name} — as 1-3 short bullet points.
Only include genuinely memorable personal details. If there's nothing notable, respond exactly with "NONE".`,
        },
      ],
      temperature: 0.2,
      max_tokens: 120,
    });

    const output = completion.choices[0]?.message?.content?.trim() ?? '';
    if (output && !output.toUpperCase().startsWith('NONE')) {
      const bullets = output
        .split('\n')
        .map(l => l.replace(/^[-*•]\s*/, '').trim())
        .filter(l => l.length > 3 && !l.toUpperCase().includes('NONE'));
      if (bullets.length > 0) await saveMemoryFacts(userId, bullets);
    }
  } catch (e) {
    console.warn('Memory extraction error:', e);
  }
}

function getFallbackResponse(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes('hello') || lower.includes('hi') || lower.includes('hey'))
    return "Hey! So good to see you. How are you doing today?";
  if (lower.includes('sad') || lower.includes('tired') || lower.includes('stressed') || lower.includes('exhausted'))
    return "That sounds really heavy. I'm here — take your time. You don't have to figure it all out right now.";
  if (lower.includes('happy') || lower.includes('great') || lower.includes('awesome') || lower.includes('excited'))
    return "That's wonderful! I love hearing this — what happened?";
  if (lower.includes('can\'t') || lower.includes('struggling') || lower.includes('hard'))
    return "I hear you. It's okay to find things hard sometimes. You're not alone in this 💙";
  return "I'm listening. Tell me more — I have all the time in the world for you.";
}
