import React from 'react';
import type {Meta, StoryObj} from '@storybook/react';

import {MoviesList} from './MoviesList';

const meta: Meta<typeof MoviesList> = {
  component: MoviesList,
};

export default meta;

type Story = StoryObj<typeof MoviesList>;

export const Basic: Story = {args: {}};
