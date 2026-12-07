import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

@Component({
  selector: 'app-wunschliste',
  templateUrl: './wunschliste.page.html',
  styleUrls: ['./wunschliste.page.scss'],
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule],
})
export class WunschlistePage implements OnInit {
  constructor() {}

  ngOnInit() {}
}
