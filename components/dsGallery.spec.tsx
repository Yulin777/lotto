import React from 'react';
import { render } from '@testing-library/react-native';
import { ThemeProvider } from '@/design-system';
import { DsGallery, isDsGalleryEnabled } from './dsGallery';

describe('isDsGalleryEnabled (#282)', () => {
  it('allows dev builds on any platform', () => {
    expect(isDsGalleryEnabled(true, 'ios', undefined)).toBe(true);
    expect(isDsGalleryEnabled(true, 'web', 'example.com')).toBe(true);
  });

  it('allows production web only on localhost (the Playwright export)', () => {
    expect(isDsGalleryEnabled(false, 'web', 'localhost')).toBe(true);
    expect(isDsGalleryEnabled(false, 'web', '127.0.0.1')).toBe(true);
  });

  it('redirects hosted production web and production native', () => {
    expect(isDsGalleryEnabled(false, 'web', 'lotto.example.com')).toBe(false);
    expect(isDsGalleryEnabled(false, 'web', undefined)).toBe(false);
    expect(isDsGalleryEnabled(false, 'ios', undefined)).toBe(false);
    expect(isDsGalleryEnabled(false, 'android', 'localhost')).toBe(false);
  });
});

describe('DsGallery sections render their primitives (#282)', () => {
  const renderSection = async (section: 'type' | 'actions' | 'rows' | 'sheet') =>
    await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <DsGallery section={section} />
      </ThemeProvider>,
    );

  it('type section shows the type steps and a card', async () => {
    const { getByText, getByTestId } = await renderSection('type');
    expect(getByText('Display 28')).toBeTruthy();
    expect(getByTestId('gallery-card-outline')).toBeTruthy();
  });

  it('actions section shows button variants and badges', async () => {
    const { getByText } = await renderSection('actions');
    expect(getByText('loading')).toBeTruthy();
    expect(getByText('strong')).toBeTruthy();
  });

  it('sheet section exposes the open trigger the visual spec clicks', async () => {
    const { getByTestId } = await renderSection('sheet');
    expect(getByTestId('gallery-open-sheet')).toBeTruthy();
  });
});
