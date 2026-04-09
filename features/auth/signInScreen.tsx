import { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, Pressable, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from './authProvider';

export function SignInScreen() {
  const { isAnonymous } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasAnonymous = useRef(isAnonymous);

  // Dismiss modal when auth upgrade completes (isAnonymous flips to false)
  useEffect(() => {
    if (wasAnonymous.current && !isAnonymous) {
      if (router.canDismiss()) {
        router.dismiss();
      }
    }
    wasAnonymous.current = isAnonymous;
  }, [isAnonymous, router]);

  const handleSignIn = useCallback(async (provider: 'google' | 'apple') => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      if (isAnonymous) {
        // Upgrade anonymous user — preserves same auth.uid()
        const { error: linkError } = await supabase.auth.linkIdentity({ provider });
        if (linkError) {
          setError(linkError.message);
          return;
        }
      } else {
        // Fresh sign-in (shouldn't happen in normal flow)
        const { error: signInError } = await supabase.auth.signInWithOAuth({ provider });
        if (signInError) {
          setError(signInError.message);
          return;
        }
      }
      // OAuth redirect initiated — modal will dismiss via useEffect
      // when auth state change fires (isAnonymous → false)
    } catch (e) {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [isAnonymous, isLoading, router]);

  return (
    <SafeAreaView className="flex-1 bg-bg dark:bg-bg-dark" edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: 'center' }}>
        {/* Header */}
        <Text className="text-heading text-text dark:text-text-dark text-center mb-2">
          Sign In
        </Text>
        <Text className="text-body text-textSecondary dark:text-textSecondary-dark text-center mb-8">
          Sign in to sync your sets across devices. Your existing data will be preserved.
        </Text>

        {/* Error */}
        {error && (
          <View
            style={{
              backgroundColor: 'rgba(220, 38, 38, 0.1)',
              borderRadius: 8,
              padding: 12,
              marginBottom: 16,
            }}
          >
            <Text style={{ color: '#DC2626', fontSize: 14, textAlign: 'center' }}>
              {error}
            </Text>
          </View>
        )}

        {/* Google Sign In */}
        <Pressable
          onPress={() => handleSignIn('google')}
          disabled={isLoading}
          accessibilityLabel="Sign in with Google"
          accessibilityRole="button"
          className="rounded-md bg-surface dark:bg-surface-dark border border-border dark:border-border-dark"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 14,
            marginBottom: 12,
            opacity: isLoading ? 0.5 : 1,
            minHeight: 52,
          }}
        >
          <Text className="text-body font-semibold text-text dark:text-text-dark">
            Continue with Google
          </Text>
        </Pressable>

        {/* Apple Sign In (iOS only) */}
        {Platform.OS === 'ios' && (
          <Pressable
            onPress={() => handleSignIn('apple')}
            disabled={isLoading}
            accessibilityLabel="Sign in with Apple"
            accessibilityRole="button"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 14,
              marginBottom: 12,
              backgroundColor: '#000',
              borderRadius: 8,
              opacity: isLoading ? 0.5 : 1,
              minHeight: 52,
            }}
          >
            <Text style={{ color: 'white', fontSize: 16, fontWeight: '600' }}>
              Continue with Apple
            </Text>
          </Pressable>
        )}

        {/* Cancel */}
        <Pressable
          onPress={() => router.canDismiss() && router.dismiss()}
          accessibilityLabel="Cancel sign in"
          accessibilityRole="button"
          style={{ paddingVertical: 12, alignItems: 'center' }}
        >
          <Text className="text-body text-textMuted dark:text-textMuted-dark">
            Not now
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
