import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { ThemedPressable } from './themedPressable';

describe('ThemedPressable', () => {
  it('splits outer layout props onto Pressable and visual props onto inner View', async () => {
    const { getByRole } = await render(
      <ThemedPressable
        accessibilityRole="button"
        style={{
          marginHorizontal: 16,
          flex: 1,
          zIndex: 10,
          backgroundColor: '#111113',
          borderRadius: 12,
          paddingVertical: 14,
        }}
      >
        <Text>Tap me</Text>
      </ThemedPressable>,
    );

    const btn = getByRole('button');
    const outerStyle = StyleSheet.flatten(btn.props.style);
    const inner = btn.children[0] as unknown as { props: { style: any } };
    const innerStyle = StyleSheet.flatten(inner.props.style);

    expect(outerStyle).toEqual({ marginHorizontal: 16, flex: 1, zIndex: 10 });
    expect(innerStyle).toMatchObject({
      backgroundColor: '#111113',
      borderRadius: 12,
      paddingVertical: 14,
      flexGrow: 1,
      alignSelf: 'stretch',
    });
  });

  it('invokes onPress when enabled and ignores press when disabled', async () => {
    const onPress = jest.fn();
    const { getByRole, rerender } = await render(
      <ThemedPressable accessibilityRole="button" onPress={onPress}>
        <Text>Action</Text>
      </ThemedPressable>,
    );

    await fireEvent.press(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(
      <ThemedPressable accessibilityRole="button" onPress={onPress} disabled>
        <Text>Action</Text>
      </ThemedPressable>,
    );
    await fireEvent.press(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
