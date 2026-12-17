import { TableStatus } from '@table/domain/value-objects/TableStatus.js'
import type { TableStatusType } from '@table/domain/value-objects/TableStatus.js'
import { TableNumber } from '@table/domain/value-objects/TableNumber.js'
import { TableCapacity } from '@table/domain/value-objects/TableCapacity.js'
import { RestaurantIdRequiredError } from '@errors/DomainErrors.js'

export interface TableProps {
    id: string
    restaurantId: string
    number: number
    description?: string | null
    capacity: number
    status?: string
    createdAt?: string
    updatedAt?: string
}

export class Table {
    private _id: string
    private _restaurantId: string
    private _number: TableNumber
    private _description: string | null
    private _capacity: TableCapacity
    private _status: TableStatus
    private _createdAt: string
    private _updatedAt: string

    private constructor(props: {
        id: string
        restaurantId: string
        number: TableNumber
        description: string | null
        capacity: TableCapacity
        status: TableStatus
        createdAt: string
        updatedAt: string
    }) {
        this._id = props.id
        this._restaurantId = props.restaurantId
        this._number = props.number
        this._description = props.description
        this._capacity = props.capacity
        this._status = props.status
        this._createdAt = props.createdAt
        this._updatedAt = props.updatedAt
    }

    public static create(props: TableProps): Table {
        if (!props.restaurantId || props.restaurantId.trim() === '') {
            throw new RestaurantIdRequiredError()
        }

        const now = new Date().toISOString()
        const createdAt = props.createdAt ?? now

        return new Table({
            id: props.id,
            restaurantId: props.restaurantId,
            number: new TableNumber(props.number),
            description: Table.normalizeDescription(props.description),
            capacity: new TableCapacity(props.capacity),
            status: props.status === undefined ? TableStatus.libre() : new TableStatus(props.status),
            createdAt,
            updatedAt: props.updatedAt ?? createdAt
        })
    }

    private static normalizeDescription(description: string | null | undefined): string | null {
        if (typeof description !== 'string') return null
        const trimmed = description.trim()
        return trimmed === '' ? null : trimmed
    }

    get id(): string { return this._id }
    get restaurantId(): string { return this._restaurantId }
    get number(): number { return this._number.getValue() }
    get description(): string | null { return this._description }
    get capacity(): number { return this._capacity.getValue() }
    get status(): TableStatusType { return this._status.getValue() }
    get createdAt(): string { return this._createdAt }
    get updatedAt(): string { return this._updatedAt }
}
