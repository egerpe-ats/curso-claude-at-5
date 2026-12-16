import { Component, effect, inject, input, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { IngredientStore } from '../../store/ingredient.store'
import { IngredientService } from '../../services/ingredient.service'
import type { CreateIngredientDto, IngredientUnit } from '../../models/ingredient.model'

@Component({
  selector: 'app-ingredient-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './ingredient-form.component.html',
  styleUrl: './ingredient-form.component.css'
})
export class IngredientFormComponent {
  private readonly store = inject(IngredientStore)
  private readonly service = inject(IngredientService)
  private readonly router = inject(Router)

  // Parámetros de ruta :restaurantId e :id (vía withComponentInputBinding)
  readonly restaurantIdParam = input.required<string>({ alias: 'restaurantId' })
  readonly id = input<string>()

  isEditing = false
  ingredientId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)

  units: IngredientUnit[] = ['kg', 'g', 'l', 'ml', 'unidad']

  form: CreateIngredientDto = this.emptyForm()

  get pageTitle(): string {
    return this.isEditing ? 'Editar ingrediente' : 'Nuevo ingrediente'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/ingredients`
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
    this.ingredientId = id
    this.isEditing = !!id
    this.error.set(null)
    this.form = this.emptyForm()

    if (id) {
      this.loadIngredient(restaurantId, id)
    }
  }

  private emptyForm(): CreateIngredientDto {
    return { name: '', unit: 'kg', currentStock: 0 }
  }

  private async loadIngredient(restaurantId: string, ingredientId: string): Promise<void> {
    this.loading.set(true)
    try {
      const ingredients = await firstValueFrom(this.service.getAll(restaurantId))
      // Descarta la respuesta si mientras tanto se ha navegado a otro ingrediente/restaurante
      if (this.restaurantId !== restaurantId || this.ingredientId !== ingredientId) return
      const found = ingredients.find(i => i.id === ingredientId)
      if (found) {
        this.form = {
          name: found.name,
          unit: found.unit,
          currentStock: found.currentStock
        }
      }
    } catch {
      this.error.set('No se pudo cargar el ingrediente.')
    } finally {
      this.loading.set(false)
    }
  }

  async onSubmit(): Promise<void> {
    this.error.set(null)
    this.loading.set(true)
    try {
      if (this.isEditing && this.ingredientId) {
        await this.store.update(this.restaurantId, this.ingredientId, this.form)
      } else {
        await this.store.create(this.restaurantId, this.form)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'ingredients'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el ingrediente.')
    } finally {
      this.loading.set(false)
    }
  }
}
