import { Routes } from '@angular/router';
import { LoginComponent } from './features/auth/login.component';
import { RegisterComponent } from './features/auth/register.component';
import { UsersAdminComponent } from './features/auth/users-admin.component';
import { ProjectMarginComponent } from './features/projects/project-margin.component';
import { WorkOrdersComponent } from './features/work-orders/work-orders.component';
import { InventoryComponent } from './features/inventory/inventory.component';
import { ShellComponent } from './core/layout/shell.component';
import { authGuard } from './core/guards/auth.guard';
import { QuotesComponent } from './features/quotes/quotes.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', component: DashboardComponent },
      { path: 'projects', component: ProjectMarginComponent },
      { path: 'work-orders', component: WorkOrdersComponent },
      { path: 'inventory', component: InventoryComponent },
      { path: 'quotes', component: QuotesComponent },
      { path: 'users', component: UsersAdminComponent },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];