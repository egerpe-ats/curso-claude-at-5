import { Component, effect, inject, input, untracked } from '@angular/core'
import { RouterLink } from '@angular/router'
import { FormsModule } from '@angular/forms'
import { LucideAngularModule } from 'lucide-angular'
import { IngredientStore } from '../../store/ingredient.store'

@Component({
  selector: 'app-ingredient-list',
  standalone: true,
  imports: [RouterLink, FormsModule, LucideAngularModule],
  templateUrl: './ingredient-list.component.html',
  styleUrl: './ingredient-list.component.css'
})
export class IngredientListComponent {
  readonly store = inject(IngredientStore)
  // Parámetro de ruta :restaurantId (vía withComponentInputBinding)
  readonly restaurantId = input.required<string>()

  constructor() {
    // Recarga cada vez que cambia el restaurante, también si el componente se reutiliza
    effect(() => {
      const restaurantId = this.restaurantId()
      untracked(() => this.store.loadByRestaurant(restaurantId))
    })
  }

  async onDelete(id: string): Promise<void> {
    if (confirm('¿Estás seguro de eliminar este ingrediente?')) {
      try {
        await this.store.delete(this.restaurantId(), id)
      } catch {
        alert('Error al eliminar el ingrediente.')
      }
    }
  }
}
