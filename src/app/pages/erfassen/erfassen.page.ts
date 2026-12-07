import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

@Component({
  selector: 'app-erfassen',
  templateUrl: './erfassen.page.html',
  styleUrls: ['./erfassen.page.scss'],
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule],
})
export class ErfassenPage implements OnInit {
  constructor() {}

  ngOnInit() {}
}
