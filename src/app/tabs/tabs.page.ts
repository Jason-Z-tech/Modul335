import { AfterViewInit, Component, ElementRef, EnvironmentInjector, inject, OnDestroy, viewChild } from '@angular/core';
import { IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addCircleOutline, albumsOutline, heartOutline, libraryOutline, settingsOutline } from 'ionicons/icons';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsPage implements AfterViewInit, OnDestroy {
  public environmentInjector = inject(EnvironmentInjector);

  private readonly tabBar = viewChild.required('tabBar', { read: ElementRef<HTMLElement> });
  private beobachter?: MutationObserver;

  constructor() {
    addIcons({ albumsOutline, libraryOutline, addCircleOutline, heartOutline, settingsOutline });
  }

  /**
   * Ionic blendet die Tab-Leiste aus, sobald die Tastatur offen ist (Klasse "tab-bar-hidden").
   * Die Leiste soll aber immer sichtbar bleiben: Die Klasse wird deshalb sofort wieder entfernt.
   */
  ngAfterViewInit(): void {
    const leiste = this.tabBar().nativeElement;
    this.beobachter = new MutationObserver(() => {
      if (leiste.classList.contains('tab-bar-hidden')) {
        leiste.classList.remove('tab-bar-hidden');
        leiste.removeAttribute('aria-hidden');
      }
    });
    this.beobachter.observe(leiste, { attributes: true, attributeFilter: ['class'] });
  }

  ngOnDestroy(): void {
    this.beobachter?.disconnect();
  }
}
