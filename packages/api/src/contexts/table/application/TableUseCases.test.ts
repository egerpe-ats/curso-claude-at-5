import { MockTableRepository } from '@table/application/mocks/MockTableRepository.js'
import { CreateTableUseCase } from '@table/application/CreateTableUseCase.js'
import { UpdateTableUseCase } from '@table/application/UpdateTableUseCase.js'
import { ListTablesUseCase } from '@table/application/ListTablesUseCase.js'
import { GetTableUseCase } from '@table/application/GetTableUseCase.js'
import { DeleteTableUseCase } from '@table/application/DeleteTableUseCase.js'
import { ChangeTableStatusUseCase } from '@table/application/ChangeTableStatusUseCase.js'
import { OccupyTableUseCase } from '@table/application/OccupyTableUseCase.js'
import {
    TableNumberAlreadyExistsError,
    TableNotFoundError,
    TableOccupiedError,
    InvalidTableStatusError,
    InvalidPeopleCountError,
    TableCapacityExceededError,
    TableNotAvailableError,
    InvalidTableNumberError,
    InvalidTableCapacityError
} from '@errors/DomainErrors.js'
import { describe, it, expect, beforeEach } from 'vitest'

describe('Table Application Use Cases', () => {
    let tableRepo: MockTableRepository
    let createTableUseCase: CreateTableUseCase
    let updateTableUseCase: UpdateTableUseCase
    let listTablesUseCase: ListTablesUseCase
    let getTableUseCase: GetTableUseCase
    let deleteTableUseCase: DeleteTableUseCase
    let changeTableStatusUseCase: ChangeTableStatusUseCase
    let occupyTableUseCase: OccupyTableUseCase

    beforeEach(() => {
        tableRepo = new MockTableRepository()
        createTableUseCase = new CreateTableUseCase(tableRepo)
        updateTableUseCase = new UpdateTableUseCase(tableRepo)
        listTablesUseCase = new ListTablesUseCase(tableRepo)
        getTableUseCase = new GetTableUseCase(tableRepo)
        deleteTableUseCase = new DeleteTableUseCase(tableRepo)
        changeTableStatusUseCase = new ChangeTableStatusUseCase(tableRepo)
        occupyTableUseCase = new OccupyTableUseCase(tableRepo)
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

    describe('ListTablesUseCase', () => {
        it('should return the tables of the restaurant ordered by number', async () => {
            await createTableUseCase.execute({ restaurantId: 'r1', number: 2, capacity: 2 })
            await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            await createTableUseCase.execute({ restaurantId: 'r2', number: 1, capacity: 4 })

            const result = await listTablesUseCase.execute('r1')

            expect(result.map(t => t.number)).toEqual([1, 2])
            expect(result.every(t => t.restaurantId === 'r1')).toBe(true)
        })

        it('should return an empty list when the restaurant has no tables', async () => {
            expect(await listTablesUseCase.execute('r1')).toEqual([])
        })
    })

    describe('GetTableUseCase', () => {
        it('should return the table', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            const result = await getTableUseCase.execute('r1', table.id)

            expect(result.id).toBe(table.id)
        })

        it('should throw TableNotFoundError when the table does not exist', async () => {
            await expect(getTableUseCase.execute('r1', 'missing')).rejects.toThrow(TableNotFoundError)
        })

        it('should throw TableNotFoundError when the table belongs to another restaurant', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            await expect(getTableUseCase.execute('r2', table.id)).rejects.toThrow(TableNotFoundError)
        })
    })

    describe('DeleteTableUseCase', () => {
        it('should delete a free table', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            await deleteTableUseCase.execute('r1', table.id)

            expect(await tableRepo.findById(table.id)).toBeNull()
        })

        it('should delete a reserved table', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2, status: 'reservada' })

            await deleteTableUseCase.execute('r1', table.id)

            expect(await tableRepo.findById(table.id)).toBeNull()
        })

        it('should throw TableNotFoundError when the table does not exist or is of another restaurant', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            await expect(deleteTableUseCase.execute('r1', 'missing')).rejects.toThrow(TableNotFoundError)
            await expect(deleteTableUseCase.execute('r2', table.id)).rejects.toThrow(TableNotFoundError)
            expect(await tableRepo.findById(table.id)).not.toBeNull()
        })

        it('should throw TableOccupiedError when the table is occupied', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2, status: 'ocupada' })

            await expect(deleteTableUseCase.execute('r1', table.id)).rejects.toThrow(TableOccupiedError)
            expect(await tableRepo.findById(table.id)).not.toBeNull()
        })
    })

    describe('ChangeTableStatusUseCase', () => {
        it('should save the new status', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            const result = await changeTableStatusUseCase.execute({ restaurantId: 'r1', id: table.id, status: 'reservada' })

            expect(result.status).toBe('reservada')
            expect((await tableRepo.findById(table.id))?.status).toBe('reservada')
        })

        it('should throw TableNotFoundError when the table does not exist or is of another restaurant', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            await expect(
                changeTableStatusUseCase.execute({ restaurantId: 'r1', id: 'missing', status: 'libre' })
            ).rejects.toThrow(TableNotFoundError)
            await expect(
                changeTableStatusUseCase.execute({ restaurantId: 'r2', id: table.id, status: 'libre' })
            ).rejects.toThrow(TableNotFoundError)
        })

        it('should throw InvalidTableStatusError for an invalid status and not save', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 2 })

            await expect(
                changeTableStatusUseCase.execute({ restaurantId: 'r1', id: table.id, status: 'cerrada' })
            ).rejects.toThrow(InvalidTableStatusError)
            expect((await tableRepo.findById(table.id))?.status).toBe('libre')
        })
    })

    describe('OccupyTableUseCase', () => {
        it('should occupy a free table and return it', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 4 })

            const result = await occupyTableUseCase.execute({ restaurantId: 'r1', id: table.id, people: 3 })

            expect(result.status).toBe('ocupada')
            expect((await tableRepo.findById(table.id))?.status).toBe('ocupada')
        })

        it('should throw TableNotFoundError when the table does not exist or is of another restaurant', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 4 })

            await expect(
                occupyTableUseCase.execute({ restaurantId: 'r1', id: 'missing', people: 2 })
            ).rejects.toThrow(TableNotFoundError)
            await expect(
                occupyTableUseCase.execute({ restaurantId: 'r2', id: table.id, people: 2 })
            ).rejects.toThrow(TableNotFoundError)
        })

        it('should propagate the errors of Table.occupy()', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            const reserved = await createTableUseCase.execute({ restaurantId: 'r1', number: 2, capacity: 4, status: 'reservada' })

            await expect(
                occupyTableUseCase.execute({ restaurantId: 'r1', id: table.id, people: 0 })
            ).rejects.toThrow(InvalidPeopleCountError)
            await expect(
                occupyTableUseCase.execute({ restaurantId: 'r1', id: table.id, people: 5 })
            ).rejects.toThrow(TableCapacityExceededError)
            await expect(
                occupyTableUseCase.execute({ restaurantId: 'r1', id: reserved.id, people: 2 })
            ).rejects.toThrow(TableNotAvailableError)
        })

        it('should throw TableNotAvailableError when occupyIfFree returns false', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            tableRepo.failNextOccupy()

            await expect(
                occupyTableUseCase.execute({ restaurantId: 'r1', id: table.id, people: 2 })
            ).rejects.toThrow(TableNotAvailableError)
        })

        it('should not allow occupying the same table twice', async () => {
            const table = await createTableUseCase.execute({ restaurantId: 'r1', number: 1, capacity: 4 })
            await occupyTableUseCase.execute({ restaurantId: 'r1', id: table.id, people: 2 })

            await expect(
                occupyTableUseCase.execute({ restaurantId: 'r1', id: table.id, people: 2 })
            ).rejects.toThrow(TableNotAvailableError)
        })
    })
})
