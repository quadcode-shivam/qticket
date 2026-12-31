import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const configured = !!process.env.EXPO_PUBLIC_SUPABASE_URL && !!process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'http://localhost',
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'missing',
  { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } },
);
