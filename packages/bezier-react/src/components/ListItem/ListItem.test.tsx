import userEvent from '@testing-library/user-event'

import { render } from '~/src/utils/test'

import { LIST_ITEM_TEST_ID, ListItem } from './ListItem'
import { type ListItemProps } from './ListItem.types'

describe('ListItem', () => {
  let props: ListItemProps

  beforeEach(() => {
    props = {
      content: 'this is content',
      active: false,
    }
  })

  const renderComponent = (optionProps?: Partial<ListItemProps>) =>
    render(
      <ListItem
        {...props}
        {...optionProps}
      />
    )

  it('should have "a tag" related attributes  when "href" prop is string', () => {
    const { getByTestId } = renderComponent({ href: 'https://naver.com' })
    const rendered = getByTestId(LIST_ITEM_TEST_ID)
    expect(rendered).toHaveAttribute('href', 'https://naver.com')
    expect(rendered).toHaveAttribute('rel', 'noopener noreferrer')
    expect(rendered).toHaveAttribute('target', '_blank')
  })

  it('should renders as button if onClick prop exists', () => {
    const { getByRole } = renderComponent({ onClick: jest.fn() })
    expect(getByRole('button')).toBeInTheDocument()
  })

  it('skips a disabled button item when tabbing', async () => {
    const user = userEvent.setup()
    const onClick = jest.fn()
    const { getByRole } = render(
      <>
        <ListItem
          content="Disabled action"
          onClick={onClick}
          disabled
        />
        <button type="button">Next</button>
      </>
    )

    await user.tab()

    const item = getByRole('button', { name: 'Disabled action' })
    expect(getByRole('button', { name: 'Next' })).toHaveFocus()
    expect(item).toBeDisabled()
    await user.click(item)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('removes the destination and skips a disabled link item when tabbing', async () => {
    const user = userEvent.setup()
    const { getByTestId, getByRole } = render(
      <>
        <ListItem
          content="Disabled link"
          href="#destination"
          disabled
        />
        <button type="button">Next</button>
      </>
    )

    await user.tab()

    const item = getByTestId(LIST_ITEM_TEST_ID)
    expect(getByRole('button', { name: 'Next' })).toHaveFocus()
    expect(item.tagName).toBe('A')
    expect(item).not.toHaveAttribute('href')
    expect(item).toHaveAttribute('aria-disabled', 'true')
  })
})
