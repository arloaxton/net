import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export interface Profile {
  id: string;
  full_name: string | null;
  netflix_email: string | null;
  created_at: string;
  updated_at: string;
}

export function useProfile(userId: string | undefined) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (error) {
        if (error.code === 'PGRST116') {
          // No profile yet
          setProfile(null);
        } else {
          setError(error.message);
        }
      } else {
        setProfile(data as Profile);
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const updateProfile = async (updates: Partial<Pick<Profile, 'full_name' | 'netflix_email'>>) => {
    if (!userId) return { error: 'Not authenticated' };

    const { error } = await supabase
      .from('profiles')
      .upsert({ id: userId, ...updates, updated_at: new Date().toISOString() });

    if (!error) {
      await fetchProfile();
    }
    return { error: error?.message ?? null };
  };

  return { profile, loading, error, refetch: fetchProfile, updateProfile };
}
