import { lazy, Suspense, type ComponentType } from 'react';
import { BatchBench, SeatRace } from './ChallengeLabs';
import { PortalLab, CatalogueLab } from './BoundaryLabs';
import { DocumentLab } from './DocumentLab';
import { PaceLab } from './PaceLab';
import { CursorLab, ElementLab } from './QueryLabs';
import { TraceDesk, AudienceLab } from './IncidentLabs';
import { StackMap } from './StackMap';
import { ObjectIdViz } from './ObjectIdViz';
import { NullabilityViz } from './NullabilityViz';
import { CacheViz } from './CacheViz';
import {
  TenantCacheLab,
  DeliveryLab,
  BlastRadiusLab,
  DualWriteLab,
  RetryLab,
  LoaderLab,
  OptimisticLab,
} from './SystemLabs';

const SelectionLab = lazy(() => import('./SelectionLab'));
const TestingLab = lazy(() => import('./TestingLab').then((m) => ({ default: m.TestingLab })));

/** Hand-built visuals referenced from lessons as ```viz <name>```. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BESPOKE: Record<string, ComponentType<{ spec: any }>> = {
  'stack-map': StackMap,
  'batch-bench': BatchBench,
  'seat-race': SeatRace,
  'catalogue-lab': CatalogueLab,
  'portal-lab': PortalLab,
  'document-lab': DocumentLab,
  'pace-lab': PaceLab,
  'cursor-lab': CursorLab,
  'element-lab': ElementLab,
  'trace-desk': TraceDesk,
  'audience-lab': AudienceLab,
  'selection-lab': () => (
    <Suspense fallback={<span role="status">Loading GraphQL…</span>}>
      <SelectionLab />
    </Suspense>
  ),
  'ui-test': () => (
    <Suspense fallback={<span role="status">Loading Testing Library…</span>}>
      <TestingLab />
    </Suspense>
  ),
  objectid: ObjectIdViz,
  nullability: NullabilityViz,
  cache: CacheViz,
  'tenant-cache': TenantCacheLab,
  'delivery-lab': DeliveryLab,
  'blast-radius': BlastRadiusLab,
  'dual-write': DualWriteLab,
  'retry-lab': RetryLab,
  'loader-lab': LoaderLab,
  'optimistic-lab': OptimisticLab,
};
