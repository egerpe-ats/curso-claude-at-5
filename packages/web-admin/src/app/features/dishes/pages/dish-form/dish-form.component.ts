import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { DishStore } from '../../store/dish.store'
import { DishService } from '../../services/dish.service'
import { IngredientStore } from '../../../ingredients/store/ingredient.store'
import type { DishCategory, DishIngredient } from '../../models/dish.model'

/** Campos del formulario que pueden tener un error de validación. */
type FieldName = 'name' | 'price'

/** Estado editable del formulario: el precio empieza vacío en vez de en 0. */
interface DishFormModel {
  name: string
  description: string | null
  price: number | null
  category: DishCategory
  available: boolean
  ingredients: DishIngredient[]
}

/** Ids de los controles, para enlazar label/for, aria-describedby y mover el foco. */
const FIELD_IDS: Record<FieldName, string> = {
  name: 'dish-name',
  price: 'dish-price'
}

@Component({
  selector: 'app-dish-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './dish-form.component.html',
  styleUrl: './dish-form.component.css'
})
export class DishFormComponent {
  private readonly store = inject(DishStore)
  private readonly service = inject(DishService)
  readonly ingredientStore = inject(IngredientStore)
  private readonly router = inject(Router)
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly injector = inject(Injector)

  // Parámetros de ruta :restaurantId e :id (vía withComponentInputBinding)
  readonly restaurantIdParam = input.required<string>({ alias: 'restaurantId' })
  readonly id = input<string>()

  readonly fieldIds = FIELD_IDS

  isEditing = false
  dishId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)

  /** Errores por campo; solo se muestran después del primer intento de envío. */
  readonly fieldErrors = signal<Partial<Record<FieldName, string>>>({})
  readonly errorList = computed(() =>
    (Object.entries(this.fieldErrors()) as [FieldName, string][]).map(([field, message]) => ({
      field,
      id: FIELD_IDS[field],
      message
    }))
  )
  private submitted = false

  /** Error al añadir un ingrediente (ninguno elegido, cantidad no válida o repetido). */
  readonly ingredientError = signal<string | null>(null)

  /** Mensaje para lectores de pantalla tras añadir o quitar ingredientes (región aria-live). */
  readonly announcement = signal('')

  categories: DishCategory[] = ['entrante', 'principal', 'postre', 'bebida']

  form: DishFormModel = this.emptyForm()

  newIngredientId = ''
  newIngredientQty: number | null = 1

  get pageTitle(): string {
    return this.isEditing ? 'Editar plato' : 'Nuevo plato'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/dishes`
  }

  getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      'entrante': 'Entrante',
      'principal': 'Principal',
      'postre': 'Postre',
      'bebida': 'Bebida'
    }
    return labels[category] ?? category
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
    this.dishId = id
    this.isEditing = !!id
    this.error.set(null)
    this.fieldErrors.set({})
    this.ingredientError.set(null)
    this.announcement.set('')
    this.submitted = false
    this.form = this.emptyForm()
    this.newIngredientId = ''
    this.newIngredientQty = 1

    this.ingredientStore.loadByRestaurant(restaurantId)
    if (id) {
      this.loadDish(restaurantId, id)
    }
  }

  private emptyForm(): DishFormModel {
    return {
      name: '',
      description: null,
      price: null,
      category: 'principal',
      available: true,
      ingredients: []
    }
  }

  private async loadDish(restaurantId: string, dishId: string): Promise<void> {
    this.loading.set(true)
    try {
      const dish = await firstValueFrom(this.service.getById(restaurantId, dishId))
      // Descarta la respuesta si mientras tanto se ha navegado a otro plato/restaurante
      if (this.restaurantId !== restaurantId || this.dishId !== dishId) return
      this.form = {
        name: dish.name,
        description: dish.description,
        price: dish.price,
        category: dish.category,
        available: dish.available,
        ingredients: [...dish.ingredients]
      }
    } catch {
      this.error.set('No se pudo cargar el plato.')
    } finally {
      this.loading.set(false)
    }
  }

  // --- Validación ---

  private validate(): Partial<Record<FieldName, string>> {
    const errors: Partial<Record<FieldName, string>> = {}
    if (!this.form.name || this.form.name.trim() === '') {
      errors.name = 'Introduce el nombre del plato.'
    }
    const price = this.form.price
    if (price === null || price === undefined || Number.isNaN(price)) {
      errors.price = 'Introduce el precio del plato, por ejemplo 12.50.'
    } else if (price <= 0) {
      errors.price = 'El precio debe ser mayor que 0 €.'
    }
    return errors
  }

  /** Revalida al editar un campo, pero solo si ya se intentó enviar (no se molesta antes de tiempo). */
  revalidate(): void {
    if (this.submitted) {
      this.fieldErrors.set(this.validate())
    }
  }

  /** Lleva el foco al control con ese id (lo usan los enlaces del resumen de errores). */
  focusField(id: string, event?: Event): void {
    event?.preventDefault()
    this.focusById(id)
  }

  /** Mueve el foco cuando Angular ya ha pintado el DOM (la app es zoneless). */
  private focusAfterRender(id: string): void {
    afterNextRender(() => this.focusById(id), { injector: this.injector })
  }

  private focusById(id: string): void {
    const el = this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)
    el?.focus()
  }

  // --- Ingredientes ---

  addIngredient(): void {
    const qty = this.newIngredientQty
    if (!this.newIngredientId) {
      this.ingredientError.set('Selecciona un ingrediente para añadirlo.')
      this.focusById('new-ingredient')
      return
    }
    if (qty === null || qty === undefined || Number.isNaN(qty) || qty <= 0) {
      this.ingredientError.set('La cantidad debe ser mayor que 0.')
      this.focusById('new-ingredient-qty')
      return
    }
    if (this.form.ingredients.some(i => i.ingredientId === this.newIngredientId)) {
      this.ingredientError.set('Ese ingrediente ya está en el plato.')
      this.focusById('new-ingredient')
      return
    }

    const name = this.getIngredientName(this.newIngredientId)
    this.form.ingredients = [
      ...this.form.ingredients,
      { ingredientId: this.newIngredientId, quantity: qty }
    ]
    this.ingredientError.set(null)
    this.announcement.set(`${name} añadido, cantidad ${qty}. El plato tiene ${this.ingredientCountText()}.`)
    this.newIngredientId = ''
    this.newIngredientQty = 1
    // El foco vuelve al selector para poder añadir otro ingrediente seguido
    this.focusById('new-ingredient')
  }

  /** Enter en la cantidad añade el ingrediente en lugar de enviar todo el formulario. */
  onQtyEnter(event: Event): void {
    event.preventDefault()
    this.addIngredient()
  }

  removeIngredient(ingredientId: string): void {
    const index = this.form.ingredients.findIndex(i => i.ingredientId === ingredientId)
    if (index === -1) return
    const name = this.getIngredientName(ingredientId)
    this.form.ingredients = this.form.ingredients.filter(i => i.ingredientId !== ingredientId)
    this.announcement.set(`${name} eliminado. El plato tiene ${this.ingredientCountText()}.`)

    // El botón pulsado desaparece: el foco pasa al siguiente ingrediente, al anterior
    // o, si la lista queda vacía, al selector de ingredientes (nunca se pierde en <body>)
    const remaining = this.form.ingredients
    const next = remaining[index] ?? remaining[index - 1]
    this.focusAfterRender(next ? this.removeButtonId(next.ingredientId) : 'new-ingredient')
  }

  removeButtonId(ingredientId: string): string {
    return `remove-ingredient-${ingredientId}`
  }

  private ingredientCountText(): string {
    const n = this.form.ingredients.length
    return n === 1 ? '1 ingrediente' : `${n} ingredientes`
  }

  getIngredientName(ingredientId: string): string {
    const ingredient = this.ingredientStore.ingredients().find(i => i.id === ingredientId)
    return ingredient ? `${ingredient.name} (${ingredient.unit})` : ingredientId
  }

  // --- Envío ---

  async onSubmit(): Promise<void> {
    if (this.loading()) return

    this.submitted = true
    const errors = this.validate()
    this.fieldErrors.set(errors)
    const firstInvalid = (Object.keys(FIELD_IDS) as FieldName[]).find(f => errors[f])
    if (firstInvalid) {
      // El resumen (role="alert") anuncia los errores y el foco va al primer campo erróneo
      this.focusAfterRender(FIELD_IDS[firstInvalid])
      return
    }

    this.error.set(null)
    this.loading.set(true)
    const dto = { ...this.form, name: this.form.name.trim(), price: this.form.price as number }
    try {
      if (this.isEditing && this.dishId) {
        await this.store.update(this.restaurantId, this.dishId, dto)
      } else {
        await this.store.create(this.restaurantId, dto)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'dishes'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el plato.')
      this.focusAfterRender('dish-form-error')
    } finally {
      this.loading.set(false)
    }
  }
}
