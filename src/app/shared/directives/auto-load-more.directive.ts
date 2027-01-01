import {
  AfterViewInit,
  Directive,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  inject,
  output,
} from '@angular/core';

@Directive({ selector: '[appAutoLoadMore]' })
export class AutoLoadMoreDirective implements AfterViewInit, OnChanges, OnDestroy {
  @Input() appAutoLoadMorePage = 0;
  readonly reachedEnd = output<void>();

  private readonly element = inject(ElementRef<HTMLElement>);
  private observer: IntersectionObserver | null = null;
  private viewInitialized = false;
  private listeningToScroll = false;
  private scrollTarget: HTMLElement | Window | null = null;

  private readonly checkScrollPosition = (): void => {
    const bounds = this.element.nativeElement.getBoundingClientRect();
    const scrollRoot = this.element.nativeElement.closest('[data-scroll-container]') as HTMLElement | null;
    const rootBottom = scrollRoot?.getBoundingClientRect().bottom ?? window.innerHeight;
    if (bounds.top <= rootBottom + 220) {
      this.scrollTarget?.removeEventListener('scroll', this.checkScrollPosition);
      this.scrollTarget = null;
      this.listeningToScroll = false;
      this.reachedEnd.emit();
    }
  };

  ngAfterViewInit(): void {
    this.viewInitialized = true;
    this.observeSentinel();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.viewInitialized && changes['appAutoLoadMorePage']) {
      this.observeSentinel();
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    if (this.listeningToScroll) {
      this.scrollTarget?.removeEventListener('scroll', this.checkScrollPosition);
      this.scrollTarget = null;
    }
  }

  private observeSentinel(): void {
    this.observer?.disconnect();
    if (typeof IntersectionObserver === 'undefined') {
      if (!this.listeningToScroll) {
        const scrollTarget =
          (this.element.nativeElement.closest('[data-scroll-container]') as HTMLElement | null) ?? window;
        this.scrollTarget = scrollTarget;
        scrollTarget.addEventListener('scroll', this.checkScrollPosition, { passive: true });
        this.listeningToScroll = true;
      }
      this.checkScrollPosition();
      return;
    }

    if (this.listeningToScroll) {
      this.scrollTarget?.removeEventListener('scroll', this.checkScrollPosition);
      this.scrollTarget = null;
      this.listeningToScroll = false;
    }

    const root = this.element.nativeElement.closest('[data-scroll-container]') as HTMLElement | null;
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.observer?.disconnect();
          this.reachedEnd.emit();
        }
      },
      { root, rootMargin: '0px 0px 220px 0px', threshold: 0 },
    );
    this.observer.observe(this.element.nativeElement);
  }
}
