import { Component, computed, inject, input, output, viewChild, contentChild, TemplateRef, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { FullCalendarModule, FullCalendarComponent, CalendarOptions, EventInput, EventClickInfo, DatesSetInfo } from '@fullcalendar/angular';
import dayGridPlugin from '@fullcalendar/angular/daygrid';
import frLocale from 'fullcalendar/locales/fr';
import enGbLocale from 'fullcalendar/locales/en-gb';
import { LanguageService } from '../../../../../core/i18n/language.service';

export type CalendarEvent = EventInput;

/** Wrapper FullCalendar (vue mois) : navigation + rendu custom Tailwind par événement, réutilisable. */
@Component({
  selector: 'app-event-calendar',
  standalone: true,
  imports: [CommonModule, NgTemplateOutlet, FullCalendarModule, TranslocoPipe],
  templateUrl: './event-calendar.component.html',
})
export class EventCalendarComponent {
  private readonly i18n = inject(LanguageService);

  events = input<CalendarEvent[]>([]);

  eventClick = output<CalendarEvent>();
  /** Émis quand la plage visible change (navigation mois précédent/suivant/aujourd'hui). */
  rangeChange = output<{ start: Date; end: Date }>();

  eventTemplate = contentChild<TemplateRef<{ $implicit: EventClickInfo['event'] }>>('eventTemplate');

  private fullCalendar = viewChild<FullCalendarComponent>('calendar');

  monthLabel = signal('');

  calendarOptions = computed<CalendarOptions>(() => ({
    plugins: [dayGridPlugin],
    initialView: 'dayGridMonth',
    locale: this.i18n.lang() === 'en' ? enGbLocale : frLocale,
    headerToolbar: false,
    height: 'auto',
    eventClick: (arg) => {
      arg.jsEvent.preventDefault();
      this.eventClick.emit(arg.event as unknown as CalendarEvent);
    },
    datesSet: (arg: DatesSetInfo) => {
      this.monthLabel.set(arg.view.title);
      this.rangeChange.emit({ start: arg.view.currentStart, end: arg.view.currentEnd });
    },
  }));

  previousMonth(): void {
    this.fullCalendar()?.getApi().prev();
  }

  nextMonth(): void {
    this.fullCalendar()?.getApi().next();
  }

  today(): void {
    this.fullCalendar()?.getApi().today();
  }
}
