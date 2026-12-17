import { randomUUID } from 'crypto'
import { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { TableNumberAlreadyExistsError } from '@errors/DomainErrors.js'

export interface CreateTableDTO {
    restaurantId: string
    number: number
    description?: string | null
    capacity: number
    status?: string
}

export class CreateTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(dto: CreateTableDTO): Promise<Table> {
        const table = Table.create({
            id: randomUUID(),
            restaurantId: dto.restaurantId,
            number: dto.number,
            description: dto.description ?? null,
            capacity: dto.capacity,
            ...(dto.status !== undefined && { status: dto.status })
        })

        const existing = await this.tableRepo.findByNumber(dto.restaurantId, table.number)
        if (existing) {
            throw new TableNumberAlreadyExistsError()
        }

        await this.tableRepo.save(table)
        return table
    }
}
