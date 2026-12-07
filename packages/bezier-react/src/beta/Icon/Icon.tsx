'use client'

import { forwardRef, memo } from 'react'
import * as React from 'react'

import classNames from 'classnames'



import { getMarginStyles, splitByMarginProps } from '~/src/types/props-helpers'
import { colorTokenCssVar } from '~/src/utils/style'

import { type IconProps } from './Icon.types'

import styles from './Icon.module.scss'



/**
 * `Icon` renders a Bezier icon as an SVG element.
 * Inject an icon component from the `@channel.io/bezier-icons` package into the `source` prop.
 * Without `color`, the icon inherits the color of its parent.
 * @example
 *
 * ```tsx
 * import { HeartFilledIcon } from '@channel.io/bezier-icons'
 *
 * <Icon
 *   source={HeartFilledIcon}
 *   size="24"
 *   color="icon-neutral-default"
 * />
 * ```
 */
export const Icon = memo(
  forwardRef<SVGSVGElement, IconProps>(function Icon(props, forwardedRef) {
    const [marginProps, marginRest] = splitByMarginProps(props)
    const marginStyles = getMarginStyles(marginProps)

    const {
      className,
      size = '24',
      color,
      source: SourceElement,
      style,
      role,
      ...rest
    } = marginRest
    const accessible = rest['aria-label'] != null || rest['aria-labelledby'] != null

    return (
      <SourceElement
        ref={forwardedRef}
        style={
          {
            '--b-beta-icon-color': colorTokenCssVar(color),
            ...marginStyles.style,
            ...style,
          } as React.CSSProperties
        }
        className={classNames(
          styles.Icon,
          styles[`size-${size}`],
          marginStyles.className,
          className
        )}
        aria-hidden={accessible ? undefined : true}
        role={accessible ? (role ?? 'img') : role}
        focusable={accessible ? undefined : false}
        {...rest}
      />
    )
  })
)
