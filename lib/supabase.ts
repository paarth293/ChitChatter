import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase: SupabaseClient | null = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

// In-Memory Fallback storage for local offline testing when Supabase keys are not set
const memoryStorage = {
  messages: [] as { id: string; user_id: string; role: 'user' | 'assistant'; content: string; created_at: string }[],
  memory_facts: [] as { id: string; user_id: string; fact: string; created_at: string }[],
  voice_usage: {
    year_month: new Date().toISOString().slice(0, 7), // "2026-08"
    char_count: 0,
  },
};

export interface Message {
  id?: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
}

export interface MemoryFact {
  id?: string;
  user_id: string;
  fact: string;
  created_at?: string;
}

/**
 * Fetch recent chat messages for context (default last 20)
 */
export async function getRecentMessages(userId: string = 'default_user', limit: number = 20): Promise<Message[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (!error && data) {
      return data.reverse() as Message[];
    }
  }

  return memoryStorage.messages.slice(-limit);
}

/**
 * Save a message (user or assistant)
 */
export async function saveMessage(userId: string, role: 'user' | 'assistant', content: string): Promise<void> {
  const newMsg: Message = {
    user_id: userId,
    role,
    content,
    created_at: new Date().toISOString(),
  };

  if (supabase) {
    await supabase.from('messages').insert(newMsg);
  } else {
    memoryStorage.messages.push({
      id: String(Date.now()),
      user_id: userId,
      role,
      content,
      created_at: newMsg.created_at || new Date().toISOString(),
    });
  }
}

/**
 * Fetch remembered long-term facts for user
 */
export async function getMemoryFacts(userId: string = 'default_user'): Promise<string[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('memory_facts')
      .select('fact')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      return data.map((row: { fact: string }) => row.fact);
    }
  }

  return memoryStorage.memory_facts.map(m => m.fact);
}

/**
 * Save new extracted memory facts
 */
export async function saveMemoryFacts(userId: string, facts: string[]): Promise<void> {
  if (!facts || facts.length === 0) return;

  if (supabase) {
    const rows = facts.map(fact => ({
      user_id: userId,
      fact,
      created_at: new Date().toISOString(),
    }));
    await supabase.from('memory_facts').insert(rows);
  } else {
    facts.forEach(fact => {
      memoryStorage.memory_facts.push({
        id: String(Date.now() + Math.random()),
        user_id: userId,
        fact,
        created_at: new Date().toISOString(),
      });
    });
  }
}

/**
 * Get monthly character usage for ElevenLabs voice
 */
export async function getVoiceUsage(yearMonth: string): Promise<number> {
  if (supabase) {
    const { data, error } = await supabase
      .from('voice_usage')
      .select('char_count')
      .eq('year_month', yearMonth)
      .single();

    if (!error && data) {
      return data.char_count || 0;
    }
  }

  if (memoryStorage.voice_usage.year_month === yearMonth) {
    return memoryStorage.voice_usage.char_count;
  }
  return 0;
}

/**
 * Increment character usage count for ElevenLabs voice
 */
export async function incrementVoiceUsage(yearMonth: string, charCount: number): Promise<void> {
  if (supabase) {
    // Upsert character count for month
    const current = await getVoiceUsage(yearMonth);
    const { error } = await supabase
      .from('voice_usage')
      .upsert({ year_month: yearMonth, char_count: current + charCount });

    if (error) {
      console.error('Failed to update voice usage in Supabase:', error);
    }
  } else {
    if (memoryStorage.voice_usage.year_month === yearMonth) {
      memoryStorage.voice_usage.char_count += charCount;
    } else {
      memoryStorage.voice_usage = { year_month: yearMonth, char_count: charCount };
    }
  }
}
