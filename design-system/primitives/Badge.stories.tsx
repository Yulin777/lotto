import { story } from '../stories/storyDecorator';
import { icons } from '../index';
import { Badge, type BadgeTone } from './Badge';
import { Icon } from './Icon';
import { Row } from './Stack';

export default { title: 'Primitives/Badge', component: Badge };

const TONES: BadgeTone[] = ['neutral', 'primary', 'accent', 'success', 'danger', 'strong'];
const All = () => (
  <Row gap="sm" wrap>
    {TONES.map((tone) => (
      <Badge key={tone} tone={tone}>{tone}</Badge>
    ))}
    <Badge tone="primary" icon={<Icon icon={icons.Crown} size="sm" />}>PRO</Badge>
    <Badge tone="strong" icon={<Icon icon={icons.Star} size="sm" />}>Strong</Badge>
  </Row>
);
export const Tones = story(All);
export const TonesDark = story(All, 'dark');
export const TonesDarkRtl = story(All, 'dark', 'rtl');
