import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Profile, UserRole } from '@/lib/types';

export interface AuthSession {
  userId: string;
  email: string | undefined;
  profile: Profile | null;
}

export async function getCurrentSession(): Promise<AuthSession | null> {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = error ? null : data?.claims;

  if (!claims?.sub) {
    return null;
  }

  const userId = claims.sub;
  const email = typeof claims.email === 'string' ? claims.email : undefined;

  const { data: profile } = await supabase
    .from('profiles')
    .select('user_id, name, role, created_at')
    .eq('user_id', userId)
    .maybeSingle<Profile>();

  return {
    userId,
    email,
    profile: profile ?? null,
  };
}

export function getHomePathForRole(role: UserRole): string {
  return role === 'manager' ? '/yonetim' : '/depo';
}

export async function requireAuthenticatedUser(): Promise<{
  userId: string;
  email: string | undefined;
  profile: Profile;
}> {
  const session = await getCurrentSession();

  if (!session) {
    redirect('/login');
  }

  if (!session.profile) {
    redirect('/');
  }

  return {
    userId: session.userId,
    email: session.email,
    profile: session.profile,
  };
}

export async function requireRole(role: UserRole): Promise<{
  userId: string;
  email: string | undefined;
  profile: Profile;
}> {
  const auth = await requireAuthenticatedUser();
  if (auth.profile.role !== role) {
    redirect(getHomePathForRole(auth.profile.role));
  }
  return auth;
}
