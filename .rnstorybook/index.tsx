// Keep this import first: it loads the polyfills that must run before
// any other Storybook package, and the generated story index.
import { view } from './storybook.requires';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerRootComponent } from 'expo';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/**
 * Dev-only Storybook entry (DS-4, #212). Metro swaps the app entry
 * (expo-router/entry) for this file only when STORYBOOK_ENABLED=true
 * (metro.config.js); production bundles never import it, which the PR
 * bundle grep proves. registerRootComponent is explicit because the
 * swapped entry replaces expo-router's registration side effect.
 *
 * This entry is also the one place that supplies
 * GestureHandlerRootView + SafeAreaProvider for the whole catalog
 * (UI sheets and stories alike); the preview decorator deliberately
 * does not repeat them.
 *
 * Storage keys are namespaced: Storybook persists e.g.
 * `lastOpenedStory` into the same AsyncStorage database as the app
 * (shared bundle id), so prefix every key with `storybook:`.
 */
const STORAGE_PREFIX = 'storybook:';
const StorybookUIRoot = view.getStorybookUI({
  storage: {
    getItem: (key: string) => AsyncStorage.getItem(`${STORAGE_PREFIX}${key}`),
    setItem: (key: string, value: string) =>
      AsyncStorage.setItem(`${STORAGE_PREFIX}${key}`, value),
  },
});

function StorybookRoot() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StorybookUIRoot />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

registerRootComponent(StorybookRoot);

export default StorybookRoot;

const styles = StyleSheet.create({
  root: { flex: 1 },
});
