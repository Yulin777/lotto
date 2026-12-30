import { memo, useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme, lightColors, darkColors } from '@/lib/theme';

// Editorial Ticket palette: slip red, warm ochre, cobalt accent (from theme tokens).
const DARK_COLORS = [darkColors.primary, darkColors.strong, darkColors.accent];
const LIGHT_COLORS = [lightColors.primary, lightColors.strong, lightColors.accent];
const PARTICLE_COUNT = 24;
const DURATION = 1500;

interface Particle {
  angle: number;
  speed: number;
  color: string;
  size: number;
}

function generateParticles(palette: readonly string[]): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push({
      angle: (i / PARTICLE_COUNT) * 360 + (Math.random() * 30 - 15),
      speed: 40 + Math.random() * 60,
      color: palette[i % palette.length],
      size: 4 + Math.random() * 2,
    });
  }
  return particles;
}

const ConfettiParticle = memo(function ConfettiParticle({
  particle,
  trigger,
}: {
  particle: Particle;
  trigger: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (trigger) {
      progress.value = withTiming(1, {
        duration: DURATION,
        easing: Easing.out(Easing.quad),
      });
    }
  }, [trigger, progress]);

  const rad = (particle.angle * Math.PI) / 180;
  const dx = Math.cos(rad) * particle.speed;
  const dy = Math.sin(rad) * particle.speed;

  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateX: dx * progress.value },
      { translateY: dy * progress.value + 30 * progress.value * progress.value },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: particle.size,
          height: particle.size,
          borderRadius: particle.size / 2,
          backgroundColor: particle.color,
        },
        style,
      ]}
    />
  );
});

interface ConfettiBurstProps {
  trigger: boolean;
}

export const ConfettiBurst = memo(function ConfettiBurst({ trigger }: ConfettiBurstProps) {
  const { isDark } = useTheme();
  const particles = useMemo(
    () => generateParticles(isDark ? DARK_COLORS : LIGHT_COLORS),
    [isDark],
  );

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: '50%',
        // eslint-disable-next-line lotto/no-physical-direction -- centers the burst origin; paired with a translate offset
        left: '50%',
        width: 0,
        height: 0,
        overflow: 'visible',
        zIndex: 10,
      }}
    >
      {trigger &&
        particles.map((p, i) => (
          <ConfettiParticle key={i} particle={p} trigger={trigger} />
        ))}
    </View>
  );
});
