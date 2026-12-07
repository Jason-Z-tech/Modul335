import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ErfassenPage } from './erfassen.page';

describe('ErfassenPage', () => {
  let component: ErfassenPage;
  let fixture: ComponentFixture<ErfassenPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ErfassenPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
