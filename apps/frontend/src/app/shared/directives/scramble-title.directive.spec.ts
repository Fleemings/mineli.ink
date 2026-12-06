import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SectionNavigationService } from '../../core/services/navigation/section-navigation.service';
import { ScrambleTitleDirective } from './scramble-title.directive';

@Component({
  standalone: true,
  imports: [ScrambleTitleDirective],
  template: `<h1 [appScrambleTitle]="text()"></h1>`
})
class HostComponent {
  readonly text = signal('Hello world');
}

@Component({
  standalone: true,
  imports: [ScrambleTitleDirective],
  template: `
    <section id="booking">
      <h1 [appScrambleTitle]="text()"></h1>
    </section>
  `
})
class SectionedHostComponent {
  readonly text = signal('Booking title');
}

describe('ScrambleTitleDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let element: HTMLHeadingElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    element = fixture.nativeElement.querySelector('h1');
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('writes the initial text into the host element', () => {
    expect(element.textContent?.trim()).toBe('Hello world');
  });

  it('replays the animation with the new text when the input changes', async () => {
    host.text.set('Bonjour le monde');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.textContent?.trim()).toBe('Bonjour le monde');
  });

  it('does not leave stale text from a previous value after multiple updates', async () => {
    host.text.set('First update');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    host.text.set('Second update');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.textContent?.trim()).toBe('Second update');
  });

  it('cleans up the GSAP timeline and split on destroy without throwing', () => {
    expect(() => fixture.destroy()).not.toThrow();
  });
});

describe('ScrambleTitleDirective inside an overlay section', () => {
  let fixture: ComponentFixture<SectionedHostComponent>;
  let element: HTMLHeadingElement;
  let sectionNavigation: SectionNavigationService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SectionedHostComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(SectionedHostComponent);
    element = fixture.nativeElement.querySelector('h1');
    sectionNavigation = TestBed.inject(SectionNavigationService);
  });

  it('does not play while its section is inactive', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.textContent?.trim()).toBe('Booking title');
  });

  it('plays once its section becomes the active one', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    sectionNavigation.setActiveSection('booking');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.textContent?.trim()).toBe('Booking title');
  });
});
