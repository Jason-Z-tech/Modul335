import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';

@Component({
  selector: 'app-set-ansicht',
  templateUrl: './set-ansicht.page.html',
  styleUrls: ['./set-ansicht.page.scss'],
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, CommonModule, FormsModule],
})
export class SetAnsichtPage implements OnInit {
  constructor() {}

  ngOnInit() {}
}
