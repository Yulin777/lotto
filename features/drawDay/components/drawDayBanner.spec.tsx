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
  it('renders as invisible (height 0) when phase is inactive', () => {
    const { getByTestId } = render(
      <DrawDayBanner phase="inactive" bannerText="" />,
    );
    // Banner exists but is animated to 0 height/opacity
    expect(getByTestId('draw-day-banner')).toBeTruthy();
  });

  it('renders banner with countdown text', () => {
    const { getByTestId } = render(
      <DrawDayBanner phase="countdown" bannerText="Draw in 14h 35m" />,
    );
    expect(getByTestId('draw-day-banner')).toBeTruthy();
    expect(getByTestId('draw-day-banner-text').props.children).toBe('Draw in 14h 35m');
  });

  it('renders results window text', () => {
    const { getByTestId } = render(
      <DrawDayBanner phase="resultsWindow" bannerText="Draw happening now..." />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe('Draw happening now...');
  });

  it('renders results ready text with sets', () => {
    const text = 'Results are in \u2014 reveal your sets';
    const { getByTestId } = render(
      <DrawDayBanner phase="resultsReady" bannerText={text} />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe(text);
  });

  it('renders results ready text without sets', () => {
    const text = 'Results are in \u2014 check the winning numbers';
    const { getByTestId } = render(
      <DrawDayBanner phase="resultsReady" bannerText={text} />,
    );
    expect(getByTestId('draw-day-banner-text').props.children).toBe(text);
  });
});
