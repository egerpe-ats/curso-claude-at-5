import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs'
import { API_URL } from '@resttek/web-shared'
import { PublicTable, Table } from '../models/table.model'

@Injectable({ providedIn: 'root' })
export class TableService {
  private readonly http = inject(HttpClient)
  private readonly apiUrl = inject(API_URL)

  getByRestaurant(restaurantId: string): Observable<PublicTable[]> {
    return this.http.get<PublicTable[]>(`${this.apiUrl}/public/restaurants/${restaurantId}/tables`)
  }

  occupy(restaurantId: string, tableId: string, people: number): Observable<Table> {
    return this.http.post<Table>(
      `${this.apiUrl}/restaurants/${restaurantId}/tables/${tableId}/occupy`,
      { people }
    )
  }
}
