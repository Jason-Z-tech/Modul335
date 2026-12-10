-- Migration: Felder "zum Tausch" und "Notiz" aus der Sammlung entfernen
-- Einmal im Supabase SQL Editor ausführen (schema.sql enthält die Änderung bereits für Neuinstallationen).
alter table public.sammlung_eintrag
  drop column if exists zum_tausch,
  drop column if exists notiz;
