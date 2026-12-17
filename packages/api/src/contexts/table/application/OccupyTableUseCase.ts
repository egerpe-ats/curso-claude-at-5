import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { TableNotAvailableError, TableNotFoundError } from '@errors/DomainErrors.js'

export interface OccupyTableDTO {
    restaurantId: string
    id: string
    people: number
}

export class OccupyTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(dto: OccupyTableDTO): Promise<Table> {
        const table = await this.tableRepo.findById(dto.id)
        if (!table || table.restaurantId !== dto.restaurantId) {
            throw new TableNotFoundError()
        }

        table.occupy(dto.people)

        const occupied = await this.tableRepo.occupyIfFree(table)
        if (!occupied) {
            throw new TableNotAvailableError()
        }
        return table
    }
}
