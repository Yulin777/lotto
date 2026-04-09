import { ErrorBoundary } from '@/components/errorBoundary';
import { BuildScreen } from '@/features/sets';

export default function BuildTab() {
  return (
    <ErrorBoundary>
      <BuildScreen />
    </ErrorBoundary>
  );
}
