import { Table } from '@table/domain/Table.js'
import {
    RestaurantIdRequiredError,
    InvalidTableNumberError,
    InvalidTableCapacityError,
    InvalidTableStatusError,
    InvalidPeopleCountError,
    TableCapacityExceededError,
    TableNotAvailableError
} from '@errors/DomainErrors.js'
import { describe, it, expect, afterEach, vi } from 'vitest'

describe('Table Entity', () => {
    const validProps = {
        id: 't1',
        restaurantId: 'r1',
        number: 5,
        description: 'Junto a la ventana',
        capacity: 4,
        status: 'ocupada',
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-02T10:00:00.000Z'
    }

    describe('create', () => {
        it('should create a table exposing primitive values through getters', () => {
            const table = Table.create(validProps)

            expect(table.id).toBe('t1')
            expect(table.restaurantId).toBe('r1')
            expect(table.number).toBe(5)
            expect(table.description).toBe('Junto a la ventana')
            expect(table.capacity).toBe(4)
            expect(table.status).toBe('ocupada')
            expect(table.createdAt).toBe('2026-01-01T10:00:00.000Z')
            expect(table.updatedAt).toBe('2026-01-02T10:00:00.000Z')
        })

        it('should default the status to libre', () => {
            const { status: _status, ...props } = validProps
            expect(Table.create(props).status).toBe('libre')
        })

        it('should set description to null when it is empty or missing', () => {
            expect(Table.create({ ...validProps, description: '   ' }).description).toBeNull()
            expect(Table.create({ ...validProps, description: null }).description).toBeNull()
            const { description: _description, ...props } = validProps
            expect(Table.create(props).description).toBeNull()
        })

        it('should generate timestamps when they are not provided', () => {
            const { createdAt: _c, updatedAt: _u, ...props } = validProps
            const table = Table.create(props)
            expect(new Date(table.createdAt).toISOString()).toBe(table.createdAt)
            expect(table.updatedAt).toBe(table.createdAt)
        })

        it('should throw RestaurantIdRequiredError without restaurant', () => {
            expect(() => Table.create({ ...validProps, restaurantId: '' })).toThrow(RestaurantIdRequiredError)
        })

        it('should throw the value object errors for invalid number, capacity or status', () => {
            expect(() => Table.create({ ...validProps, number: 0 })).toThrow(InvalidTableNumberError)
            expect(() => Table.create({ ...validProps, capacity: 0 })).toThrow(InvalidTableCapacityError)
            expect(() => Table.create({ ...validProps, status: 'cerrada' })).toThrow(InvalidTableStatusError)
        })
    })

    describe('behavior', () => {
        const freeProps = { ...validProps, status: 'libre' }

        afterEach(() => {
            vi.useRealTimers()
        })

        describe('updateDetails', () => {
            it('should update the details and renew updatedAt without touching createdAt', () => {
                vi.useFakeTimers()
                vi.setSystemTime(new Date('2026-03-01T12:00:00.000Z'))
                const table = Table.create(freeProps)

                table.updateDetails({ number: 7, description: 'Terraza', capacity: 6, status: 'reservada' })

                expect(table.number).toBe(7)
                expect(table.description).toBe('Terraza')
                expect(table.capacity).toBe(6)
                expect(table.status).toBe('reservada')
                expect(table.updatedAt).toBe('2026-03-01T12:00:00.000Z')
                expect(table.createdAt).toBe('2026-01-01T10:00:00.000Z')
            })

            it('should validate like create and leave the table untouched when invalid', () => {
                const table = Table.create(freeProps)

                expect(() => table.updateDetails({ number: 0, description: null, capacity: 4, status: 'libre' })).toThrow(InvalidTableNumberError)
                expect(() => table.updateDetails({ number: 5, description: null, capacity: 0, status: 'libre' })).toThrow(InvalidTableCapacityError)
                expect(() => table.updateDetails({ number: 5, description: null, capacity: 4, status: 'cerrada' })).toThrow(InvalidTableStatusError)

                expect(table.number).toBe(5)
                expect(table.capacity).toBe(4)
                expect(table.status).toBe('libre')
                expect(table.updatedAt).toBe('2026-01-02T10:00:00.000Z')
            })
        })

        describe('changeStatus', () => {
            it('should change the status and renew updatedAt', () => {
                vi.useFakeTimers()
                vi.setSystemTime(new Date('2026-03-01T12:00:00.000Z'))
                const table = Table.create(freeProps)

                table.changeStatus('reservada')

                expect(table.status).toBe('reservada')
                expect(table.updatedAt).toBe('2026-03-01T12:00:00.000Z')
            })

            it('should throw InvalidTableStatusError for an invalid status', () => {
                const table = Table.create(freeProps)
                expect(() => table.changeStatus('cerrada')).toThrow(InvalidTableStatusError)
                expect(table.status).toBe('libre')
            })
        })

        describe('occupy', () => {
            it('should occupy a free table when people fit', () => {
                vi.useFakeTimers()
                vi.setSystemTime(new Date('2026-03-01T12:00:00.000Z'))
                const table = Table.create(freeProps)

                table.occupy(4)

                expect(table.status).toBe('ocupada')
                expect(table.isOccupied()).toBe(true)
                expect(table.updatedAt).toBe('2026-03-01T12:00:00.000Z')
            })

            it('should throw InvalidPeopleCountError for a non integer or lower than 1 count', () => {
                const table = Table.create(freeProps)
                expect(() => table.occupy(0)).toThrow(InvalidPeopleCountError)
                expect(() => table.occupy(-2)).toThrow(InvalidPeopleCountError)
                expect(() => table.occupy(1.5)).toThrow(InvalidPeopleCountError)
                expect(() => table.occupy('2' as unknown as number)).toThrow(InvalidPeopleCountError)
                expect(table.isOccupied()).toBe(false)
            })

            it('should throw TableCapacityExceededError when people exceed the capacity', () => {
                const table = Table.create(freeProps)
                expect(() => table.occupy(5)).toThrow(TableCapacityExceededError)
                expect(table.isOccupied()).toBe(false)
            })

            it('should throw TableNotAvailableError when the table is not free', () => {
                expect(() => Table.create({ ...validProps, status: 'ocupada' }).occupy(2)).toThrow(TableNotAvailableError)
                expect(() => Table.create({ ...validProps, status: 'reservada' }).occupy(2)).toThrow(TableNotAvailableError)
            })
        })

        describe('isOccupied', () => {
            it('should tell whether the table is occupied', () => {
                expect(Table.create({ ...validProps, status: 'ocupada' }).isOccupied()).toBe(true)
                expect(Table.create(freeProps).isOccupied()).toBe(false)
                expect(Table.create({ ...validProps, status: 'reservada' }).isOccupied()).toBe(false)
            })
        })
    })
})
