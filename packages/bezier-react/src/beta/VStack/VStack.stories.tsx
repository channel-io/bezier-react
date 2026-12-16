import React from 'react'

import { type Meta, type StoryFn, type StoryObj } from '@storybook/react'


import { Box } from '~/src/beta/Box'
import { Text } from '~/src/beta/Text'
import { range } from '~/src/utils/number'

import { VStack } from './VStack'


const meta = {
  title: 'Beta components/VStack',
  component: VStack,
} satisfies Meta<typeof VStack>

type Story = StoryObj<typeof meta>

function DecorativeBox({ children }: React.PropsWithChildren<{}>) {
  return (
    <Box
      width={50}
      height={50}
      backgroundColor="fill-neutral-default"
      borderRadius="8"
      borderWidth={1}
      borderColor="border-neutral-default"
    >
      <Text>{children}</Text>
    </Box>
  )
}

const Template: StoryFn<typeof VStack> = (args) => (
  <VStack
    {...args}
    borderColor="border-neutral-default"
    borderWidth={1}
  >
    {range(4).map((i) => (
      <DecorativeBox key={`item-${i}`}>{i + 1}</DecorativeBox>
    ))}
  </VStack>
)

export const Primary: Story = {
  render: Template,
  args: {
    justify: 'start',
    align: 'start',
    reverse: false,
    wrap: true,
    width: 300,
    height: 300,
    spacing: 6,
  },
}

export default meta
