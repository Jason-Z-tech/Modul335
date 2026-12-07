import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

@Component({
  selector: 'app-karten-detail',
  templateUrl: './karten-detail.page.html',
  styleUrls: ['./karten-detail.page.scss'],
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule],
})
export class KartenDetailPage implements OnInit {
  constructor() {}

  ngOnInit() {}
}
