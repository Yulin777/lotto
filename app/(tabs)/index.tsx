import { ErrorBoundary } from '@/components/errorBoundary';
import { BuildScreen } from '@/features/sets/buildScreen';

export default function BuildTab() {
  return (
    <ErrorBoundary>
      <BuildScreen />
    </ErrorBoundary>
  );
}
