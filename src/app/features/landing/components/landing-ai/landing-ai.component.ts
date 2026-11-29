import { AfterViewInit, Component, ElementRef, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { LandingActionsService } from '../../services/landing-actions.service';

type ChatPhase = 0 | 1 | 2;

@Component({
  selector: 'app-landing-ai',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './landing-ai.component.html',
  styleUrl: './landing-ai.component.scss',
})
export class LandingAiComponent implements AfterViewInit, OnDestroy {
  actions = inject(LandingActionsService);
  private host = inject(ElementRef<HTMLElement>);

  /** Section visible dans le conteneur de scroll landing. */
  sectionVisible = signal(false);
  /** 0 = question, 1 = frappe, 2 = réponse assistant. */
  chatPhase = signal<ChatPhase>(0);

  private sectionObserver?: IntersectionObserver;
  private chatInterval?: ReturnType<typeof setInterval>;
  private chatTimeouts: ReturnType<typeof setTimeout>[] = [];

  highlights = [
    {
      key: 'assistant',
    },
    {
      key: 'writing',
    },
    {
      key: 'paid_vs_billed',
    },
  ];

  delayClass(index: number): string {
    if (index === 0) return 'reveal-delay-1';
    if (index === 1) return 'reveal-delay-2';
    return 'reveal-delay-3';
  }

  ngAfterViewInit(): void {
    const section = this.host.nativeElement;

    if (typeof IntersectionObserver !== 'undefined') {
      this.sectionObserver = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          this.sectionVisible.set(true);
          this.startChatDemo();
        },
        { root: null, threshold: 0.15, rootMargin: '0px 0px -5% 0px' },
      );
      this.sectionObserver.observe(section);
    } else {
      this.sectionVisible.set(true);
      this.startChatDemo();
    }
  }

  ngOnDestroy(): void {
    this.sectionObserver?.disconnect();
    if (this.chatInterval) clearInterval(this.chatInterval);
    this.clearChatTimeouts();
  }

  private startChatDemo(): void {
    if (this.chatInterval) return;

    const runCycle = (): void => {
      this.clearChatTimeouts();
      this.chatPhase.set(0);
      this.chatTimeouts.push(setTimeout(() => this.chatPhase.set(1), 1400));
      this.chatTimeouts.push(setTimeout(() => this.chatPhase.set(2), 2800));
    };

    runCycle();
    this.chatInterval = setInterval(runCycle, 6500);
  }

  private clearChatTimeouts(): void {
    this.chatTimeouts.forEach(clearTimeout);
    this.chatTimeouts = [];
  }
}
