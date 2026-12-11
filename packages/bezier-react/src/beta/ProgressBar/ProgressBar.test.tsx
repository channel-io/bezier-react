import { render } from '~/src/utils/test'

import { ProgressBar } from './ProgressBar'



describe('ProgressBar', () => {
  it('should render progressbar role', () => {
    const { getByRole } = render(<ProgressBar value={0.5} />)

    expect(getByRole('progressbar')).toBeInTheDocument()
  })

  it('should clamp value to valid aria-valuenow range', () => {
    const { getByRole, rerender } = render(<ProgressBar value={2} />)

    expect(getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')

    rerender(<ProgressBar value={-1} />)
    expect(getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  })
})
