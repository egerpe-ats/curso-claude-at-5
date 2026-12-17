import { Component, effect, inject, input, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { TableStore } from '../../store/table.store'
import { TableService } from '../../services/table.service'
import type { TableStatus, UpdateTableDto } from '../../models/table.model'

interface TableFormModel {
  number: number | null
  description: string
  capacity: number | null
  status: TableStatus
}

type TableFieldErrors = Partial<Record<'number' | 'capacity', string>>

@Component({
  selector: 'app-table-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './table-form.component.html',
  styleUrl: './table-form.component.css'
})
export class TableFormComponent {
  private readonly store = inject(TableStore)
  private readonly service = inject(TableService)
  private readonly router = inject(Router)

  // Parámetros de ruta :restaurantId e :id (vía withComponentInputBinding)
  readonly restaurantIdParam = input.required<string>({ alias: 'restaurantId' })
  readonly id = input<string>()

  isEditing = false
  tableId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)
  fieldErrors = signal<TableFieldErrors>({})

  statuses: { value: TableStatus; label: string }[] = [
    { value: 'libre', label: 'Libre' },
    { value: 'ocupada', label: 'Ocupada' },
    { value: 'reservada', label: 'Reservada' }
  ]

  form: TableFormModel = this.emptyForm()

  get pageTitle(): string {
    return this.isEditing ? 'Editar mesa' : 'Nueva mesa'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/tables`
  }

  constructor() {
    // Se reinicializa cada vez que cambian los parámetros de ruta, también si el componente se reutiliza
    effect(() => {
      const restaurantId = this.restaurantIdParam()
      const id = this.id() ?? null
      untracked(() => this.init(restaurantId, id))
    })
  }

  private init(restaurantId: string, id: string | null): void {
    this.restaurantId = restaurantId
    this.tableId = id
    this.isEditing = !!id
    this.error.set(null)
    this.fieldErrors.set({})
    this.form = this.emptyForm()

    if (id) {
      this.loadTable(restaurantId, id)
    }
  }

  private emptyForm(): TableFormModel {
    return { number: null, description: '', capacity: null, status: 'libre' }
  }

  private async loadTable(restaurantId: string, tableId: string): Promise<void> {
    this.loading.set(true)
    try {
      const found = await firstValueFrom(this.service.getById(restaurantId, tableId))
      // Descarta la respuesta si mientras tanto se ha navegado a otra mesa/restaurante
      if (this.restaurantId !== restaurantId || this.tableId !== tableId) return
      this.form = {
        number: found.number,
        description: found.description ?? '',
        capacity: found.capacity,
        status: found.status
      }
    } catch {
      if (this.restaurantId !== restaurantId || this.tableId !== tableId) return
      this.error.set('No se pudo cargar la mesa.')
    } finally {
      if (this.restaurantId === restaurantId && this.tableId === tableId) {
        this.loading.set(false)
      }
    }
  }

  private isPositiveInteger(value: number | null): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1
  }

  private validate(): TableFieldErrors {
    const errors: TableFieldErrors = {}
    if (!this.isPositiveInteger(this.form.number)) {
      errors.number = 'El número de mesa debe ser un entero mayor o igual que 1.'
    }
    if (!this.isPositiveInteger(this.form.capacity)) {
      errors.capacity = 'La capacidad debe ser un entero mayor o igual que 1.'
    }
    return errors
  }

  async onSubmit(): Promise<void> {
    this.error.set(null)
    const errors = this.validate()
    this.fieldErrors.set(errors)
    if (errors.number || errors.capacity) {
      this.error.set('Revisa los campos marcados en el formulario.')
      return
    }

    const dto: UpdateTableDto = {
      number: this.form.number as number,
      description: this.form.description.trim() || null,
      capacity: this.form.capacity as number,
      status: this.form.status
    }

    this.loading.set(true)
    try {
      if (this.isEditing && this.tableId) {
        await this.store.update(this.restaurantId, this.tableId, dto)
      } else {
        await this.store.create(this.restaurantId, dto)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'tables'])
    } catch (err: any) {
      if (err?.status === 409) {
        this.fieldErrors.set({ number: 'Ya existe una mesa con ese número' })
        this.error.set('Ya existe una mesa con ese número')
      } else {
        this.error.set(err?.error?.message ?? 'Error al guardar la mesa.')
      }
    } finally {
      this.loading.set(false)
    }
  }
}
