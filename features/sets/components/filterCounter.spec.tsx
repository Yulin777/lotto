import React, { createRef } from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { FilterCounter } from './filterCounter';
import type { CounterProps } from './filterDetails';

const counterProps = (onPress = jest.fn()) =>
  ({ ref: createRef(), onPress } as unknown as CounterProps);

/** The counter both card headers compose (#323, finding 7). */
describe('FilterCounter (#323)', () => {
  it('is a button that reports its expanded state and opens the list on press', async () => {
    const onPress = jest.fn();
    const ref = createRef();
    const { getByTestId, getByRole } = await render(
      <FilterCounter
        canShowFilters
        showFilters
        counterProps={{ ref, onPress } as unknown as CounterProps}
        accessibilityLabel="2 filters"
        testID="counter"
      >
        <Text>2 filters</Text>
      </FilterCounter>,
    );

    const button = getByRole('button', { name: '2 filters' });
    expect(button.props.accessibilityState).toMatchObject({ expanded: true });
    // The 10pt slop is what makes a 12pt count tappable at all.
    expect(getByTestId('counter').props.hitSlop).toEqual({ top: 10, bottom: 10, left: 10, right: 10 });
    await fireEvent.press(getByTestId('counter'));
    expect(onPress).toHaveBeenCalled();
    // The counter's ref has to reach the pressable: the card's touch-outside-to-close
    // compares touches against it, and a dropped ref breaks that on native only (#323 review).
    expect(ref.current).not.toBeNull();
  });

  it('reports the closed state too, so the toggle is announced both ways', async () => {
    const { getByRole } = await render(
      <FilterCounter
        canShowFilters
        showFilters={false}
        counterProps={counterProps()}
        accessibilityLabel="1 filter"
      >
        <Text>1 filter</Text>
      </FilterCounter>,
    );

    expect(getByRole('button', { name: '1 filter' }).props.accessibilityState).toMatchObject({
      expanded: false,
    });
  });

  it('carries the long-press menu where the card has one, and not where it does not', async () => {
    const onLongPress = jest.fn();
    const withMenu = await render(
      <FilterCounter
        canShowFilters
        showFilters={false}
        counterProps={counterProps()}
        accessibilityLabel="Manual"
        onLongPress={onLongPress}
        testID="counter"
      >
        <Text>Manual</Text>
      </FilterCounter>,
    );
    await fireEvent(withMenu.getByTestId('counter'), 'longPress');
    expect(onLongPress).toHaveBeenCalled();

    // Without a menu a long press is just a press that took longer: it must not
    // fire the toggle. (The 400ms itself is Pressability config, not host props,
    // so it is asserted where it is observable: the badge menu in setCard.spec.)
    const onPress = jest.fn();
    const withoutMenu = await render(
      <FilterCounter
        canShowFilters
        showFilters={false}
        counterProps={counterProps(onPress)}
        accessibilityLabel="1 / 3"
        testID="counter"
      >
        <Text>1 / 3</Text>
      </FilterCounter>,
    );
    await fireEvent(withoutMenu.getByTestId('counter'), 'longPress');
    expect(onPress).not.toHaveBeenCalled();
  });

  it('renders the same content as a plain view when this card has no filters to show', async () => {
    const onPress = jest.fn();
    const { getByText, queryByRole } = await render(
      <FilterCounter
        canShowFilters={false}
        showFilters={false}
        counterProps={counterProps(onPress)}
        accessibilityLabel="0 filters"
        onLongPress={jest.fn()}
      >
        <Text>0 filters</Text>
      </FilterCounter>,
    );

    // Nothing to open, so nothing pretends to be a control: the text still shows.
    expect(getByText('0 filters')).toBeTruthy();
    expect(queryByRole('button')).toBeNull();
    await fireEvent.press(getByText('0 filters'));
    expect(onPress).not.toHaveBeenCalled();
  });
});
