import { describe, expect, it } from 'vitest'
import { getBusinessSegment } from './terminology'

describe('getBusinessSegment', () => {
  it('routes medical or healthcare businesses away from healthcare and into e-commerce by default', () => {
    expect(getBusinessSegment('medical clinic')).toBe('ecommerce')
    expect(getBusinessSegment('allied health')).toBe('ecommerce')
  })

  it('keeps explicit commerce labels mapped to the ecommerce segment', () => {
    expect(getBusinessSegment('ecommerce')).toBe('ecommerce')
    expect(getBusinessSegment('retail store')).toBe('ecommerce')
  })
})
