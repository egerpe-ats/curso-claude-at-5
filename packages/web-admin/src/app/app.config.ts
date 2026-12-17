import { ApplicationConfig, provideZonelessChangeDetection, importProvidersFrom } from '@angular/core'
import { provideRouter, withComponentInputBinding, withRouterConfig } from '@angular/router'
import { provideHttpClient, withInterceptors } from '@angular/common/http'
import {
  LucideAngularModule,
  LayoutDashboard, Users, Utensils, Package, LogOut, Plus,
  Edit, Trash2, ChevronLeft, ChevronRight, Search, Menu, Settings, Store, Armchair
} from 'lucide-angular'

import { routes } from './app.routes'
import { authInterceptor, errorInterceptor, API_URL } from '@resttek/web-shared'
import { environment } from '../environments/environment'

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: API_URL, useValue: environment.apiUrl },
    provideZonelessChangeDetection(),
    // withComponentInputBinding: los parámetros de ruta llegan a los componentes como input()
    // y se actualizan aunque Angular reutilice el componente al cambiar solo el parámetro
    // (p. ej. /restaurants/1/dishes -> /restaurants/2/dishes).
    // paramsInheritanceStrategy 'always': las rutas hijas heredan :restaurantId del padre.
    provideRouter(
      routes,
      withComponentInputBinding(),
      withRouterConfig({ paramsInheritanceStrategy: 'always' })
    ),
    provideHttpClient(
      withInterceptors([authInterceptor, errorInterceptor])
    ),
    importProvidersFrom(
      LucideAngularModule.pick({
        LayoutDashboard, Users, Utensils, Package, LogOut, Plus,
        Edit, Trash2, ChevronLeft, ChevronRight, Search, Menu, Settings, Store, Armchair
      })
    )
  ]
}
