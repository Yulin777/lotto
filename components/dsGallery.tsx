import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  Badge,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  Icon,
  IconButton,
  ListRow,
  RangeSlider,
  Screen,
  SectionLabel,
  SegmentedControl,
  Sheet,
  Skeleton,
  Slider,
  Stack,
  Row,
  SwitchRow,
  Text,
  Toggle,
  icons,
  spacing,
} from '@/design-system';
import { useTranslation } from '@/lib/i18n';

/**
 * Primitive gallery for the Playwright visual-regression matrix
 * (#282). One section per screenshot (`?section=type|actions|rows|sheet`)
 * so representative variants/states of each primitive render
 * inside the 390x844 viewport instead of below a scroll fold a
 * screenshot cannot see. Coverage is representative, not
 * exhaustive: e.g. Sheet is center-placement only and several
 * primitives show a subset of sizes/tones/states.
 *
 * Reachable only in dev or on a localhost web origin (see
 * `isDsGalleryEnabled`): the CI/local Playwright export is served
 * from localhost, a hosted production bundle and a production
 * native build redirect away. The gallery composes only DS
 * primitives with fixed sample content — no stores, no network,
 * no user data — one of the stability measures (not a
 * determinism guarantee) for the light/dark x EN/HE matrix.
 * Sample labels that are product copy go through i18n;
 * primitive names stay literal identifiers in both languages.
 */
export type DsGallerySection = 'type' | 'actions' | 'rows' | 'sheet';

export function isDsGalleryEnabled(
  isDev: boolean,
  platformOs: string,
  hostname: string | undefined,
): boolean {
  if (isDev) return true;
  return platformOs === 'web' && (hostname === 'localhost' || hostname === '127.0.0.1');
}

export function dsGalleryEnabledHere(): boolean {
  const hostname =
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hostname : undefined;
  return isDsGalleryEnabled(__DEV__, Platform.OS, hostname);
}

const noop = () => {};

function TypeSection() {
  const { t } = useTranslation();
  return (
    <Stack gap="md">
      <SectionLabel>Text</SectionLabel>
      <Text variant="display">Display 28</Text>
      <Text variant="title">Title 20</Text>
      <Text variant="heading">Heading 17</Text>
      <Text variant="body">{t('mySets.deleteBody')}</Text>
      <Text variant="bodySm" tone="secondary">bodySm secondary</Text>
      <Row gap="md" wrap>
        <Text variant="caption" tone="danger">danger</Text>
        <Text variant="caption" tone="success">success</Text>
        <Text variant="caption" tone="accent">accent</Text>
        <Text variant="captionSm">captionSm 12.5</Text>
      </Row>
      <Divider />
      <SectionLabel>Card</SectionLabel>
      <Card testID="gallery-card-outline" padding="md" gap="xs">
        <Text variant="heading">Card outline</Text>
        <Text variant="bodySm" tone="secondary">
          {t('mySets.deleteBody')}
        </Text>
      </Card>
      <Card variant="elevated" borderTone="strong" padding="md">
        <Text variant="body">Card elevated strong</Text>
      </Card>
      <SectionLabel>EmptyState / Skeleton</SectionLabel>
      <EmptyState
        icon={<Icon icon={icons.Bookmark} size="lg" />}
        title={t('mySets.deleteTitle')}
        body={t('mySets.deleteBody')}
      />
      <Row gap="md" align="center">
        <Skeleton shape="circle" width={40} height={40} />
        <Stack gap="sm" style={styles.flex}>
          <Skeleton shape="pill" height={14} />
          <Skeleton shape="rect" height={14} width="60%" />
        </Stack>
      </Row>
    </Stack>
  );
}

function ActionsSection() {
  const { t } = useTranslation();
  return (
    <Stack gap="md">
      <SectionLabel>Button</SectionLabel>
      <Button variant="primary" onPress={noop}>
        {t('common.saveSet')}
      </Button>
      <Row gap="sm">
        <Button variant="secondary" style={styles.flex} onPress={noop}>
          {t('common.cancel')}
        </Button>
        <Button variant="destructive" style={styles.flex} onPress={noop}>
          {t('common.delete')}
        </Button>
      </Row>
      <Row gap="sm" align="center">
        <Button variant="ghost" size="sm" onPress={noop}>
          ghost sm
        </Button>
        <Button variant="primary" size="lg" style={styles.flex} onPress={noop}>
          primary lg
        </Button>
      </Row>
      <Row gap="sm">
        <Button variant="primary" disabled style={styles.flex} onPress={noop}>
          disabled
        </Button>
        <Button variant="secondary" loading style={styles.flex} onPress={noop}>
          loading
        </Button>
      </Row>
      <SectionLabel>IconButton / Icon</SectionLabel>
      <Row gap="md" align="center">
        <IconButton icon={icons.X} variant="secondary" accessibilityLabel={t('common.close')} onPress={noop} />
        <IconButton icon={icons.Plus} variant="primary" accessibilityLabel="Plus" onPress={noop} />
        <IconButton icon={icons.Trash2} variant="destructive" accessibilityLabel={t('common.delete')} onPress={noop} />
        <IconButton icon={icons.Star} variant="ghost" disabled accessibilityLabel="Star" onPress={noop} />
        <Icon icon={icons.ChevronRight} size="lg" tone="accent" directional />
        <Icon icon={icons.Crown} size="md" tone="strong" />
      </Row>
      <SectionLabel>Chip</SectionLabel>
      <Row gap="sm" wrap>
        <Chip selected onPress={noop}>
          selected
        </Chip>
        <Chip onPress={noop}>unselected</Chip>
        <Chip disabled onPress={noop}>disabled</Chip>
      </Row>
      <SectionLabel>Badge</SectionLabel>
      <Row gap="sm" wrap>
        <Badge>neutral</Badge>
        <Badge tone="primary">primary</Badge>
        <Badge tone="accent">accent</Badge>
        <Badge tone="success">success</Badge>
        <Badge tone="danger">danger</Badge>
        <Badge tone="strong">strong</Badge>
      </Row>
    </Stack>
  );
}

function RowsSection() {
  const { t } = useTranslation();
  const [segment, setSegment] = useState('light');
  const [switchOn, setSwitchOn] = useState(true);
  const [toggleOn, setToggleOn] = useState(false);
  return (
    <Stack gap="md">
      <SectionLabel>ListRow</SectionLabel>
      <Card padding="none">
        <ListRow
          label={t('profile.theme')}
          description="ListRow static"
          leading={<Icon icon={icons.Moon} />}
          trailing={<Text variant="bodySm" tone="secondary">value</Text>}
        />
        <Divider inset="lg" />
        <ListRow
          label="ListRow selected"
          leading={<Icon icon={icons.Check} tone="accent" />}
          trailing={<Icon icon={icons.ChevronRight} directional />}
          selected
          onPress={noop}
        />
      </Card>
      <SectionLabel>SwitchRow / Toggle</SectionLabel>
      <SwitchRow
        label="SwitchRow on"
        description={t('mySets.deleteBody')}
        leading={<Icon icon={icons.Bell} />}
        value={switchOn}
        onValueChange={setSwitchOn}
      />
      <SwitchRow label="SwitchRow off disabled" value={false} disabled onValueChange={noop} />
      <Row gap="lg" align="center">
        <Toggle value={toggleOn} onToggle={setToggleOn} label="Toggle off" />
        <Toggle value onToggle={noop} label="Toggle on" />
        <Toggle value={false} disabled onToggle={noop} label="Toggle disabled" />
      </Row>
      <SectionLabel>SegmentedControl</SectionLabel>
      <SegmentedControl value={segment} onValueChange={setSegment} accessibilityLabel={t('profile.theme')}>
        <SegmentedControl.Item value="light" icon={<Icon icon={icons.Sun} size="sm" />}>
          Light
        </SegmentedControl.Item>
        <SegmentedControl.Item value="dark" icon={<Icon icon={icons.Moon} size="sm" />}>
          Dark
        </SegmentedControl.Item>
        <SegmentedControl.Item value="system" icon={<Icon icon={icons.Monitor} size="sm" />}>
          System
        </SegmentedControl.Item>
      </SegmentedControl>
      <SectionLabel>Slider / RangeSlider</SectionLabel>
      <Slider enabled label="Slider" value={18} minimumValue={1} maximumValue={37} onToggle={noop} onValueChange={noop} />
      <RangeSlider
        enabled
        label="RangeSlider"
        minValue={5}
        maxValue={30}
        min={1}
        max={37}
        onToggle={noop}
        onMinChange={noop}
        onMaxChange={noop}
      />
    </Stack>
  );
}

function SheetSection() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <Stack gap="md">
      <SectionLabel>Sheet center</SectionLabel>
      <Text variant="body" tone="secondary">
        {t('mySets.deleteBody')}
      </Text>
      <Button testID="gallery-open-sheet" variant="primary" onPress={() => setVisible(true)}>
        Open sheet
      </Button>
      <Sheet
        testID="gallery-sheet"
        visible={visible}
        placement="center"
        accessibilityLabel={t('mySets.deleteTitle')}
        closeLabel={t('common.close')}
        style={styles.sheet}
        onClose={() => setVisible(false)}
      >
        <Stack gap="md">
          <Text variant="heading" accessibilityRole="header">
            {t('mySets.deleteTitle')}
          </Text>
          <Text variant="bodySm" tone="secondary">
            {t('mySets.deleteBody')}
          </Text>
          <Button variant="destructive" onPress={() => setVisible(false)}>
            {t('common.delete')}
          </Button>
          <Button variant="secondary" onPress={() => setVisible(false)}>
            {t('common.cancel')}
          </Button>
        </Stack>
      </Sheet>
    </Stack>
  );
}

export function DsGallery({ section }: { section: DsGallerySection }) {
  return (
    <Screen testID="ds-gallery" padding="lg" edges={['top', 'start', 'end']}>
      <View style={styles.root}>
        {section === 'type' ? <TypeSection /> : null}
        {section === 'actions' ? <ActionsSection /> : null}
        {section === 'rows' ? <RowsSection /> : null}
        {section === 'sheet' ? <SheetSection /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { paddingBottom: spacing.xxl },
  flex: { flex: 1 },
  // Center sheets shrink-wrap; the language shell stretches (Sheet docs).
  sheet: { width: '100%' },
});
