import { Redirect, useLocalSearchParams } from 'expo-router';
import {
  DsGallery,
  dsGalleryEnabledHere,
  type DsGallerySection,
} from '@/components/dsGallery';

const SECTIONS: DsGallerySection[] = ['type', 'actions', 'rows', 'sheet'];

/**
 * DS primitive gallery route (#282), for the Playwright
 * visual-regression matrix only. Dev builds and localhost web
 * (the Playwright export) render it; every other build redirects
 * home, so no hosted/native production surface exposes it.
 */
export default function DsGalleryRoute() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  if (!dsGalleryEnabledHere()) return <Redirect href="/" />;
  const resolved = SECTIONS.includes(section as DsGallerySection)
    ? (section as DsGallerySection)
    : 'type';
  return <DsGallery section={resolved} />;
}
