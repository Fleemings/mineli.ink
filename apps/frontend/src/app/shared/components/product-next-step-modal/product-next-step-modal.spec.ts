import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ProductNextStepModal } from './product-next-step-modal';

describe('ProductNextStepModal', () => {
  let fixture: ComponentFixture<ProductNextStepModal>;
  let component: ProductNextStepModal;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductNextStepModal]
    }).compileComponents();

    fixture = TestBed.createComponent(ProductNextStepModal);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('productLabel', 'flash');
    fixture.detectChanges();
  });

  it('opens when product label is provided and closes when cleared', () => {
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBe(true);

    fixture.componentRef.setInput('productLabel', null);
    fixture.detectChanges();

    expect(dialog.open).toBe(false);
  });

  it('emits onlyThisSelected when left action is clicked', () => {
    const spy = vi.fn();
    component.onlyThisSelected.subscribe(spy);

    const buttons = fixture.nativeElement.querySelectorAll('button');
    const onlyThisButton = buttons[1] as HTMLButtonElement;
    onlyThisButton.click();

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('emits continueSelected when continue action is clicked', () => {
    const spy = vi.fn();
    component.continueSelected.subscribe(spy);

    const buttons = fixture.nativeElement.querySelectorAll('button');
    const continueButton = buttons[2] as HTMLButtonElement;
    continueButton.click();

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('only dismisses for a click on the backdrop, not the panel', () => {
    const closed = vi.fn();
    component.closed.subscribe(closed);
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const panel = fixture.nativeElement.querySelector(
      '.product-next-step-modal__panel'
    ) as HTMLElement;

    panel.click();
    expect(dialog.open).toBe(true);
    expect(closed).not.toHaveBeenCalled();

    dialog.click();
    expect(dialog.open).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
