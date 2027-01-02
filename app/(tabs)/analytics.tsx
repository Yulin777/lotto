import { ErrorBoundary } from '@/components/errorBoundary';
import { AnalyticsScreen } from '@/features/analytics/analyticsScreen';

export default function AnalyticsTab() {
  return (
    <ErrorBoundary>
      <AnalyticsScreen />
    </ErrorBoundary>
  );
}
