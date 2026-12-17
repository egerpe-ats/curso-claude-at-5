import { Component, inject, OnInit, signal, computed } from '@angular/core'
import { HttpErrorResponse } from '@angular/common/http'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { RestaurantService } from '../../core/services/restaurant.service'
import { TableService } from '../../core/services/table.service'
import { CartStore } from '../../core/store/cart.store'
import { Restaurant } from '../../core/models/restaurant.model'
import { PublicTable } from '../../core/models/table.model'

const MAX_SEATS_PER_SIDE = 6

@Component({
  selector: 'app-table-selection',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  template: `
    <div class="container">
      <div class="page-header header-row">
        <div>
          <a routerLink="/restaurants" class="back-link">← Volver a restaurantes</a>
          <h1>{{ restaurant()?.name || 'Cargando...' }}</h1>
          <p>
            @if (restaurant()) { {{ restaurant()!.address }} · }
            Elige dónde vas a sentarte antes de pedir
          </p>
        </div>
        <ol class="stepper" aria-label="Progreso del pedido">
          <li class="step done">
            <span class="step-dot"><lucide-icon name="check" [size]="14"></lucide-icon></span>
            <span>Restaurante</span>
          </li>
          <li class="step-line" aria-hidden="true"></li>
          <li class="step current" aria-current="step">
            <span class="step-dot">2</span>
            <span>Mesa</span>
          </li>
          <li class="step-line" aria-hidden="true"></li>
          <li class="step">
            <span class="step-dot">3</span>
            <span>Carta</span>
          </li>
        </ol>
      </div>

      @if (loading()) {
        <div class="spinner"></div>
      } @else if (error()) {
        <div class="alert-error">{{ error() }}</div>
      } @else {
       <div class="selection-layout">
        <div class="selection-main">
        <div class="card people-card">
          <div class="form-group people-field">
            <label for="people">Número de personas</label>
            <input id="people" type="number" min="1" step="1" class="form-control"
                   [value]="people() ?? ''"
                   [attr.aria-invalid]="!peopleValid()"
                   aria-describedby="people-help"
                   (input)="onPeopleInput($event)" />
          </div>
          <p id="people-help" class="people-help" [class.invalid]="!peopleValid()">
            @if (peopleValid()) {
              Solo puedes elegir mesas libres con capacidad para {{ people() }}
              {{ people() === 1 ? 'persona' : 'personas' }}.
            } @else {
              Indica un número entero de personas igual o mayor que 1.
            }
          </p>
        </div>

        <ul class="legend" aria-label="Leyenda">
          <li><span class="legend-box libre"></span>Libre</li>
          <li><span class="legend-box reservada"></span>Reservada</li>
          <li><span class="legend-box ocupada"></span>Ocupada</li>
          <li><span class="legend-box tuya"></span>Tu mesa</li>
        </ul>

        <section class="card" aria-labelledby="tables-title">
          <div class="tables-header">
            <h2 id="tables-title">Mesas del restaurante</h2>
            <span class="tables-count">{{ tables().length }} {{ tables().length === 1 ? 'mesa' : 'mesas' }} · {{ freeCount() }} {{ freeCount() === 1 ? 'libre' : 'libres' }}</span>
          </div>

          @if (tables().length === 0) {
            <div class="empty-state">
              <p>Este restaurante todavía no tiene mesas</p>
            </div>
          } @else {
            <div class="tables-grid">
              @for (table of tables(); track table.id) {
                <div class="table-cell">
                  <button type="button" class="table-btn"
                          [class.libre]="visualState(table) === 'libre'"
                          [class.reservada]="visualState(table) === 'reservada'"
                          [class.ocupada]="visualState(table) === 'ocupada'"
                          [class.tuya]="visualState(table) === 'tuya'"
                          [disabled]="!isSelectable(table)"
                          [attr.aria-pressed]="selectedId() === table.id"
                          [attr.aria-label]="ariaLabel(table)"
                          (click)="toggle(table)">
                    <span class="seats" aria-hidden="true">
                      @for (s of seatsTop(table); track $index) { <i class="seat"></i> }
                    </span>
                    <span class="table-body">
                      <strong>M{{ table.number }}</strong>
                      <span class="table-capacity">
                        <lucide-icon name="user" [size]="12"></lucide-icon>
                        {{ table.capacity }}
                      </span>
                    </span>
                    <span class="seats" aria-hidden="true">
                      @for (s of seatsBottom(table); track $index) { <i class="seat"></i> }
                    </span>
                  </button>
                  <span class="table-status" [class]="visualState(table)">{{ statusLabel(table) }}</span>
                </div>
              }
            </div>
          }
        </section>
        </div>

        <aside class="card your-table" aria-labelledby="your-table-title">
          <h2 id="your-table-title">Tu mesa</h2>
          @if (selectedTable(); as table) {
            <div class="your-table-info">
              <strong>Mesa M{{ table.number }}</strong>
              <span>Capacidad: {{ table.capacity }} {{ table.capacity === 1 ? 'persona' : 'personas' }}</span>
              <span>Vais: {{ people() }} {{ people() === 1 ? 'persona' : 'personas' }}</span>
              @if (table.description) {
                <span class="people-help">{{ table.description }}</span>
              }
            </div>
          } @else {
            <div class="your-table-empty">
              <lucide-icon name="armchair" [size]="24"></lucide-icon>
              <p>Elige una mesa libre para continuar.</p>
            </div>
          }
          @if (occupyError()) {
            <p class="error-msg" role="alert">{{ occupyError() }}</p>
          }
          <button type="button" class="btn btn-primary continue-btn"
                  [disabled]="!selectedTable() || occupying()"
                  (click)="continue()">
            {{ occupying() ? 'Reservando mesa...' : 'Continuar a la carta' }}
          </button>
        </aside>
       </div>
      }
    </div>
  `,
  styles: [`
    .container { max-width: 1200px; margin: 0 auto; }
    .header-row { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; }
    .back-link { font-size: 13px; color: var(--text-muted); margin-bottom: 8px; display: inline-block; }
    .stepper, .step, .legend li { display: flex; align-items: center; gap: 12px; }
    .stepper { list-style: none; padding: 0; margin: 0; font-size: 13px; color: var(--text-secondary); }
    .step-dot { width: 24px; height: 24px; border-radius: 50%; border: 1px solid var(--border-color); display: inline-flex; align-items: center; justify-content: center; font-size: 12px; }
    .step.done .step-dot { background: var(--green-glow); border-color: var(--green-dark); color: var(--green-light); }
    .step.current { color: var(--text-primary); font-weight: 600; }
    .step.current .step-dot { background: var(--green-medium); border-color: var(--green-medium); color: var(--bg-primary); }
    .step-line { width: 32px; height: 1px; background: var(--border-color); }
    .selection-layout { display: grid; grid-template-columns: 1fr 300px; gap: 24px; align-items: start; }
    @media (max-width: 900px) { .selection-layout { grid-template-columns: 1fr; } }
    .your-table { position: sticky; top: 84px; }
    .your-table h2, .tables-header h2 { font-size: 16px; font-weight: 600; }
    .your-table h2 { margin-bottom: 16px; }
    .your-table-info, .your-table-empty { display: flex; flex-direction: column; gap: 6px; padding: 16px; margin-bottom: 16px; border: 1px dashed var(--border-color); border-radius: var(--radius); font-size: 14px; color: var(--text-secondary); }
    .your-table-empty { align-items: center; text-align: center; }
    .continue-btn { width: 100%; justify-content: center; }
    .continue-btn:disabled { opacity: 0.5; }
    .error-msg { color: var(--red); font-size: 13px; margin-bottom: 12px; }
    .people-card { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 16px; }
    .people-field { width: 200px; }
    .people-help { color: var(--text-secondary); font-size: 13px; margin: 0 0 10px; }
    .people-help.invalid { color: var(--red); }
    .legend { display: flex; flex-wrap: wrap; gap: 20px; list-style: none; padding: 0; margin: 0 0 16px; font-size: 13px; color: var(--text-secondary); }
    .legend-box { width: 22px; height: 14px; border-radius: 4px; border: 2px solid var(--border-color); }
    .legend-box.libre { border-color: var(--green-medium); background: var(--green-glow); }
    .legend-box.reservada { border: 2px dashed var(--yellow); background: rgba(250, 204, 21, 0.1); }
    .legend-box.ocupada { background: var(--bg-hover); }
    .legend-box.tuya { background: var(--green-medium); border-color: var(--green-medium); }
    .tables-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 24px; }
    .tables-count { color: var(--text-secondary); font-size: 13px; }
    .tables-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 28px 16px; }
    .table-cell { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .table-btn { padding: 4px 10px; display: flex; flex-direction: column; align-items: center; gap: 4px; background: none; border: none; color: var(--text-primary); cursor: pointer; }
    .table-btn:disabled, .continue-btn:disabled { cursor: not-allowed; }
    .table-body { min-width: 76px; padding: 8px 12px; display: flex; flex-direction: column; align-items: center; border-radius: var(--radius-sm); border: 2px solid var(--border-color); background: var(--bg-hover); }
    .table-capacity { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; opacity: 0.8; }
    .seats { display: flex; gap: 4px; min-height: 5px; }
    .seat { width: 14px; height: 5px; border-radius: 3px; background: var(--border-color); }
    .libre .table-body { border-color: var(--green-medium); background: var(--green-glow); }
    .libre .seat { background: var(--green-medium); }
    .libre:disabled { opacity: 0.45; }
    .reservada .table-body { border-style: dashed; border-color: var(--yellow); background: rgba(250, 204, 21, 0.1); }
    .reservada .seat { background: var(--yellow); }
    .ocupada .table-body { background: var(--bg-card); }
    .tuya .table-body { background: var(--green-medium); border-color: var(--green-medium); color: var(--bg-primary); }
    .table-btn:focus-visible .table-body { outline: 2px solid var(--border-focus); outline-offset: 2px; }
    .table-status { font-size: 12px; font-weight: 600; color: var(--text-muted); }
    .table-status.libre, .table-status.tuya { color: var(--green-light); }
    .table-status.reservada { color: var(--yellow); }
  `]
})
export class TableSelectionComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly restaurantService = inject(RestaurantService)
  private readonly tableService = inject(TableService)
  readonly cartStore = inject(CartStore)

  private restaurantId = ''

  readonly restaurant = signal<Restaurant | null>(null)
  readonly tables = signal<PublicTable[]>([])
  readonly loading = signal(true)
  readonly error = signal<string | null>(null)
  readonly people = signal<number | null>(2)
  readonly selectedId = signal<string | null>(null)
  readonly occupying = signal(false)
  readonly occupyError = signal<string | null>(null)

  readonly peopleValid = computed(() => {
    const p = this.people()
    return p !== null && Number.isInteger(p) && p >= 1
  })

  readonly selectedTable = computed(() => this.tables().find(t => t.id === this.selectedId()) ?? null)

  readonly freeCount = computed(() => this.tables().filter(t => t.status === 'libre').length)

  ngOnInit(): void {
    this.restaurantId = this.route.snapshot.paramMap.get('id')!
    const stored = this.cartStore.table()
    if (stored && stored.restaurantId === this.restaurantId) {
      this.people.set(stored.people)
    }
    this.restaurantService.getById(this.restaurantId).subscribe({
      next: (restaurant) => this.restaurant.set(restaurant),
      error: () => {}
    })
    this.loadTables()
  }

  loadTables(): void {
    this.tableService.getByRestaurant(this.restaurantId).subscribe({
      next: (tables) => {
        this.tables.set(tables)
        this.loading.set(false)
        this.dropInvalidSelection()
      },
      error: () => {
        this.error.set('Error al cargar las mesas')
        this.loading.set(false)
      }
    })
  }

  onPeopleInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value
    this.people.set(raw === '' ? null : Number(raw))
    this.occupyError.set(null)
    this.dropInvalidSelection()
  }

  isSelectable(table: PublicTable): boolean {
    const people = this.people()
    return table.status === 'libre' && this.peopleValid() && people !== null && table.capacity >= people
  }

  visualState(table: PublicTable): 'libre' | 'reservada' | 'ocupada' | 'tuya' {
    if (this.selectedId() === table.id) return 'tuya'
    return table.status === 'libre' ? 'libre' : table.status === 'reservada' ? 'reservada' : 'ocupada'
  }

  statusLabel(table: PublicTable): string {
    switch (this.visualState(table)) {
      case 'tuya': return 'Tu mesa'
      case 'libre': return this.isSelectable(table) ? 'Libre' : 'Libre · pequeña'
      case 'reservada': return 'Reservada'
      default: return 'Ocupada'
    }
  }

  ariaLabel(table: PublicTable): string {
    const seats = `${table.capacity} ${table.capacity === 1 ? 'persona' : 'personas'}`
    return `Mesa ${table.number}, capacidad ${seats}, ${this.statusLabel(table)}`
  }

  seatsTop(table: PublicTable): number[] {
    return Array(Math.min(Math.ceil(table.capacity / 2), MAX_SEATS_PER_SIDE)).fill(0)
  }

  seatsBottom(table: PublicTable): number[] {
    return Array(Math.min(Math.floor(table.capacity / 2), MAX_SEATS_PER_SIDE)).fill(0)
  }

  toggle(table: PublicTable): void {
    if (!this.isSelectable(table)) return
    this.occupyError.set(null)
    this.selectedId.set(this.selectedId() === table.id ? null : table.id)
  }

  continue(): void {
    const table = this.selectedTable()
    const people = this.people()
    if (!table || people === null || !this.isSelectable(table) || this.occupying()) return

    this.occupying.set(true)
    this.occupyError.set(null)
    this.tableService.occupy(this.restaurantId, table.id, people).subscribe({
      next: (occupied) => {
        this.cartStore.selectTable({
          restaurantId: this.restaurantId,
          tableId: occupied.id,
          number: occupied.number,
          people
        })
        this.occupying.set(false)
        this.router.navigate(['/restaurants', this.restaurantId])
      },
      error: (err: HttpErrorResponse) => {
        this.occupying.set(false)
        if (err.status === 409) {
          this.occupyError.set('Esa mesa acaba de ocuparse, elige otra')
          this.selectedId.set(null)
          this.loadTables()
        } else if (err.status === 400) {
          this.occupyError.set(err.error?.message ?? 'La mesa no tiene capacidad suficiente')
        } else {
          this.occupyError.set('No se pudo ocupar la mesa. Inténtalo de nuevo.')
        }
      }
    })
  }

  // Si la mesa elegida deja de ser elegible (más personas o cambio de estado), se deselecciona
  private dropInvalidSelection(): void {
    const id = this.selectedId()
    if (!id) return
    const table = this.tables().find(t => t.id === id)
    if (!table || !this.isSelectable(table)) {
      this.selectedId.set(null)
    }
  }
}
