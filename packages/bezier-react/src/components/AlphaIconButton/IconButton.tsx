'use client'

import { forwardRef } from 'react'

import {
  ChevronSmallDownIcon,
  ChevronSmallUpIcon,
  isBezierIcon,
} from '@channel.io/bezier-icons'
import classNames from 'classnames'

import { type AlphaIconButtonProps } from '~/src/components/AlphaIconButton'
import { AlphaLoader } from '~/src/components/AlphaLoader'
import { BaseButton } from '~/src/components/BaseButton'
import { type ButtonSize } from '~/src/components/Button'
import { Icon } from '~/src/components/Icon'

import styles from './IconButton.module.scss'

const dropdownIcons = {
  'chevron-small-down': ChevronSmallDownIcon,
  'chevron-small-up': ChevronSmallUpIcon,
}

function getIconSize(size: ButtonSize) {
  return (
    {
      xs: 'xs',
      s: 'xs',
      m: 's',
      l: 's',
      xl: 'm',
    } as const
  )[size]
}

export const IconButton = forwardRef<HTMLButtonElement, AlphaIconButtonProps>(
  function IconButton(
    {
      as = BaseButton,
      color = 'blue',
      variant = 'primary',
      size = 'm',
      active,
      shape = 'rectangle',
      content,
      dropdown,
      loading = false,
      disabled: disabledProp = false,
      className,
      ...rest
    },
    forwardedRef
  ) {
    const Comp = as as typeof BaseButton

    const disabled = loading || disabledProp
    const DropdownIcon = dropdown && dropdownIcons[dropdown]

    return (
      <Comp
        ref={forwardedRef}
        className={classNames(
          styles.IconButton,
          styles[`size-${size}`],
          styles[`variant-${variant}`],
          styles[`color-${color}`],
          styles[`shape-${shape}`],
          DropdownIcon && styles.hasDropdown,
          active && styles.active,
          className
        )}
        disabled={disabled}
        {...rest}
      >
        <div
          className={classNames(
            styles.ButtonContent,
            loading && styles.loading
          )}
        >
          {isBezierIcon(content) ? (
            <Icon
              size={getIconSize(size)}
              source={content}
              className={styles.ButtonIcon}
            />
          ) : (
            content
          )}
          {DropdownIcon && (
            <Icon
              aria-hidden="true"
              size="xxs"
              source={DropdownIcon}
              className={classNames(styles.ButtonIcon, styles.DropdownIcon)}
            />
          )}
        </div>

        {loading && (
          <div
            className={classNames(
              styles.ButtonLoader,
              // NOTE: Loader size is the same as icon size
              styles[`size-${getIconSize(size)}`]
            )}
          >
            <AlphaLoader
              size="s"
              className={styles.Loader}
              variant={variant === 'primary' ? 'on-overlay' : 'secondary'}
            />
          </div>
        )}
      </Comp>
    )
  }
)
