import { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from './authProvider';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

export function SignInScreen() {
  const { isAnonymous } = useAuth();
  const { colors } = useTheme();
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
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [isAnonymous, isLoading]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: 'center' }}>
        {/* Header */}
        <Text
          style={{
            fontSize: 26,
            fontWeight: '600',
            letterSpacing: -0.5,
            color: colors.text,
            textAlign: 'center',
            marginBottom: 8,
          }}
        >
          Sign In
        </Text>
        <Text
          style={{
            fontSize: 15,
            lineHeight: 21,
            color: colors.textSecondary,
            textAlign: 'center',
            marginBottom: 32,
          }}
        >
          Sign in to sync your sets across devices. Your existing data will be preserved.
        </Text>

        {/* Error */}
        {error && (
          <View
            style={{
              backgroundColor: colors.surfaceSecondary,
              borderWidth: 1,
              borderColor: colors.danger,
              borderRadius: 10,
              padding: 12,
              marginBottom: 16,
            }}
          >
            <Text style={{ color: colors.danger, fontSize: 14, textAlign: 'center' }}>
              {error}
            </Text>
          </View>
        )}

        {/* Google Sign In */}
        <ThemedPressable
          onPress={() => handleSignIn('google')}
          disabled={isLoading}
          accessibilityLabel="Sign in with Google"
          accessibilityRole="button"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 14,
            marginBottom: 12,
            borderRadius: 12,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            opacity: isLoading ? 0.5 : 1,
            minHeight: 52,
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
            Continue with Google
          </Text>
        </ThemedPressable>

        {/* Apple Sign In (iOS only) */}
        {Platform.OS === 'ios' && (
          <ThemedPressable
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
              backgroundColor: colors.primary,
              borderRadius: 12,
              opacity: isLoading ? 0.5 : 1,
              minHeight: 52,
            }}
          >
            <Text style={{ color: colors.primaryText, fontSize: 15, fontWeight: '600' }}>
              Continue with Apple
            </Text>
          </ThemedPressable>
        )}

        {/* Cancel */}
        <ThemedPressable
          onPress={() => router.canDismiss() && router.dismiss()}
          accessibilityLabel="Cancel sign in"
          accessibilityRole="button"
          style={{ paddingVertical: 12, alignItems: 'center' }}
        >
          <Text style={{ fontSize: 15, color: colors.textMuted }}>
            Not now
          </Text>
        </ThemedPressable>
      </View>
    </SafeAreaView>
  );
}
