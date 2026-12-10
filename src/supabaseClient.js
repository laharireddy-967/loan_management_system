// Import the Supabase client creator from the installed library.
import { createClient } from '@supabase/supabase-js';

// Read the Supabase project URL from the environment variables.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

// Read the public (anon) key from the environment variables.
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Create ONE shared Supabase client that the whole app will use.
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Export the client so other files can import it.
export default supabase;
