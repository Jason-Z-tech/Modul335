import { ComponentFixture, TestBed } from '@angular/core/testing';
import { KartenDetailPage } from './karten-detail.page';

describe('KartenDetailPage', () => {
  let component: KartenDetailPage;
  let fixture: ComponentFixture<KartenDetailPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(KartenDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
