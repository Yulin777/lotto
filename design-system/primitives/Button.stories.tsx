import { icons } from '../index';
import { story } from '../stories/storyDecorator';
import { Button, type ButtonSize, type ButtonVariant } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

export default {
  title: 'Primitives/Button',
  component: Button,
};

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'destructive'];
const SIZES: ButtonSize[] = ['sm', 'md', 'lg'];
const noop = () => {};

const AllVariants = () => (
  <>
    {VARIANTS.map((variant) => (
      <Button key={variant} variant={variant} onPress={noop}>
        {variant}
      </Button>
    ))}
  </>
);
export const Variants = story(AllVariants);
export const VariantsDark = story(AllVariants, 'dark');
export const VariantsDarkRtl = story(AllVariants, 'dark', 'rtl');

const AllSizes = () => (
  <>
    {SIZES.map((size) => (
      <Button key={size} size={size} onPress={noop}>
        {`size=${size}`}
      </Button>
    ))}
  </>
);
export const Sizes = story(AllSizes);
export const SizesDark = story(AllSizes, 'dark');

/** Every variant x disabled/loading; pressed is scale-only (spec-pinned). */
const States = () => (
  <>
    {VARIANTS.map((variant) => (
      <Button key={`${variant}-disabled`} variant={variant} disabled onPress={noop}>
        {`${variant} disabled`}
      </Button>
    ))}
    {VARIANTS.map((variant) => (
      <Button key={`${variant}-loading`} variant={variant} loading onPress={noop}>
        {`${variant} loading`}
      </Button>
    ))}
  </>
);
export const AllStates = story(States);
export const AllStatesDark = story(States, 'dark');
export const AllStatesDarkRtl = story(States, 'dark', 'rtl');

const WithIcon = () => (
  <>
    <Button onPress={noop} icon={<Icon icon={icons.Plus} size="sm" />}>
      Add set (icon start, tone inherited)
    </Button>
    <Button
      variant="secondary"
      onPress={noop}
      iconPosition="end"
      icon={<Icon icon={icons.ChevronRight} size="sm" directional />}
    >
      Continue (icon end)
    </Button>
    <Button variant="destructive" onPress={noop} icon={<Icon icon={icons.Trash2} size="sm" />}>
      Delete
    </Button>
    <Button
      onPress={noop}
      accessibilityLabel="Composed label"
      icon={<Icon icon={icons.Star} size="sm" />}
    >
      <Text variant="body" weight="600">
        Composed children (tone inherited)
      </Text>
    </Button>
  </>
);
export const IconSlots = story(WithIcon);
export const IconSlotsRtl = story(WithIcon, 'light', 'rtl');
export const IconSlotsDarkRtl = story(WithIcon, 'dark', 'rtl');
