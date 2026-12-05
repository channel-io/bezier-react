import type {
  BezierComponentProps,
  SizeProps,
  VariantProps,
} from '~/src/types/props'

export type ProgressBarSize = 's' | 'm'

export type ProgressBarVariant = 'default' | 'overlaid'

interface ProgressBarOwnProps {
  /**
   * Progress value between 0 and 1.
   * @default 0
   */
  value?: number
}

export interface ProgressBarProps
  extends BezierComponentProps<'div'>,
    SizeProps<ProgressBarSize>,
    VariantProps<ProgressBarVariant>,
    ProgressBarOwnProps {}
