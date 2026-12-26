import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { By } from '@angular/platform-browser';
import { NotFoundComponent } from './not-found.component';
import { UnicornBackground } from '../../shared/components/unicorn-background/unicorn-background';

@Component({ selector: 'app-unicorn-background', standalone: true, template: '' })
class UnicornBackgroundStub {}

describe('NotFoundComponent', () => {
  let fixture: ComponentFixture<NotFoundComponent>;
  let component: NotFoundComponent;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotFoundComponent],
      providers: [provideRouter([])]
    })
      .overrideComponent(NotFoundComponent, {
        remove: { imports: [UnicornBackground] },
        add: { imports: [UnicornBackgroundStub] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(NotFoundComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders the unicorn background, title and back button', () => {
    const background = fixture.debugElement.query(By.directive(UnicornBackgroundStub));
    const title = fixture.debugElement.query(By.css('.not-found-page__title'));
    const button = fixture.debugElement.query(By.css('.not-found-page__back-button'));

    expect(background).toBeTruthy();
    expect(fixture.debugElement.query(By.css('video'))).toBeNull();
    expect(title.nativeElement.textContent?.trim()).toBeTruthy();
    expect(button).toBeTruthy();
  });

  it('navigates to home when clicking back button', async () => {
    const spy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const button: HTMLButtonElement = fixture.debugElement.query(
      By.css('.not-found-page__back-button')
    ).nativeElement;

    button.click();
    await fixture.whenStable();

    expect(spy).toHaveBeenCalledWith('/');
  });
});
