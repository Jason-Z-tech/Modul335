import type { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

export const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'sammlung',
        loadComponent: () => import('../pages/sammlung/sammlung.page').then((m) => m.SammlungPage),
      },
      {
        path: 'sammlung/set/:setId',
        loadComponent: () => import('../pages/set-ansicht/set-ansicht.page').then((m) => m.SetAnsichtPage),
      },
      {
        path: 'sammlung/karte/:id',
        loadComponent: () => import('../pages/karten-detail/karten-detail.page').then((m) => m.KartenDetailPage),
      },
      {
        path: 'katalog',
        loadComponent: () => import('../pages/katalog/katalog.page').then((m) => m.KatalogPage),
      },
      {
        path: 'katalog/set/:setId',
        loadComponent: () => import('../pages/set-ansicht/set-ansicht.page').then((m) => m.SetAnsichtPage),
      },
      {
        path: 'erfassen',
        loadComponent: () => import('../pages/erfassen/erfassen.page').then((m) => m.ErfassenPage),
      },
      {
        path: 'wunschliste',
        loadComponent: () => import('../pages/wunschliste/wunschliste.page').then((m) => m.WunschlistePage),
      },
      {
        path: 'wunschliste/karte/:id',
        loadComponent: () => import('../pages/wunsch-detail/wunsch-detail.page').then((m) => m.WunschDetailPage),
      },
      {
        path: 'einstellungen',
        loadComponent: () => import('../pages/einstellungen/einstellungen.page').then((m) => m.EinstellungenPage),
      },
      {
        path: '',
        redirectTo: '/tabs/sammlung',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    redirectTo: '/tabs/sammlung',
    pathMatch: 'full',
  },
];
