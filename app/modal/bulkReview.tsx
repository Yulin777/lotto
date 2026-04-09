import { useState, useCallback } from 'react';
import { View, Text, Pressable, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { X } from 'lucide-react-native';
import { useBulkStore } from '@/features/sets/bulkStore';
import { useSetStore } from '@/features/sets/setStore';
import { useEntitlements } from '@/lib/entitlements';
import { SwipeCard } from '@/features/sets/components/swipeCard';

export default function BulkReviewScreen() {
  const sets = useBulkStore((s) => s.sets);
  const filterConfig = useBulkStore((s) => s.filterConfig);
  const clearBulk = useBulkStore((s) => s.clear);
  const addSet = useSetStore((s) => s.addSet);

  const { canSaveSet, setCount, setLimit } = useEntitlements();
  const [savedCount, setSavedCount] = useState(0);
  const [reviewedIndices, setReviewedIndices] = useState<Set<number>>(
    new Set(),
  );

  const remaining = sets.length - reviewedIndices.size;

  const handleSave = useCallback(
    (index: number) => {
      const set = sets[index];
      if (!set || !canSaveSet) return;
      addSet({
        userId: '',
        numbers: set.numbers,
        strongNumber: set.strongNumber,
        setSize: set.numbers.length as 6 | 8 | 10 | 12,
        isDoubleLotto: false,
        isPinned: false,
        source: 'smart_pick',
        filterConfig,
      });
      setSavedCount((c) => c + 1);
      setReviewedIndices((prev) => new Set(prev).add(index));
    },
    [sets, filterConfig, addSet, canSaveSet],
  );

  const handleDismiss = useCallback((index: number) => {
    setReviewedIndices((prev) => new Set(prev).add(index));
  }, []);

  const allReviewed = reviewedIndices.size >= sets.length;

  const handleDone = useCallback(() => {
    clearBulk();
    if (router.canDismiss()) {
      router.dismissAll();
    } else {
      router.back();
    }
  }, [clearBulk]);

  if (sets.length === 0) {
    return (
      <SafeAreaView
        style={{
          backgroundColor: '#08080E',
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: '#9CA3AF', fontSize: 16 }}>
          No sets to review
        </Text>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          style={{
            marginTop: 16,
            minHeight: 44,
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 16 }}>
            Go Back
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={{ backgroundColor: '#08080E', flex: 1 }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}
            >
              <X size={22} color="#9CA3AF" />
            </Pressable>
            <Text
              style={{ color: '#F0F0F5', fontSize: 18, fontWeight: '700' }}
            >
              Review Generated Sets
            </Text>
          </View>
          <Text style={{ color: '#9CA3AF', fontSize: 13, marginTop: 4, marginStart: 44 }}>
            Swipe right to save, left to dismiss
          </Text>
        </View>

        {/* Set limit warning */}
        {!canSaveSet && (
          <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
            <Text style={{ color: '#F59E0B', fontSize: 13, textAlign: 'center' }}>
              {setCount}/{setLimit} sets saved — swipe to save is disabled
            </Text>
            <Pressable
              onPress={() => router.push('/modal/upgrade')}
              accessibilityRole="button"
              style={{ alignItems: 'center', minHeight: 36, justifyContent: 'center' }}
            >
              <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 13 }}>
                Upgrade for unlimited
              </Text>
            </Pressable>
          </View>
        )}

        {/* Counter */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 16,
            paddingVertical: 8,
          }}
        >
          <Text
            style={{ color: '#22C55E', fontSize: 14, fontWeight: '600' }}
          >
            Saved: {savedCount}
          </Text>
          <Text style={{ color: '#9CA3AF', fontSize: 14 }}>
            Remaining: {remaining}
          </Text>
        </View>

        {/* Cards or completion */}
        {allReviewed ? (
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
            }}
          >
            <Text
              style={{ color: '#F0F0F5', fontSize: 18, fontWeight: '600' }}
            >
              All done!
            </Text>
            <Text style={{ color: '#9CA3AF', fontSize: 14 }}>
              Saved {savedCount} of {sets.length} sets
            </Text>
            <Pressable
              onPress={handleDone}
              accessibilityRole="button"
              accessibilityLabel="Return to Build screen"
              style={{
                marginTop: 16,
                minHeight: 48,
                paddingHorizontal: 32,
                borderRadius: 9999,
                backgroundColor: '#7C3AED',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{ color: 'white', fontWeight: '600', fontSize: 16 }}
              >
                Done
              </Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingBottom: 32,
            }}
          >
            {sets.map((set, i) =>
              reviewedIndices.has(i) ? null : (
                <SwipeCard
                  key={i}
                  set={set}
                  index={i}
                  total={sets.length}
                  onSave={() => handleSave(i)}
                  onDismiss={() => handleDismiss(i)}
                />
              ),
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}
