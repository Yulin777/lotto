// Runs after the test framework is installed, so beforeEach exists here (#72 review).
// The app starts in Hebrew; the specs assert English unless they ask otherwise, and a
// reset per test stops a spec that switches language from leaking into the next one in
// the same file.
const { useUIStore } = require('@/features/ui/uiStore');

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});
