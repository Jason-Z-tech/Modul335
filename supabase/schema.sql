-- Cardcollector: Datenbank-Schema für Supabase
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und mit "Run" ausführen.
-- Voraussetzung: Authentication → Sign In / Providers → "Allow anonymous sign-ins" ist aktiv.

-- Sammlung: eine Zeile pro Karte und Variante
create table public.sammlung_eintrag (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  karten_id text not null,
  kartenname text not null,
  set_id text not null,
  set_name text not null,
  nummer text,
  seltenheit text,
  bild_url text,
  variante text not null default 'Normal' check (variante in ('Normal', 'Holo', 'Reverse Holo')),
  zustand text not null default 'Near Mint' check (zustand in ('Mint', 'Near Mint', 'Excellent', 'Played')),
  anzahl integer not null default 1 check (anzahl >= 1),
  zum_tausch boolean not null default false,
  foto_pfad text,
  notiz text,
  erstellt_am timestamp with time zone not null default now(),
  unique (user_id, karten_id, variante)
);

-- Wunschliste: eine Zeile pro gesuchter Karte
create table public.wunschliste (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  karten_id text not null,
  kartenname text not null,
  set_name text,
  bild_url text,
  prioritaet smallint not null default 2 check (prioritaet between 1 and 3),
  notiz text,
  erstellt_am timestamp with time zone not null default now(),
  unique (user_id, karten_id)
);

-- Zugriff über die Data API für angemeldete (auch anonyme) Benutzer
grant select, insert, update, delete on public.sammlung_eintrag to authenticated;
grant select, insert, update, delete on public.wunschliste to authenticated;

-- Row Level Security: jeder sieht und ändert nur seine eigenen Zeilen
alter table public.sammlung_eintrag enable row level security;
alter table public.wunschliste enable row level security;

create policy "Eigene Sammlung verwalten" on public.sammlung_eintrag
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Eigene Wunschliste verwalten" on public.wunschliste
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Speicher für die eigenen Kartenfotos (privat)
insert into storage.buckets (id, name, public) values ('kartenfotos', 'kartenfotos', false);

create policy "Eigene Fotos verwalten" on storage.objects
  for all to authenticated
  using (bucket_id = 'kartenfotos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'kartenfotos' and (storage.foldername(name))[1] = auth.uid()::text);
