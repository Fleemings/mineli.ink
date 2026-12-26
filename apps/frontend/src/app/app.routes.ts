import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';
import { Home } from './screens/home/home';
import { LoginComponent } from './screens/login/login.component';
import { RegisterComponent } from './screens/register/register.component';
import { ForgotPasswordComponent } from './screens/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './screens/reset-password/reset-password.component';
import { OrdersComponent } from './screens/orders/orders.component';
import { NotFoundComponent } from './screens/not-found/not-found.component';
import { AdminBoard } from './screens/admin-board/admin-board';

export const appRoutes: Routes = [
  { path: '', component: Home },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'orders', canActivate: [authGuard], component: OrdersComponent },
  { path: 'admin/board', canActivate: [adminGuard], component: AdminBoard },
  { path: '**', component: NotFoundComponent }
];
