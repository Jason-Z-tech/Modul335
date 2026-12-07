import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WunschlistePage } from './wunschliste.page';

describe('WunschlistePage', () => {
  let component: WunschlistePage;
  let fixture: ComponentFixture<WunschlistePage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(WunschlistePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
