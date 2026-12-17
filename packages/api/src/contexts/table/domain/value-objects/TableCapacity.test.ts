import { TableCapacity } from '@table/domain/value-objects/TableCapacity.js'
import { InvalidTableCapacityError } from '@errors/DomainErrors.js'
import { describe, it, expect } from 'vitest'

describe('TableCapacity Value Object', () => {
    it('should accept integers greater than or equal to 1', () => {
        expect(new TableCapacity(1).getValue()).toBe(1)
        expect(new TableCapacity(8).getValue()).toBe(8)
    })

    it('should reject zero, negatives and decimals', () => {
        expect(() => new TableCapacity(0)).toThrow(InvalidTableCapacityError)
        expect(() => new TableCapacity(-1)).toThrow(InvalidTableCapacityError)
        expect(() => new TableCapacity(4.5)).toThrow(InvalidTableCapacityError)
    })

    it('should reject non numeric values', () => {
        expect(() => new TableCapacity('4' as unknown as number)).toThrow(InvalidTableCapacityError)
        expect(() => new TableCapacity(NaN)).toThrow(InvalidTableCapacityError)
        expect(() => new TableCapacity(undefined as unknown as number)).toThrow(InvalidTableCapacityError)
    })

    it('should tell whether a number of people fits', () => {
        const capacity = new TableCapacity(4)
        expect(capacity.fits(1)).toBe(true)
        expect(capacity.fits(4)).toBe(true)
        expect(capacity.fits(5)).toBe(false)
    })
})
