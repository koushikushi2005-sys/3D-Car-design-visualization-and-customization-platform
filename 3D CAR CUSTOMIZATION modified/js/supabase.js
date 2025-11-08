import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://bywutkgunogkikjqpcmw.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIs...';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
