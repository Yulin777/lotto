import { useColorScheme as useColorSchemeCore } from 'react-native';

export const useColorScheme = () => {
  const coreScheme = useColorSchemeCore();
  // RN 0.88 dropped 'unspecified'; null/undefined means no preference -> light.
  return coreScheme ?? 'light';
};
