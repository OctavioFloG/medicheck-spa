import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://wbwzuwdshiaulitoquqs.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Rkp14RO1MDjlLnL2mUrHaQ_4PwVO1EI";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
