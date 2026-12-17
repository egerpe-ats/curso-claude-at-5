import { InvalidTableCapacityError } from '@errors/DomainErrors.js'

export class TableCapacity {
    private readonly value: number

    constructor(value: number) {
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
            throw new InvalidTableCapacityError()
        }
        this.value = value
    }

    public getValue(): number {
        return this.value
    }

    public fits(people: number): boolean {
        return people <= this.value
    }
}
