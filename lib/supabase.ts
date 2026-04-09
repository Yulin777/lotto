import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase env vars. Ensure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are set in .env'
  );
}

// expo-secure-store has a 2048-byte value limit per key on iOS.
// Supabase session JSON can exceed this, so we chunk large values.
const CHUNK_SIZE = 2048;

const LargeSecureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    const value = await SecureStore.getItemAsync(key);
    if (value !== null && value.length > 0) return value;

    // Check for chunked value
    const chunks: string[] = [];
    let index = 0;
    let chunk = await SecureStore.getItemAsync(`${key}_chunk_${index}`);
    while (chunk) {
      chunks.push(chunk);
      index++;
      chunk = await SecureStore.getItemAsync(`${key}_chunk_${index}`);
    }
    return chunks.length > 0 ? chunks.join('') : null;
  },

  async setItem(key: string, value: string): Promise<void> {
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      // Clean up any previous chunks
      await LargeSecureStoreAdapter._removeChunks(key);
      return;
    }

    // Store as chunks — write sequentially to avoid partial corruption
    const chunks = value.match(new RegExp(`.{1,${CHUNK_SIZE}}`, 'g')) ?? [];
    try {
      // Remove the non-chunked key if it exists
      await SecureStore.deleteItemAsync(key);

      for (let i = 0; i < chunks.length; i++) {
        await SecureStore.setItemAsync(`${key}_chunk_${i}`, chunks[i]);
      }

      // Clean up extra chunks from previous longer values
      let index = chunks.length;
      let extra = await SecureStore.getItemAsync(`${key}_chunk_${index}`);
      while (extra) {
        await SecureStore.deleteItemAsync(`${key}_chunk_${index}`);
        index++;
        extra = await SecureStore.getItemAsync(`${key}_chunk_${index}`);
      }
    } catch (e) {
      // On failure, clean up partial chunks to avoid corrupt state
      console.warn('[SecureStore] chunk write failed, cleaning up:', e);
      await LargeSecureStoreAdapter._removeChunks(key);
      throw e;
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Key may not exist — continue to chunk cleanup
    }
    await LargeSecureStoreAdapter._removeChunks(key);
  },

  async _removeChunks(key: string): Promise<void> {
    let index = 0;
    try {
      let chunk = await SecureStore.getItemAsync(`${key}_chunk_${index}`);
      while (chunk) {
        await SecureStore.deleteItemAsync(`${key}_chunk_${index}`);
        index++;
        chunk = await SecureStore.getItemAsync(`${key}_chunk_${index}`);
      }
    } catch {
      // Best-effort cleanup — don't propagate storage errors
    }
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: LargeSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
