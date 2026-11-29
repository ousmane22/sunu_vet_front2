import { Component, computed, inject, input, signal, ElementRef, viewChild, afterNextRender, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../../../../../core/i18n/language.service';
import { DashboardAiService } from '../../../services/dashboard-ai.service';
import type { DashboardChatTurn } from '../../../services/dashboard-ai.service';
import type { BusinessDashboardStats } from '../../../models';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

/** API de reconnaissance vocale (absente de lib.dom) : on n'en type que le nécessaire. */
interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

@Component({
  selector: 'app-dashboard-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslocoPipe],
  templateUrl: './dashboard-assistant.component.html',
})
export class DashboardAssistantComponent implements OnDestroy {
  private static readonly INTRO_STORAGE_PREFIX = 'sunuvet_chat_intro_seen_v1';
  private static readonly VOICE_STORAGE_KEY = 'sunuvet_assistant_voice_v1';

  private readonly ai = inject(DashboardAiService);
  private readonly t = inject(TranslocoService);
  private readonly i18n = inject(LanguageService);
  private readonly scrollEl = viewChild<ElementRef<HTMLElement>>('scrollArea');

  stats = input<BusinessDashboardStats | null>(null);
  userName = input('');
  userId = input<number | null>(null);
  isVet = input(true);
  showSubscriptionAlert = input(false);
  daysRemaining = input(-1);
  subscriptionEndLabel = input('abonnement'); // non affiché

  isOpen = signal(false);
  isSending = signal(false);
  draft = signal('');
  error = signal<string | null>(null);
  messages = signal<ChatMessage[]>([]);

  /** Voix : lecture des réponses (synthèse) et dictée (reconnaissance), dans la langue de l'interface. */
  readonly speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  private readonly recognitionCtor: SpeechRecognitionCtor | null = this.resolveRecognitionCtor();
  readonly dictationSupported = this.recognitionCtor !== null;
  voiceReplies = signal(this.readVoicePref());
  speakingId = signal<string | null>(null);
  isListening = signal(false);
  private recognition: SpeechRecognitionLike | null = null;

  hasAlerts = computed(() => {
    const s = this.stats();
    if (!s) return false;
    return s.low_stock_items > 0 || (this.showSubscriptionAlert() && this.daysRemaining() >= 0);
  });

  suggestedQuestions = computed(() => {
    const base = [
      'ops.dashboard.assistant.q_collected_today',
      'ops.dashboard.assistant.q_low_stock',
    ];
    if (this.isVet()) {
      base.unshift('ops.dashboard.assistant.q_consultations_today');
    }
    base.push('ops.dashboard.assistant.q_collected_vs_billed');
    return base.slice(0, 4).map(key => ({ key }));
  });

  constructor() {
    afterNextRender(() => {
      this.scrollToBottom();
    });
  }

  toggle(): void {
    if (this.isOpen()) {
      this.closeChat();
    } else {
      this.openChat();
    }
  }

  openChat(): void {
    if (this.isOpen()) return;

    this.isOpen.set(true);
    if (this.messages().length === 0) {
      this.messages.set([this.buildWelcomeMessage()]);
    }
    this.scrollToBottom();
    this.playOpenSound();
  }

  closeChat(): void {
    this.stopSpeaking();
    this.stopListening();
    this.isOpen.set(false);
    this.markIntroSeen();
  }

  private introStorageKey(): string | null {
    const id = this.userId();
    return id ? `${DashboardAssistantComponent.INTRO_STORAGE_PREFIX}_${id}` : null;
  }

  private hasSeenIntro(): boolean {
    const key = this.introStorageKey();
    if (!key) return true;

    return localStorage.getItem(key) === '1';
  }

  private markIntroSeen(): void {
    const key = this.introStorageKey();
    if (key) localStorage.setItem(key, '1');
  }

  async sendMessage(text?: string): Promise<void> {
    const content = (text ?? this.draft()).trim();
    if (!content || this.isSending()) return;

    this.error.set(null);
    this.draft.set('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: content,
    };
    this.messages.update(list => [...list, userMsg]);
    this.scrollToBottom();

    this.isSending.set(true);
    try {
      const history: DashboardChatTurn[] = this.messages()
        .filter(m => m.id !== userMsg.id)
        .slice(-8)
        .map(m => ({ role: m.role, content: m.text }));

      const reply = await this.ai.chat(content, history);
      if (!reply) {
        this.error.set(this.t.translate('ops.dashboard.assistant.empty_reply'));
        return;
      }

      this.messages.update(list => [
        ...list,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply },
      ]);
      this.scrollToBottom();
      this.playResponseSound();
      if (this.voiceReplies()) {
        const last = this.messages().at(-1);
        if (last) this.speak(last);
      }
    } catch (err: unknown) {
      this.error.set(this.extractError(err));
    } finally {
      this.isSending.set(false);
    }
  }

  ngOnDestroy(): void {
    this.stopSpeaking();
    this.recognition?.abort();
  }

  toggleVoiceReplies(): void {
    const next = !this.voiceReplies();
    this.voiceReplies.set(next);
    try {
      localStorage.setItem(DashboardAssistantComponent.VOICE_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Stockage indisponible : la préférence ne sera pas mémorisée
    }
    if (!next) this.stopSpeaking();
  }

  /** Lit (ou interrompt la lecture de) un message de l'assistant. */
  toggleSpeak(msg: ChatMessage): void {
    if (this.speakingId() === msg.id) {
      this.stopSpeaking();
    } else {
      this.speak(msg);
    }
  }

  private speak(msg: ChatMessage): void {
    if (!this.speechSupported) return;
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(this.toSpeakableText(msg.text));
    const lang = this.i18n.lang();
    utterance.lang = lang === 'en' ? 'en-GB' : 'fr-FR';
    const voice = synth.getVoices().find(v => v.lang.toLowerCase().startsWith(lang));
    if (voice) utterance.voice = voice;
    utterance.onend = () => this.speakingId.set(null);
    utterance.onerror = () => this.speakingId.set(null);

    this.speakingId.set(msg.id);
    synth.speak(utterance);
  }

  private stopSpeaking(): void {
    if (this.speechSupported) window.speechSynthesis.cancel();
    this.speakingId.set(null);
  }

  /** Retire la mise en forme qui serait lue telle quelle ("astérisque", "dièse"…). */
  private toSpeakableText(text: string): string {
    return text
      .replace(/[*_#`>~]/g, '')
      .replace(/\s*\n+\s*/g, '. ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /** Dicte la question au micro : le texte reconnu est placé dans le champ de saisie. */
  toggleDictation(): void {
    if (this.isListening()) {
      this.stopListening();
      return;
    }
    if (!this.recognitionCtor || this.isSending()) return;

    this.stopSpeaking();
    this.error.set(null);

    const rec = new this.recognitionCtor();
    rec.lang = this.i18n.lang() === 'en' ? 'en-GB' : 'fr-FR';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e: SpeechRecognitionEventLike) => {
      let transcript = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        transcript += e.results[i][0].transcript;
      }
      this.draft.set(transcript.trim());
    };
    rec.onerror = (e: { error: string }) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.error.set(this.t.translate('ops.dashboard.assistant.mic_denied'));
      } else if (e.error === 'no-speech') {
        this.error.set(this.t.translate('ops.dashboard.assistant.no_speech'));
      }
    };
    rec.onend = () => {
      this.isListening.set(false);
      this.recognition = null;
    };

    this.recognition = rec;
    this.isListening.set(true);
    try {
      rec.start();
    } catch {
      this.isListening.set(false);
      this.recognition = null;
    }
  }

  private stopListening(): void {
    this.recognition?.stop();
    this.isListening.set(false);
  }

  private resolveRecognitionCtor(): SpeechRecognitionCtor | null {
    if (typeof window === 'undefined') return null;
    const w = window as Window & {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  }

  private readVoicePref(): boolean {
    try {
      return localStorage.getItem(DashboardAssistantComponent.VOICE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  askSuggestion(key: string): void {
    void this.sendMessage(this.t.translate(key));
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void this.sendMessage();
    }
  }

  quickActions = computed(() => {
    const actions = [
      { labelKey: 'ops.dashboard.action_pos', route: ['/business/pos'] },
      { labelKey: 'ops.dashboard.action_cash', route: ['/business/cash-registers'] },
    ];
    if (this.isVet()) {
      actions.push({ labelKey: 'ops.dashboard.action_consultation', route: ['/business/consultations'] });
    }
    actions.push(
      { labelKey: 'ops.dashboard.stat_clients', route: ['/business/clients'] },
      { labelKey: 'ops.dashboard.action_sales', route: ['/business/sales'] },
    );
    return actions;
  });

  private buildWelcomeMessage(): ChatMessage {
    const name = this.userName()?.split(' ')[0] || this.t.translate('ops.dashboard.assistant.team');
    const s = this.stats();

    const isDiscovery = !this.hasSeenIntro();
    const tr = (key: string, params?: Record<string, unknown>) => this.t.translate(key, params);
    let intro = tr(isDiscovery ? 'ops.dashboard.assistant.welcome_new' : 'ops.dashboard.assistant.welcome', { name }) + '\n\n';
    intro += tr(this.isVet() ? 'ops.dashboard.assistant.intro_vet' : 'ops.dashboard.assistant.intro');

    if (s && (s.today_sales > 0 || s.today_consultations > 0 || s.low_stock_items > 0)) {
      const parts: string[] = [];
      if (s.today_sales > 0) {
        parts.push(tr(s.today_sales > 1 ? 'ops.dashboard.assistant.sales_other' : 'ops.dashboard.assistant.sales_one', { count: s.today_sales }));
      }
      if (this.isVet() && s.today_consultations > 0) {
        parts.push(tr(s.today_consultations > 1 ? 'ops.dashboard.assistant.consultations_other' : 'ops.dashboard.assistant.consultations_one', { count: s.today_consultations }));
      }
      if (parts.length) {
        intro += '\n\n' + tr('ops.dashboard.assistant.today', { items: parts.join(', ') });
      }
      if (s.low_stock_items > 0) {
        intro += ' ' + tr(s.low_stock_items > 1 ? 'ops.dashboard.assistant.low_stock_other' : 'ops.dashboard.assistant.low_stock_one', { count: s.low_stock_items });
      }
    }

    return { id: 'welcome', role: 'assistant', text: intro };
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.scrollEl()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 50);
  }

  /** Petit carillon discret à l'ouverture du chat. */
  private playOpenSound(): void {
    this.playChime([
      { frequency: 523.25, delay: 0, duration: 0.12, volume: 0.05 },
      { frequency: 659.25, delay: 0.07, duration: 0.18, volume: 0.045 },
    ]);
  }

  /** Son doux quand SunuVet Assistant répond. */
  private playResponseSound(): void {
    this.playChime([
      { frequency: 587.33, delay: 0, duration: 0.1, volume: 0.04 },
      { frequency: 783.99, delay: 0.05, duration: 0.16, volume: 0.038 },
    ]);
  }

  private playChime(tones: { frequency: number; delay: number; duration: number; volume: number }[]): void {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    try {
      type AudioContextCtor = typeof AudioContext;
      const Ctx = window.AudioContext
        ?? (window as Window & { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
      if (!Ctx) return;

      const ctx = new Ctx();
      const start = ctx.currentTime;

      for (const tone of tones) {
        const at = start + tone.delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = tone.frequency;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(tone.volume, at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + tone.duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + tone.duration + 0.02);
      }

      const totalMs = Math.max(...tones.map(t => (t.delay + t.duration) * 1000)) + 120;
      window.setTimeout(() => void ctx.close(), totalMs);
    } catch {
      // Autoplay bloqué ou API audio indisponible
    }
  }

  private extractError(err: unknown): string {
    if (err && typeof err === 'object' && 'error' in err) {
      const body = (err as { error?: { message?: string; errors?: Record<string, string[]> } }).error;
      if (body?.errors?.['message']?.[0]) return body.errors['message'][0];
      if (body?.message) return body.message;
    }
    return this.t.translate('ops.dashboard.assistant.reply_failed');
  }
}
