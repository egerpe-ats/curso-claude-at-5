import type { Table } from '@table/domain/Table.js'
import type { ITableRepository } from '@table/domain/ITableRepository.js'
import { TableNotFoundError, TableNumberAlreadyExistsError } from '@errors/DomainErrors.js'

export interface UpdateTableDTO {
    restaurantId: string
    id: string
    number: number
    description?: string | null
    capacity: number
    status: string
}

export class UpdateTableUseCase {
    constructor(private readonly tableRepo: ITableRepository) {}

    async execute(dto: UpdateTableDTO): Promise<Table> {
        const table = await this.tableRepo.findById(dto.id)
        if (!table || table.restaurantId !== dto.restaurantId) {
            throw new TableNotFoundError()
        }

        table.updateDetails({
            number: dto.number,
            description: dto.description ?? null,
            capacity: dto.capacity,
            status: dto.status
        })

        const sameNumber = await this.tableRepo.findByNumber(dto.restaurantId, table.number)
        if (sameNumber && sameNumber.id !== table.id) {
            throw new TableNumberAlreadyExistsError()
        }

        await this.tableRepo.save(table)
        return table
    }
}
