import { PlusIcon } from '@channel.io/bezier-icons'
import userEvent from '@testing-library/user-event'

import { render } from '~/src/utils/test'

import { IconButton } from './IconButton'

describe('AlphaIconButton disclosure indicator', () => {
  it('keeps the existing button without an indicator by default', () => {
    const { getByRole } = render(
      <IconButton aria-label="More options" content={PlusIcon} />
    )
    const button = getByRole('button', { name: 'More options' })

    expect(button.querySelectorAll('svg')).toHaveLength(1)
    expect(button).not.toHaveAttribute('dropdown')
  })

  it('shows a decorative chevron while preserving consumer-owned ARIA state', () => {
    const { getByRole, rerender } = render(
      <IconButton
        aria-expanded={false}
        aria-label="More options"
        content={PlusIcon}
        dropdown="chevron-small-down"
      />
    )
    const button = getByRole('button', { name: 'More options' })
    const downSource = button.querySelector('svg[aria-hidden="true"]')?.innerHTML

    expect(downSource).toBeTruthy()
    expect(button.querySelectorAll('svg')).toHaveLength(2)
    expect(button).not.toHaveAttribute('dropdown')
    expect(button).toHaveAttribute('aria-expanded', 'false')

    rerender(
      <IconButton
        aria-expanded
        aria-label="More options"
        content={PlusIcon}
        dropdown="chevron-small-up"
      />
    )
    const upSource = button.querySelector('svg[aria-hidden="true"]')?.innerHTML

    expect(upSource).toBeTruthy()
    expect(upSource).not.toEqual(downSource)
    expect(button).toHaveAttribute('aria-expanded', 'true')
  })

  it('keeps normal keyboard activation and prevents click while loading', async () => {
    const user = userEvent.setup()
    const onClick = jest.fn()
    const { getByRole, rerender } = render(
      <IconButton
        aria-label="More options"
        content={PlusIcon}
        dropdown="chevron-small-down"
        onClick={onClick}
      />
    )

    await user.tab()
    expect(getByRole('button', { name: 'More options' })).toHaveFocus()
    await user.keyboard('{Enter} ')
    expect(onClick).toHaveBeenCalledTimes(2)

    rerender(
      <IconButton
        aria-label="More options"
        content={PlusIcon}
        dropdown="chevron-small-down"
        loading
        onClick={onClick}
      />
    )
    const button = getByRole('button', { name: 'More options' })

    expect(button).toBeDisabled()
    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(2)
  })
})
