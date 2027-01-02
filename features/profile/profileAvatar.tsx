import { useState } from 'react';
import { View, Image, Platform } from 'react-native';
import { icons } from '@/design-system';

/**
 * The profile photo, with its own fallback states (#319).
 *
 * Moved out of profileScreen.tsx unchanged: it owns two bits of local state (loaded, failed)
 * and a web-only <img> path, none of which belongs in the screen's own layout.
 */
export function ProfileAvatar({ uri, color }: { uri: string | null; color: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const showPhoto = uri !== null && !failed;

  return (
    <>
      {(!showPhoto || !loaded) && <icons.User size={19} color={color} strokeWidth={1.8} />}
      {showPhoto &&
        // React Native Web uses background images and does not apply a referrer policy.
        (Platform.OS === 'web' ? (
          <img
            src={uri}
            alt=""
            referrerPolicy="no-referrer"
            data-testid="profile-avatar"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            style={{
              position: 'absolute',
              top: 0,
              // rtl-allow -- avatar image fills its circle from the top-left corner, width 100%
              left: 0,
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              objectFit: 'cover',
              opacity: loaded ? 1 : 0,
            }}
          />
        ) : (
          <Image
            testID="profile-avatar"
            accessible={false}
            source={{ uri }}
            resizeMode="cover"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            style={{
              position: 'absolute',
              top: 0,
              start: 0,
              width: '100%',
              height: '100%',
              borderRadius: 21,
              opacity: loaded ? 1 : 0,
            }}
          />
        ))}
    </>
  );
}
