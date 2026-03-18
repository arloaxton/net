import { createClient } from '@supabase/supabase-js';

export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export interface Profile {
  id: string;
  full_name: string | null;
  netflix_email: string;
  created_at: string;
  updated_at: string;
}

export interface OtpRequest {
  id: string;
  user_id: string;
  status: 'pending' | 'success' | 'failed';
  otp_code_masked: string | null;
  requested_at: string;
  resolved_at: string | null;
  error_message: string | null;
}

export async function getProfileByUserId(userId: string): Promise<Profile | null> {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !data) return null;
  return data as Profile;
}

export async function insertOtpRequest(userId: string): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from('otp_requests')
    .insert({ user_id: userId, status: 'pending' })
    .select('id')
    .single();

  if (error || !data) throw new Error('Failed to create OTP request log');
  return data.id as string;
}

export async function updateOtpRequestSuccess(
  id: string,
  otpMasked: string
): Promise<void> {
  await supabaseAdmin
    .from('otp_requests')
    .update({
      status: 'success',
      otp_code_masked: otpMasked,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', id);
}

export async function updateOtpRequestFailed(
  id: string,
  errorMessage: string
): Promise<void> {
  await supabaseAdmin
    .from('otp_requests')
    .update({
      status: 'failed',
      error_message: errorMessage,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', id);
}
