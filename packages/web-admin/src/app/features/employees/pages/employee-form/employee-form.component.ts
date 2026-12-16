import { Component, effect, inject, input, signal, untracked } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { EmployeeStore } from '../../store/employee.store'
import type { CreateEmployeeDto, EmployeeRole } from '../../models/employee.model'

@Component({
  selector: 'app-employee-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './employee-form.component.html',
  styleUrl: './employee-form.component.css'
})
export class EmployeeFormComponent {
  private readonly store = inject(EmployeeStore)
  private readonly router = inject(Router)

  // Parámetro de ruta :restaurantId (vía withComponentInputBinding)
  readonly restaurantIdParam = input.required<string>({ alias: 'restaurantId' })

  loading = signal(false)
  error = signal<string | null>(null)
  restaurantId = ''

  roles: EmployeeRole[] = ['manager', 'camarero', 'cocinero']

  form: CreateEmployeeDto = this.emptyForm(null)

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/employees`
  }

  constructor() {
    // Se reinicializa cada vez que cambia el restaurante, también si el componente se reutiliza
    effect(() => {
      const restaurantId = this.restaurantIdParam()
      untracked(() => {
        this.restaurantId = restaurantId
        this.error.set(null)
        this.form = this.emptyForm(restaurantId)
      })
    })
  }

  private emptyForm(restaurantId: string | null): CreateEmployeeDto {
    return {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      role: 'camarero',
      restaurantId
    }
  }

  async onSubmit(): Promise<void> {
    this.error.set(null)
    this.loading.set(true)
    try {
      await this.store.create(this.form)
      this.router.navigate(['/restaurants', this.restaurantId, 'employees'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al crear el empleado.')
    } finally {
      this.loading.set(false)
    }
  }
}
