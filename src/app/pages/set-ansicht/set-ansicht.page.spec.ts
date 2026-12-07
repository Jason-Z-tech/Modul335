import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SetAnsichtPage } from './set-ansicht.page';

describe('SetAnsichtPage', () => {
  let component: SetAnsichtPage;
  let fixture: ComponentFixture<SetAnsichtPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SetAnsichtPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
