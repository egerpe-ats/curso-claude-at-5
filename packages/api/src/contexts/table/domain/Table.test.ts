import { Table } from '@table/domain/Table.js'
import {
    RestaurantIdRequiredError,
    InvalidTableNumberError,
    InvalidTableCapacityError,
    InvalidTableStatusError
} from '@errors/DomainErrors.js'
import { describe, it, expect } from 'vitest'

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
})
