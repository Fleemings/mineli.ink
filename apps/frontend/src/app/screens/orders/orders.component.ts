import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { OrderService } from '../../core/services/order/order.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import type { UserOrder } from '../../core/api/openapi.types';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';
import { readApiError, type ApiErrorDetailView } from '../../core/api/api-error.utils';
import { ApiErrorDetails } from '../../shared/components/api-error-details/api-error-details';

@Component({
  selector: 'app-orders-component',
  standalone: true,
  imports: [TranslatePipe, LoadingSpinner, ApiErrorDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './orders.component.html',
  styleUrl: '../login/login.component.sass'
})
export class OrdersComponent implements OnInit {
  private readonly orderService = inject(OrderService);

  protected readonly loading = signal(true);
  protected readonly orders = signal<UserOrder[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly errorDetails = signal<ApiErrorDetailView[]>([]);

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const orders = await this.orderService.listMine();
      this.orders.set(orders);
    } catch (error) {
      const apiError = readApiError(error);
      this.error.set(apiError.messageKey);
      this.errorDetails.set(apiError.details);
    } finally {
      this.loading.set(false);
    }
  }
}
