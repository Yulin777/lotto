import { story } from '../stories/storyDecorator';
import { Skeleton } from './Skeleton';
import { Row, Stack } from './Stack';

export default { title: 'Primitives/Skeleton', component: Skeleton };

const All = () => (
  <Stack gap="md">
    <Skeleton />
    <Skeleton width="60%" />
    <Skeleton shape="pill" width="40%" height={12} />
    <Row gap="sm">
      <Skeleton shape="circle" width={40} />
      <Skeleton shape="circle" width={40} />
      <Skeleton shape="rect" width={80} height={40} />
    </Row>
  </Stack>
);
export const Shapes = story(All);
export const ShapesDark = story(All, 'dark');
export const ShapesDarkRtl = story(All, 'dark', 'rtl');
