import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideI18nTesting } from '../../../../../../testing/transloco.testing';

import { StaffListComponent } from './staff-list.component';

describe('StaffListComponent', () => {
  let component: StaffListComponent;
  let fixture: ComponentFixture<StaffListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideI18nTesting()],
      imports: [StaffListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StaffListComponent);
    fixture.componentRef.setInput('isLoading', false);
    fixture.componentRef.setInput('staff', []);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});




