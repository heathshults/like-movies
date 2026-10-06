import React from 'react';
import type {Meta, StoryObj} from '@storybook/react';

import {PerformanceData} from './PerformanceData';

const meta: Meta<typeof PerformanceData> = {
  component: PerformanceData,
};

export default meta;

type Story = StoryObj<typeof PerformanceData>;

export const Basic: Story = {args: {}};
