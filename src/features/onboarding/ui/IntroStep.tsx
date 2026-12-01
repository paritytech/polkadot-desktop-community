import { type ComponentType } from 'react';

import {
  ActivityIcon,
  AppWindowIcon,
  CameraIcon,
  LayersIcon,
  LayoutDashboardIcon,
  LinkIcon,
  MessageCircleIcon,
  PackageIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  UserRoundIcon,
  UsersIcon,
} from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { type IntroInfoStep } from '../types';

import { BrandLockup } from './BrandLockup';
import { StepCopy } from './StepCopy';
import { StepRows } from './StepRows';

type Props = {
  step: IntroInfoStep;
};

const INTRO_STEPS: Record<IntroInfoStep, { prefix: string; rows: [ComponentType, string][] }> = {
  welcome: {
    prefix: 'feature.onboarding.welcome',
    rows: [
      [LayersIcon, 'products'],
      [MessageCircleIcon, 'chat'],
      [ShieldCheckIcon, 'safety'],
    ],
  },
  modalities: {
    prefix: 'feature.onboarding.modalities',
    rows: [
      [AppWindowIcon, 'app'],
      [LayoutDashboardIcon, 'widget'],
      [MessageCircleIcon, 'chat'],
      [ActivityIcon, 'background'],
    ],
  },
  chat: {
    prefix: 'feature.onboarding.chat',
    rows: [
      [UsersIcon, 'people'],
      [PackageIcon, 'products'],
    ],
  },
  isolation: {
    prefix: 'feature.onboarding.isolation',
    rows: [
      [CameraIcon, 'device'],
      [LinkIcon, 'chain'],
      [UserRoundIcon, 'identity'],
      [SmartphoneIcon, 'signing'],
    ],
  },
};

export const IntroStep = ({ step }: Props) => {
  const { t } = useTranslation();
  const { prefix, rows } = INTRO_STEPS[step];

  return (
    <>
      {step === 'welcome' ? <BrandLockup /> : null}
      <StepCopy title={t(`${prefix}.title`)} description={t(`${prefix}.description`)} />
      <StepRows
        rows={rows.map(([Icon, row]) => ({
          icon: <Icon />,
          label: t(`${prefix}.${row}.label`),
          description: t(`${prefix}.${row}.description`),
        }))}
      />
    </>
  );
};
