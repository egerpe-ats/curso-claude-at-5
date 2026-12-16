import { Component, effect, inject, input, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { RestaurantStore } from '../../store/restaurant.store'
import { RestaurantService } from '../../services/restaurant.service'
import type { CreateRestaurantDto } from '../../models/restaurant.model'

@Component({
  selector: 'app-restaurant-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './restaurant-form.component.html',
  styleUrl: './restaurant-form.component.css'
})
export class RestaurantFormComponent {
  private readonly store = inject(RestaurantStore)
  private readonly service = inject(RestaurantService)
  private readonly router = inject(Router)

  // Parámetro de ruta :id (vía withComponentInputBinding); ausente en /restaurants/new
  readonly id = input<string>()

  isEditing = false
  restaurantId: string | null = null
  loading = signal(false)
  error = signal<string | null>(null)

  form: CreateRestaurantDto = this.emptyForm()

  get pageTitle(): string {
    return this.isEditing ? 'Editar restaurante' : 'Nuevo restaurante'
  }

  constructor() {
    // Se reinicializa cada vez que cambia :id, también si el componente se reutiliza
    // (p. ej. "Configuración" del restaurante 1 -> "Configuración" del restaurante 2)
    effect(() => {
      const id = this.id() ?? null
      untracked(() => this.init(id))
    })
  }

  private init(id: string | null): void {
    this.restaurantId = id
    this.isEditing = !!id
    this.error.set(null)
    this.form = this.emptyForm()
    if (id) {
      this.loadRestaurant(id)
    }
  }

  private emptyForm(): CreateRestaurantDto {
    return {
      name: '',
      address: '',
      email: '',
      phone: '',
      ownerFirstName: '',
      ownerLastName: '',
      logoUrl: null
    }
  }

  private async loadRestaurant(id: string): Promise<void> {
    this.loading.set(true)
    try {
      const restaurant = await firstValueFrom(this.service.getById(id))
      // Descarta la respuesta si mientras tanto se ha navegado a otro restaurante
      if (this.restaurantId !== id) return
      this.form = {
        name: restaurant.name,
        address: restaurant.address,
        email: restaurant.email,
        phone: restaurant.phone,
        ownerFirstName: restaurant.ownerFirstName,
        ownerLastName: restaurant.ownerLastName,
        logoUrl: restaurant.logoUrl
      }
    } catch {
      this.error.set('No se pudo cargar el restaurante.')
    } finally {
      this.loading.set(false)
    }
  }

  async onSubmit(): Promise<void> {
    this.error.set(null)
    this.loading.set(true)
    try {
      if (this.isEditing && this.restaurantId) {
        await this.store.update(this.restaurantId, this.form)
      } else {
        await this.store.create(this.form)
      }
      this.router.navigate(['/restaurants'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el restaurante.')
    } finally {
      this.loading.set(false)
    }
  }
}
