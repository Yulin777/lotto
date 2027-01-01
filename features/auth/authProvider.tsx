import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { requestCaptchaToken } from '@/lib/captcha';
import type { Session, User } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isAnonymous: boolean;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  isLoading: true,
  isAnonymous: false,
});

export function useAuth() {
  return useContext(AuthContext);
}

/**
 * Anonymous sign-in with a captcha token when one is configured (#49). With no
 * site key `requestCaptchaToken` resolves to null at once and this is exactly the
 * call it used to be, so nothing changes until the dashboard toggle is flipped.
 */
function signInAnonymously() {
  return requestCaptchaToken().then((captchaToken) =>
    supabase.auth.signInAnonymously(captchaToken ? { options: { captchaToken } } : undefined),
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let initialized = false;

    const settle = (s: Session | null) => {
      initialized = true;
      setSession(s);
      setIsLoading(false);
    };

    // Restore existing session or sign in anonymously
    supabase.auth
      .getSession()
      .then(({ data: { session: restored } }) => {
        if (restored) {
          settle(restored);
        } else {
          return signInAnonymously().then(({ data }) => {
            settle(data.session ?? null);
          });
        }
      })
      .catch(() => {
        // Restore failed — fallback to anonymous sign-in
        signInAnonymously()
          .then(({ data }) => {
            settle(data.session ?? null);
          })
          .catch(() => {
            // Give up gracefully — app works offline without auth
            settle(null);
          });
      });

    // Listen for auth state changes (supports future upgrade flow)
    // Ignore events fired before init completes to prevent stale overwrites
    let reCreatingAnonymous = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (initialized) {
        setSession(newSession);
        // Re-create anonymous session after deliberate sign-out
        // Guard prevents infinite loop: SIGNED_OUT → signInAnonymously → SIGNED_IN → …
        if (event === 'SIGNED_OUT' && !reCreatingAnonymous) {
          reCreatingAnonymous = true;
          signInAnonymously().then(({ data }) => {
            setSession(data.session ?? null);
          }).catch(() => {
            // Offline — app still works without auth
          }).finally(() => {
            reCreatingAnonymous = false;
          });
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const user = session?.user ?? null;
  const isAnonymous = user?.is_anonymous ?? false;

  return (
    <AuthContext.Provider value={{ session, user, isLoading, isAnonymous }}>
      {children}
    </AuthContext.Provider>
  );
}
