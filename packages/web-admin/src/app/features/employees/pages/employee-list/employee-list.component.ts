import { Component, effect, inject, input, untracked } from '@angular/core'
import { RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { EmployeeStore } from '../../store/employee.store'

@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './employee-list.component.html',
  styleUrl: './employee-list.component.css'
})
export class EmployeeListComponent {
  readonly store = inject(EmployeeStore)
  // Parámetro de ruta :restaurantId (vía withComponentInputBinding)
  readonly restaurantId = input.required<string>()

  constructor() {
    // Recarga cada vez que cambia el restaurante, también si el componente se reutiliza
    effect(() => {
      const restaurantId = this.restaurantId()
      untracked(() => this.store.loadByRestaurant(restaurantId))
    })
  }

  getRoleBadgeClass(role: string): string {
    return role === 'admin' ? 'badge' : 'badge badge-muted'
  }
}
