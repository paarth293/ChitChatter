import { NextRequest, NextResponse } from 'next/server';
import { getVoiceUsage, incrementVoiceUsage } from '@/lib/supabase';

// Default ElevenLabs voice ID — "Sarah" (premade voice, free tier compatible)
const DEFAULT_VOICE_ID = 'EXAVITQu4vr4xnSDxMaL';
const MONTHLY_SAFE_CHAR_LIMIT = 9500; // 9,500 character buffer under 10,000 free tier limit

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();

    if (!text || typeof text !== 'string') {
      return NextResponse.json({ audioUrl: null, reason: 'Invalid text' }, { status: 400 });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    const yearMonth = new Date().toISOString().slice(0, 7); // e.g. "2026-08"

    // Step 1: Check current month's usage
    const currentUsage = await getVoiceUsage(yearMonth);

    // Step 2: Quota check
    if ((currentUsage + text.length) > MONTHLY_SAFE_CHAR_LIMIT || !apiKey) {
      console.log(`[ElevenLabs Quota/Key Limit] Usage: ${currentUsage}/${MONTHLY_SAFE_CHAR_LIMIT}. Falling back to browser TTS.`);
      return NextResponse.json({ 
        audioUrl: null, 
        fallback: true, 
        reason: !apiKey ? 'API key missing' : 'Monthly quota exceeded' 
      });
    }

    // Step 3: Call ElevenLabs TTS API
    const voiceId = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': apiKey,
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.3,
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => 'no body');
      console.warn(`ElevenLabs API failed (${response.status}): ${errBody}`);
      return NextResponse.json({ audioUrl: null, fallback: true, reason: `ElevenLabs ${response.status}`, detail: errBody });
    }

    // ArrayBuffer to Base64 Data URL
    const arrayBuffer = await response.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString('base64');
    const audioUrl = `data:audio/mpeg;base64,${base64Audio}`;

    // Step 4: Increment usage counter
    await incrementVoiceUsage(yearMonth, text.length);

    return NextResponse.json({ audioUrl, fallback: false });
  } catch (error) {
    console.error('/api/speak Exception:', error);
    // Silent fail to fallback to browser TTS seamlessly
    return NextResponse.json({ audioUrl: null, fallback: true });
  }
}
