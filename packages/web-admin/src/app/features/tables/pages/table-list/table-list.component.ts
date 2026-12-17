import { Component, effect, inject, input, signal, untracked } from '@angular/core'
import { RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { TableStore } from '../../store/table.store'
import type { Table, TableStatus } from '../../models/table.model'

@Component({
  selector: 'app-table-list',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './table-list.component.html',
  styleUrl: './table-list.component.css'
})
export class TableListComponent {
  readonly store = inject(TableStore)
  // Parámetro de ruta :restaurantId (vía withComponentInputBinding)
  readonly restaurantId = input.required<string>()
  readonly deleteError = signal<string | null>(null)

  constructor() {
    // Recarga cada vez que cambia el restaurante, también si el componente se reutiliza
    effect(() => {
      const restaurantId = this.restaurantId()
      untracked(() => {
        this.deleteError.set(null)
        this.store.loadByRestaurant(restaurantId)
      })
    })
  }

  async onDelete(table: Table): Promise<void> {
    this.deleteError.set(null)
    if (confirm(`¿Estás seguro de eliminar la mesa ${table.number}?`)) {
      try {
        await this.store.delete(this.restaurantId(), table.id)
      } catch (err: any) {
        this.deleteError.set(
          err?.status === 409
            ? 'No se puede eliminar una mesa ocupada. Libérala antes de borrarla.'
            : 'Error al eliminar la mesa.'
        )
      }
    }
  }

  getStatusLabel(status: TableStatus): string {
    const labels: Record<TableStatus, string> = {
      libre: 'Libre',
      ocupada: 'Ocupada',
      reservada: 'Reservada'
    }
    return labels[status] ?? status
  }
}
