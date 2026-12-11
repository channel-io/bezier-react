import {
  type Format,
  type Named,
  type TransformedToken,
  formatHelpers,
} from 'style-dictionary'

import { getHoveredColor, shouldMakeHoveredToken } from './utils'

type CustomFormat = Named<Format>

const { fileHeader, createPropertyFormatter } = formatHelpers

export const customJsCjs: CustomFormat = {
  name: 'custom/js/cjs',
  formatter({ dictionary, file }) {
    const categorizedTokens = withoutShadowedFallbacks(
      dictionary.allTokens
    ).reduce(
      (acc, token) => {
        const fileNameWithoutExtension = token.filePath
          .split('/')
          .pop()!
          .split('.')
          .shift()!
        acc[fileNameWithoutExtension] = acc[fileNameWithoutExtension] || []
        acc[fileNameWithoutExtension].push(token)
        return acc
      },
      {} as Record<string, typeof dictionary.allTokens>
    )

    return (
      `${fileHeader({ file })}module.exports = Object.freeze({` +
      `${Object.keys(categorizedTokens).map(
        (category) =>
          `\n  "${category}": Object.freeze({\n` +
          `${processTokensWithHovered(categorizedTokens[category])
            .map((token) => {
              const valueObject = createValueObject(dictionary, token)
              return `    "${token.name}": Object.freeze(${JSON.stringify(valueObject)}),`
            })
            .join('\n')}\n  })`
      )}\n` +
      '})\n'
    )
  },
}

export const customJsEsm: CustomFormat = {
  name: 'custom/js/esm',
  formatter({ dictionary, file }) {
    const categorizedTokens = withoutShadowedFallbacks(
      dictionary.allTokens
    ).reduce(
      (acc, token) => {
        const fileNameWithoutExtension = token.filePath
          .split('/')
          .pop()!
          .split('.')
          .shift()!
        acc[fileNameWithoutExtension] = acc[fileNameWithoutExtension] || []
        acc[fileNameWithoutExtension].push(token)
        return acc
      },
      {} as Record<string, typeof dictionary.allTokens>
    )

    return (
      `${fileHeader({ file })}export default Object.freeze({` +
      `${Object.keys(categorizedTokens).map(
        (category) =>
          `\n  "${category}": Object.freeze({\n` +
          `${processTokensWithHovered(categorizedTokens[category])
            .map((token) => {
              const valueObject = createValueObject(dictionary, token)
              return `    "${token.name}": Object.freeze(${JSON.stringify(valueObject)}),`
            })
            .join('\n')}\n  })`
      )}\n` +
      '})\n'
    )
  },
}

export const customCss: CustomFormat = {
  name: 'custom/css',
  formatter({ dictionary, options }) {
    const propertyFormatter = createPropertyFormatter({
      outputReferences: options.outputReferences,
      dictionary,
      format: 'css',
    })

    const formattedResult = processTokensWithHovered(
      withoutShadowedFallbacks(dictionary.allTokens)
    )
      .map(propertyFormatter)
      .join('\n')

    const selector = options.selector as string

    return `${selector} {\n${formattedResult}\n}\n`
  },
}

function withoutShadowedFallbacks(tokens: TransformedToken[]) {
  const sourceNames = new Set(
    tokens.filter((token) => token.isSource).map((token) => token.name)
  )
  return tokens.filter(
    (token) => token.isSource || !sourceNames.has(token.name)
  )
}

function getDeprecatedMetadata(token: TransformedToken) {
  return token.deprecated ?? token.original.deprecated ?? token.original.$deprecated
}

function createValueObject(
  dictionary: Parameters<Format['formatter']>[0]['dictionary'],
  token: TransformedToken
) {
  const ref = (() => {
    if (!dictionary.usesReference(token.original.value)) {
      return null
    }

    let value = token.value as string | number | null

    // NOTE: make sure to use `token.original.value` because `token.value` is
    // already resolved at this point.
    dictionary.getReferences(token.original.value).forEach((ref) => {
      value = value?.toString().replace(ref.value, ref.name) as string
    })

    return value
  })()

  const valueObject = ref
    ? {
        value: token.value,
        ref,
      }
    : { value: token.value }

  const deprecated = getDeprecatedMetadata(token)
  if (deprecated !== undefined) {
    Object.assign(valueObject, { deprecated })
  }

  return valueObject
}

function getHoveredColorToken(token: TransformedToken): TransformedToken {
  const theme = token.filePath.includes('dark') ? 'dark' : 'light'
  const deprecated = getDeprecatedMetadata(token)
  return {
    ...token,
    ...(typeof deprecated === 'string' && {
      deprecated: deprecated.replace(
        /^Use (\S+) instead\.$/,
        'Use $1-hovered instead.'
      ),
    }),
    original: {
      ...token.original,
      value: null,
    },
    name: `${token.name}-hovered`,
    value: getHoveredColor(token.value, theme),
  }
}

function processTokensWithHovered(tokens: TransformedToken[]) {
  return tokens.flatMap((token) =>
    shouldMakeHoveredToken(token) ? [token, getHoveredColorToken(token)] : token
  )
}
