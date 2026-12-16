import { Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { RestaurantStore } from '../../store/restaurant.store'

@Component({
  selector: 'app-restaurant-dashboard',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './restaurant-dashboard.component.html',
  styleUrl: './restaurant-dashboard.component.css'
})
export class RestaurantDashboardComponent {
  private readonly restaurantStore = inject(RestaurantStore)

  // Parámetro de ruta :restaurantId (vía withComponentInputBinding)
  readonly restaurantId = input.required<string>()

  // Se recalcula al cambiar de restaurante y cuando el store termina de cargar
  readonly restaurantName = computed(() =>
    this.restaurantStore.restaurants().find(r => r.id === this.restaurantId())?.name ?? 'Restaurante'
  )
}
