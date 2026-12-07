import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SammlungPage } from './sammlung.page';

describe('SammlungPage', () => {
  let component: SammlungPage;
  let fixture: ComponentFixture<SammlungPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SammlungPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
