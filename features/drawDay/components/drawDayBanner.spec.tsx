import React from 'react';
import { render } from '@testing-library/react-native';
import { DrawDayBanner } from './drawDayBanner';

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return {
    LinearGradient: (props: any) => <View {...props} />,
  };
});

describe('DrawDayBanner', () => {
  it('renders as invisible (height 0) when phase is inactive', async () => {
    const { getByTestId } = await render(
      <DrawDayBanner phase="inactive" bannerText="" />,
    );
    // Banner exists but is animated to 0 height/opacity
    expect(getByTestId('draw-day-banner')).toBeTruthy();
  });

  it('renders banner with countdown text', async () => {
    const { getByTestId } = await render(
      <DrawDayBanner phase="countdown" bannerText="Draw in 14h 35m" />,
    );
    expect(getByTestId('draw-day-banner')).toBeTruthy();
    expect(getByTestId('draw-day-banner-text').props.children).toBe('Sales close in 14h 35m');
  });

  it('renders results window text', async () => {
    const { getByTestId } = await render(
      <DrawDayBanner phase="resultsWindow" bannerText="Draw happening now..." />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe('Draw happening now...');
  });

  it('renders results ready text with sets', async () => {
    const text = 'Results are in \u2014 reveal your sets';
    const { getByTestId } = await render(
      <DrawDayBanner phase="resultsReady" bannerText={text} />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe(text);
  });

  it('renders results ready text without sets', async () => {
    const text = 'Results are in \u2014 check the winning numbers';
    const { getByTestId } = await render(
      <DrawDayBanner phase="resultsReady" bannerText={text} />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe(text);
  });
});

// --- Safe-area top inset coverage ---
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => (globalThis as any).__testInsets,
}));
const mockInsets = { top: 47, bottom: 0, left: 0, right: 0 };
(globalThis as any).__testInsets = mockInsets;

function flatten(style: unknown): Record<string, unknown> {
  const { StyleSheet } = require('react-native');
  return StyleSheet.flatten(style) ?? {};
}

describe('DrawDayBanner safe-area top inset', () => {
  beforeEach(() => {
    mockInsets.top = 47;
  });

  it('pads the visible banner below the status bar and extends its height by the top inset', async () => {
    const { getByTestId } = await render(
      <DrawDayBanner phase="resultsReady" bannerText="Results are in \u2014 reveal your sets" />,
    );
    expect(flatten(getByTestId('draw-day-banner-content').props.style).paddingTop).toBe(47);
    const container = flatten(getByTestId('draw-day-banner').props.style);
    expect(container.height).toBe(47 + 40);
  });

  it('reserves the top inset as a spacer (not the red banner) when inactive', async () => {
    const { getByTestId } = await render(<DrawDayBanner phase="inactive" bannerText="" />);
    const container = flatten(getByTestId('draw-day-banner').props.style);
    expect(container.height).toBe(47);
    // Spacer uses the screen background, not the banner red.
    expect(container.backgroundColor).not.toBe(
      flatten(getByTestId('draw-day-banner-content').props.style).backgroundColor,
    );
    expect(flatten(getByTestId('draw-day-banner-content').props.style).paddingTop).toBe(47);
  });

  it('keeps the original 40px height when there is no top inset', async () => {
    mockInsets.top = 0;
    const { getByTestId } = await render(
      <DrawDayBanner phase="countdown" bannerText="Draw in 14h 35m" />,
    );
    expect(flatten(getByTestId('draw-day-banner').props.style).height).toBe(40);
  });
});

// --- Upcoming jackpot in the banner ---
describe('DrawDayBanner jackpot', () => {
  const jackpot = { jackpot: 5_000_000, doubleJackpot: 10_000_000 };

  it('shows the short jackpot before the countdown, without Double Lotto', async () => {
    const { getByTestId } = await render(
      <DrawDayBanner phase="countdown" bannerText="Draw in 11h 20m" jackpot={jackpot} />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe('₪5M · Sales close in 11h 20m');
  });
  it('does not show the jackpot once results are in', async () => {
    const text = 'Results are in \u2014 check the winning numbers';
    const { getByTestId } = await render(
      <DrawDayBanner phase="resultsReady" bannerText={text} jackpot={jackpot} />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe(text);
  });

  it('shows only the countdown when the jackpot is missing', async () => {
    const { getByTestId } = await render(
      <DrawDayBanner phase="countdown" bannerText="Draw in 11h 20m" jackpot={null} />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe('Sales close in 11h 20m');
  });
});
