import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { OrderService } from '../../core/services/order/order.service';
import { I18nService } from '../../core/services/i18n/i18n.service';
import { OrdersComponent } from './orders.component';

describe('OrdersComponent', () => {
  const listMine = vi.fn();

  beforeEach(async () => {
    listMine.mockReset();
    await TestBed.configureTestingModule({
      imports: [OrdersComponent],
      providers: [
        { provide: OrderService, useValue: { listMine } },
        { provide: I18nService, useValue: { translate: (key: string) => key } }
      ]
    }).compileComponents();
  });

  it('loads orders when the component initializes', async () => {
    listMine.mockResolvedValue([{ id: '1', productName: 'Flash', intent: 'requested' }]);
    const fixture = TestBed.createComponent(OrdersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(listMine).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Flash');
  });

  it('shows an error when loading orders fails', async () => {
    listMine.mockRejectedValue(new Error('Network error'));
    const fixture = TestBed.createComponent(OrdersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'apiErrors.generic'
    );
  });
});
