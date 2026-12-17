import { TableNumber } from '@table/domain/value-objects/TableNumber.js'
import { InvalidTableNumberError } from '@errors/DomainErrors.js'
import { describe, it, expect } from 'vitest'

describe('TableNumber Value Object', () => {
    it('should accept integers greater than or equal to 1', () => {
        expect(new TableNumber(1).getValue()).toBe(1)
        expect(new TableNumber(42).getValue()).toBe(42)
    })

    it('should reject zero, negatives and decimals', () => {
        expect(() => new TableNumber(0)).toThrow(InvalidTableNumberError)
        expect(() => new TableNumber(-3)).toThrow(InvalidTableNumberError)
        expect(() => new TableNumber(2.5)).toThrow(InvalidTableNumberError)
    })

    it('should reject non numeric values', () => {
        expect(() => new TableNumber('3' as unknown as number)).toThrow(InvalidTableNumberError)
        expect(() => new TableNumber(NaN)).toThrow(InvalidTableNumberError)
        expect(() => new TableNumber(undefined as unknown as number)).toThrow(InvalidTableNumberError)
        expect(() => new TableNumber(null as unknown as number)).toThrow(InvalidTableNumberError)
    })
})
