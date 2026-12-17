import { TableStatus } from '@table/domain/value-objects/TableStatus.js'
import { InvalidTableStatusError } from '@errors/DomainErrors.js'
import { describe, it, expect } from 'vitest'

describe('TableStatus Value Object', () => {
    it('should accept all valid statuses', () => {
        for (const s of ['libre', 'ocupada', 'reservada']) {
            expect(new TableStatus(s).getValue()).toBe(s)
        }
    })

    it('should normalize the status', () => {
        expect(new TableStatus(' OCUPADA ').getValue()).toBe('ocupada')
    })

    it('should throw InvalidTableStatusError for an invalid status', () => {
        expect(() => new TableStatus('cerrada')).toThrow(InvalidTableStatusError)
    })

    it('should throw InvalidTableStatusError for an empty status', () => {
        expect(() => new TableStatus('')).toThrow(InvalidTableStatusError)
    })

    it('should create the default status with libre()', () => {
        expect(TableStatus.libre().getValue()).toBe('libre')
    })

    it('should only be free when status is libre', () => {
        expect(new TableStatus('libre').isFree()).toBe(true)
        expect(new TableStatus('ocupada').isFree()).toBe(false)
        expect(new TableStatus('reservada').isFree()).toBe(false)
    })
})
