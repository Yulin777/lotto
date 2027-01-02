import React from 'react';
import { render } from '@testing-library/react-native';
import { groupsInLanguage } from './whatsNew';
import { WhatsNewScreen } from './whatsNewScreen';
import { useUIStore } from '@/features/ui/uiStore';
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));

jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

// The screen reads the generated module; pin it so the test does not depend on
// what the latest release happens to say.
jest.mock('@/lib/generated/changelogData', () => ({
  changelogReleases: [
    {
      date: '2027-01-05',
      note: '',
      groups: [
        {
          category: 'new',
          entries: [
            { en: 'A new row in Profile.', he: 'שורה חדשה בפרופיל.' },
            { en: 'English only line.', he: '' },
          ],
        },
        { category: 'fixed', entries: [{ en: 'A fix.', he: '' }] },
      ],
    },
  ],
}));

const release = {
  date: '2027-01-05',
  note: '',
  groups: [
    {
      category: 'new' as const,
      entries: [
        { en: 'A new row in Profile.', he: 'שורה חדשה בפרופיל.' },
        { en: 'English only line.', he: '' },
      ],
    },
    { category: 'fixed' as const, entries: [{ en: 'A fix.', he: '' }] },
  ],
};

describe('groupsInLanguage', () => {
  it('shows the Hebrew line when it exists and English otherwise', () => {
    expect(groupsInLanguage(release, 'he')).toEqual([
      { category: 'new', lines: ['שורה חדשה בפרופיל.', 'English only line.'] },
      { category: 'fixed', lines: ['A fix.'] },
    ]);
  });

  it('shows English for an English reader', () => {
    expect(groupsInLanguage(release, 'en')[0].lines).toEqual(['A new row in Profile.', 'English only line.']);
  });

  it('handles an empty release', () => {
    expect(groupsInLanguage(null, 'he')).toEqual([]);
  });
});

describe('WhatsNewScreen', () => {
  it('renders the newest release notes in Hebrew', async () => {
    useUIStore.setState({ language: 'he' });
    const screen = await render(<WhatsNewScreen />);
    expect(screen.getByText('מה חדש')).toBeTruthy();
    expect(screen.getByText('חדש')).toBeTruthy();
    expect(screen.getByText(/שורה חדשה בפרופיל/)).toBeTruthy();
    expect(screen.getByTestId('whatsNew-fixed')).toBeTruthy();
  });

  it('shows the build stamp so the exact build is identifiable', async () => {
    useUIStore.setState({ language: 'en' });
    const screen = await render(<WhatsNewScreen />);
    // No EXPO_PUBLIC_BUILD_* in Jest: honest dev stamp, real app version.
    expect(screen.getByTestId('whatsNew-build')).toBeTruthy();
    expect(screen.getByText(/Version \d+\.\d+\.\d+ · dev · dev/)).toBeTruthy();
  });

  it('keeps the stamp LTR inside a Hebrew paragraph', async () => {
    useUIStore.setState({ language: 'he' });
    const screen = await render(<WhatsNewScreen />);
    const stamp = screen.getByTestId('whatsNew-build');
    const flat = Object.assign({}, ...[].concat(stamp.props.style));
    expect(flat.textAlign).toBe('right');
    expect(screen.getByText(/\d+\.\d+\.\d+ · dev · dev/)).toBeTruthy();
  });

  it('renders the notes in English for an English reader', async () => {
    useUIStore.setState({ language: 'en' });
    const screen = await render(<WhatsNewScreen />);
    expect(screen.getByText("What's new")).toBeTruthy();
    expect(screen.getByText(/A new row in Profile/)).toBeTruthy();
  });
});
