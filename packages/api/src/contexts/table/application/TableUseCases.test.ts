import { MockTableRepository } from '@table/application/mocks/MockTableRepository.js'
import { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import { UpdateTableUseCase } from '@table/application/UpdateTableUseCase.js'
import {
    TableNumberAlreadyExistsError,
    TableNotFoundError,
    InvalidTableNumberError,
    InvalidTableCapacityError
} from '@errors/DomainErrors.js'
import { describe, it, expect, beforeEach } from 'vitest'

describe('Table Application Use Cases', () => {
    let tableRepo: MockTableRepository
    let createTableUseCase: CreateTableUseCase
    let updateTableUseCase: UpdateTableUseCase

    beforeEach(() => {
        tableRepo = new MockTableRepository()
        createTableUseCase = new CreateTableUseCase(tableRepo)
        updateTableUseCase = new UpdateTableUseCase(tableRepo)
    })

    describe('CreateTableUseCase', () => {
        it('should create and save a new table', async () => {
            const result = await createTableUseCase.execute({
                restaurantId: 'r1',
                number: 5,
                description: 'Terraza',
                capacity: 4,
                status: 'reservada'
            })

            expect(result.id).toBeDefined()
            expect(result.restaurantId).toBe('r1')
            expect(result.number).toBe(5)
            expect(result.description).toBe('Terraza')
            expect(result.capacity).toBe(4)
            expect(result.status).toBe('reservada')

            const saved = await tableRepo.findById(result.id)
            expect(saved).not.toBeNull()
        })

        it('should default the status to libre', async () => {
            const result = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })
            expect(result.status).toBe('libre')
            expect(result.description).toBeNull()
        })

        it('should throw TableNumberAlreadyExistsError for a repeated number in the same restaurant', async () => {
            await createTableUseCase.execute({ restaurantId: 'r1', number: 5, capacity: 4 })

            await expect(
                createTableUseCase.execute({ restaurantId: 'r1', number: 5, capacity: 2 })
            ).rejects.toThrow(TableNumberAlreadyExistsError)
        })

        it('should allow the same number in another restaurant', async () => {
            await createTableUseCase.execute({ restaurantId: 'r1', number: 5, capacity: 4 })

            const other = await createTableUseCase.execute({ restaurantId: 'r2', number: 5, capacity: 4 })
            expect(other.restaurantId).toBe('r2')
        })

        it('should propagate domain validation errors and not save', async () => {
            await expect(
                createTableUseCase.execute({ restaurantId: 'r1', number: 0, capacity: 4 })
            ).rejects.toThrow(InvalidTableNumberError)
            await expect(
                createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 0 })
            ).rejects.toThrow(InvalidTableCapacityError)

            expect(await tableRepo.findByRestaurant('r1')).toHaveLength(0)
        })
    })

    describe('UpdateTableUseCase', () => {
        it('should update an existing table', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            const result = await updateTableUseCase.execute({
                restaurantId: 'r1',
                id: table.id,
                number: 2,
                description: 'Barra',
                capacity: 6,
                status: 'reservada'
            })

            expect(result.number).toBe(2)
            expect(result.description).toBe('Barra')
            expect(result.capacity).toBe(6)
            expect(result.status).toBe('reservada')

            const saved = await tableRepo.findById(table.id)
            expect(saved?.number).toBe(2)
            expect(saved?.status).toBe('reservada')
        })

        it('should allow keeping its own number', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            const result = await updateTableUseCase.execute({
                restaurantId: 'r1', id: table.id, number: 1, description: null, capacity: 3, status: 'libre'
            })

            expect(result.number).toBe(1)
            expect(result.capacity).toBe(3)
        })

        it('should reject the number of another table', async () => {
            await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })
            const second = await createTableUseCase.execute({ restaurantId: 'r1', number: 2, capacity: 2 })

            await expect(
                updateTableUseCase.execute({
                    restaurantId: 'r1', id: second.id, number: 1, description: null, capacity: 2, status: 'libre'
                })
            ).rejects.toThrow(TableNumberAlreadyExistsError)

            const saved = await tableRepo.findById(second.id)
            expect(saved?.number).toBe(2)
        })

        it('should throw TableNotFoundError when the table does not exist', async () => {
            await expect(
                updateTableUseCase.execute({
                    restaurantId: 'r1', id: 'missing', number: 1, description: null, capacity: 2, status: 'libre'
                })
            ).rejects.toThrow(TableNotFoundError)
        })

        it('should throw TableNotFoundError when the table belongs to another restaurant', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            await expect(
                updateTableUseCase.execute({
                    restaurantId: 'r2', id: table.id, number: 1, description: null, capacity: 2, status: 'libre'
                })
            ).rejects.toThrow(TableNotFoundError)
        })
    })
})
