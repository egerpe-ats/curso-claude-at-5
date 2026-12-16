import { Injectable, inject, signal } from '@angular/core'
import { firstValueFrom, type Observable } from 'rxjs'
import { EmployeeService } from '../services/employee.service'
import type { Employee, CreateEmployeeDto } from '../models/employee.model'

@Injectable({ providedIn: 'root' })
export class EmployeeStore {
  private readonly service = inject(EmployeeService)

  private readonly _employees = signal<Employee[]>([])
  private readonly _loading = signal(false)
  private readonly _error = signal<string | null>(null)

  readonly employees = this._employees.asReadonly()
  readonly loading = this._loading.asReadonly()
  readonly error = this._error.asReadonly()

  // Restaurante de la última carga (null = todos); evita mezclar datos entre restaurantes
  private _currentScope: string | null | undefined = undefined

  loadAll(): Promise<void> {
    return this.load(null, () => this.service.getAll())
  }

  loadByRestaurant(restaurantId: string): Promise<void> {
    return this.load(restaurantId, () => this.service.getByRestaurant(restaurantId))
  }

  private async load(scope: string | null, request: () => Observable<Employee[]>): Promise<void> {
    // Al cambiar de restaurante no se muestran los empleados del anterior mientras carga
    if (this._currentScope !== scope) {
      this._employees.set([])
    }
    this._currentScope = scope
    this._loading.set(true)
    this._error.set(null)
    try {
      const data = await firstValueFrom(request())
      // Descarta respuestas de un restaurante que ya no es el actual
      if (this._currentScope !== scope) return
      this._employees.set(data)
    } catch {
      if (this._currentScope !== scope) return
      this._error.set('No se pudieron cargar los empleados.')
    } finally {
      if (this._currentScope === scope) {
        this._loading.set(false)
      }
    }
  }

  async create(dto: CreateEmployeeDto): Promise<void> {
    const employee = await firstValueFrom(this.service.create(dto))
    this._employees.update(list => [...list, employee])
  }
}
