import { useState } from 'react';
import { story } from '../stories/storyDecorator';
import { icons } from '../index';
import { Icon } from './Icon';
import { SegmentedControl } from './SegmentedControl';
import { Stack } from './Stack';

export default { title: 'Primitives/SegmentedControl', component: SegmentedControl };

const All = () => {
  const [theme, setTheme] = useState('system');
  const [range, setRange] = useState('all');
  return (
    <Stack gap="md">
      <SegmentedControl value={theme} onValueChange={setTheme} accessibilityLabel="Theme">
        <SegmentedControl.Item value="system" icon={<Icon icon={icons.Monitor} size="sm" />}>
          System
        </SegmentedControl.Item>
        <SegmentedControl.Item value="light" icon={<Icon icon={icons.Sun} size="sm" />}>
          Light
        </SegmentedControl.Item>
        <SegmentedControl.Item value="dark" icon={<Icon icon={icons.Moon} size="sm" />}>
          Dark
        </SegmentedControl.Item>
      </SegmentedControl>
      <SegmentedControl value={range} onValueChange={setRange} accessibilityLabel="Range">
        <SegmentedControl.Item value="30">Last 30 days</SegmentedControl.Item>
        <SegmentedControl.Item value="all">All time</SegmentedControl.Item>
        <SegmentedControl.Item value="locked" disabled>
          Locked
        </SegmentedControl.Item>
      </SegmentedControl>
      <SegmentedControl value="on" onValueChange={() => {}} accessibilityLabel="Disabled" disabled>
        <SegmentedControl.Item value="on">On</SegmentedControl.Item>
        <SegmentedControl.Item value="off">Off</SegmentedControl.Item>
      </SegmentedControl>
    </Stack>
  );
};
export const States = story(All);
export const StatesDark = story(All, 'dark');
export const StatesDarkRtl = story(All, 'dark', 'rtl');
