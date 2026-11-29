import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideI18nTesting } from '../../../../../../testing/transloco.testing';

import { StaffFormModalComponent } from './staff-form-modal.component';

describe('StaffFormModalComponent', () => {
  let component: StaffFormModalComponent;
  let fixture: ComponentFixture<StaffFormModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideI18nTesting()],
      imports: [StaffFormModalComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StaffFormModalComponent);
    fixture.componentRef.setInput('roles', []);
    fixture.componentRef.setInput('member', null);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});




