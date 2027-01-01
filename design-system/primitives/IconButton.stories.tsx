import { icons } from '../index';
import { story } from '../stories/storyDecorator';
import { IconButton, type IconButtonSize, type IconButtonVariant } from './IconButton';

export default {
  title: 'Primitives/IconButton',
  component: IconButton,
};

const VARIANTS: IconButtonVariant[] = ['ghost', 'secondary', 'primary', 'destructive'];
const SIZES: IconButtonSize[] = ['sm', 'md', 'lg'];
const noop = () => {};

const AllVariants = () => (
  <>
    {VARIANTS.map((variant) => (
      <IconButton
        key={variant}
        icon={icons.X}
        accessibilityLabel={`Close (${variant})`}
        variant={variant}
        onPress={noop}
      />
    ))}
  </>
);
export const Variants = story(AllVariants);
export const VariantsDark = story(AllVariants, 'dark');
export const VariantsDarkRtl = story(AllVariants, 'dark', 'rtl');

const AllSizes = () => (
  <>
    {SIZES.map((size) => (
      <IconButton
        key={size}
        icon={icons.Plus}
        accessibilityLabel={`Add (${size})`}
        size={size}
        variant="secondary"
        onPress={noop}
      />
    ))}
  </>
);
export const Sizes = story(AllSizes);
export const SizesDark = story(AllSizes, 'dark');

/** Every variant x disabled/loading; pressed is scale-only (spec-pinned). */
const States = () => (
  <>
    {VARIANTS.map((variant) => (
      <IconButton
        key={`${variant}-disabled`}
        icon={icons.Bell}
        accessibilityLabel={`Notifications (${variant} disabled)`}
        variant={variant}
        disabled
        onPress={noop}
      />
    ))}
    {VARIANTS.map((variant) => (
      <IconButton
        key={`${variant}-loading`}
        icon={icons.Bell}
        accessibilityLabel={`Notifications (${variant} loading)`}
        variant={variant}
        loading
        onPress={noop}
      />
    ))}
  </>
);
export const AllStates = story(States);
export const AllStatesDark = story(States, 'dark');
export const AllStatesDarkRtl = story(States, 'dark', 'rtl');

const Directional = () => (
  <IconButton
    icon={icons.ChevronRight}
    accessibilityLabel="Next"
    variant="secondary"
    directional
    onPress={noop}
  />
);
export const DirectionalLtr = story(Directional);
export const DirectionalRtl = story(Directional, 'light', 'rtl');
export const DirectionalDarkRtl = story(Directional, 'dark', 'rtl');
