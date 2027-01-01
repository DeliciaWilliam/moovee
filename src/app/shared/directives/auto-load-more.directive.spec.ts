import { Component } from '@angular/core';
import { SimpleChange } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AutoLoadMoreDirective } from './auto-load-more.directive';

@Component({
  standalone: true,
  imports: [AutoLoadMoreDirective],
  template: `
    <div data-scroll-container>
      <div id="sentinel" appAutoLoadMore [appAutoLoadMorePage]="page" (reachedEnd)="reached++"></div>
    </div>
  `,
})
class AutoLoadMoreHostComponent {
  page = 0;
  reached = 0;
}

@Component({
  standalone: true,
  imports: [AutoLoadMoreDirective],
  template: '<div id="sentinel" appAutoLoadMore (reachedEnd)="reached++"></div>',
})
class AutoLoadMoreWindowHostComponent {
  reached = 0;
}

class IntersectionObserverMock {
  static instances: IntersectionObserverMock[] = [];
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    IntersectionObserverMock.instances.push(this);
  }
}

const bounds = (top: number, bottom: number): DOMRect =>
  ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

describe('AutoLoadMoreDirective', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    IntersectionObserverMock.instances = [];
  });

  it('observes the sentinel against its scroll container and emits when intersecting', async () => {
    vi.stubGlobal('IntersectionObserver', IntersectionObserverMock);
    await TestBed.configureTestingModule({ imports: [AutoLoadMoreHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AutoLoadMoreHostComponent);
    fixture.detectChanges();

    const observer = IntersectionObserverMock.instances[0];
    expect(observer.observe).toHaveBeenCalledWith(fixture.nativeElement.querySelector('#sentinel'));
    expect(observer.options).toMatchObject({ rootMargin: '0px 0px 220px 0px', threshold: 0 });
    expect(observer.options?.root).toBe(fixture.nativeElement.querySelector('[data-scroll-container]'));

    observer.callback([{ isIntersecting: false } as IntersectionObserverEntry], observer as unknown as IntersectionObserver);
    expect(fixture.componentInstance.reached).toBe(0);
    observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], observer as unknown as IntersectionObserver);
    expect(fixture.componentInstance.reached).toBe(1);
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('recreates its observer when the page input changes and disconnects it on destroy', async () => {
    vi.stubGlobal('IntersectionObserver', IntersectionObserverMock);
    await TestBed.configureTestingModule({ imports: [AutoLoadMoreHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AutoLoadMoreHostComponent);
    fixture.detectChanges();
    const firstObserver = IntersectionObserverMock.instances[0];

    const directive = fixture.debugElement.query(By.directive(AutoLoadMoreDirective)).injector.get(
      AutoLoadMoreDirective,
    );
    directive.ngOnChanges({ appAutoLoadMorePage: new SimpleChange(0, 1, false) });
    expect(firstObserver.disconnect).toHaveBeenCalled();
    expect(IntersectionObserverMock.instances).toHaveLength(2);

    fixture.destroy();
    expect(IntersectionObserverMock.instances[1].disconnect).toHaveBeenCalled();
  });

  it('falls back to scroll events when IntersectionObserver is unavailable', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    await TestBed.configureTestingModule({ imports: [AutoLoadMoreHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AutoLoadMoreHostComponent);
    const root = fixture.nativeElement.querySelector('[data-scroll-container]') as HTMLElement;
    const sentinel = fixture.nativeElement.querySelector('#sentinel') as HTMLElement;
    let sentinelTop = 400;
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(bounds(0, 100));
    vi.spyOn(sentinel, 'getBoundingClientRect').mockImplementation(() => bounds(sentinelTop, sentinelTop + 10));
    fixture.detectChanges();
    expect(fixture.componentInstance.reached).toBe(0);

    sentinelTop = 300;
    root.dispatchEvent(new Event('scroll'));
    expect(fixture.componentInstance.reached).toBe(1);
    root.dispatchEvent(new Event('scroll'));
    expect(fixture.componentInstance.reached).toBe(1);
  });

  it('checks the fallback immediately when the sentinel is already near the viewport', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    await TestBed.configureTestingModule({ imports: [AutoLoadMoreHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AutoLoadMoreHostComponent);
    const sentinel = fixture.nativeElement.querySelector('#sentinel') as HTMLElement;
    vi.spyOn(sentinel, 'getBoundingClientRect').mockReturnValue(bounds(100, 110));
    fixture.detectChanges();
    expect(fixture.componentInstance.reached).toBe(1);
    fixture.destroy();
  });

  it('removes fallback scroll handling when switching back to IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    await TestBed.configureTestingModule({ imports: [AutoLoadMoreHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AutoLoadMoreHostComponent);
    const root = fixture.nativeElement.querySelector('[data-scroll-container]') as HTMLElement;
    const sentinel = fixture.nativeElement.querySelector('#sentinel') as HTMLElement;
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(bounds(0, 100));
    vi.spyOn(sentinel, 'getBoundingClientRect').mockReturnValue(bounds(400, 410));
    const removeSpy = vi.spyOn(root, 'removeEventListener');
    fixture.detectChanges();
    expect(fixture.componentInstance.reached).toBe(0);

    vi.stubGlobal('IntersectionObserver', IntersectionObserverMock);
    const directive = fixture.debugElement.query(By.directive(AutoLoadMoreDirective)).injector.get(
      AutoLoadMoreDirective,
    );
    directive.ngOnChanges({ appAutoLoadMorePage: new SimpleChange(0, 1, false) });
    expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
    expect(IntersectionObserverMock.instances).toHaveLength(1);
    fixture.destroy();
  });

  it('uses and cleans up a window scroll listener when there is no scroll container', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    await TestBed.configureTestingModule({ imports: [AutoLoadMoreWindowHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AutoLoadMoreWindowHostComponent);
    const sentinel = fixture.nativeElement.querySelector('#sentinel') as HTMLElement;
    vi.spyOn(sentinel, 'getBoundingClientRect').mockReturnValue(bounds(1000, 1010));
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    fixture.detectChanges();
    expect(addSpy).toHaveBeenCalledWith('scroll', expect.any(Function), { passive: true });
    fixture.destroy();
    expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
  });
});
