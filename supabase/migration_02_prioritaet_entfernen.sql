-- Migration: Priorität aus der Wunschliste entfernen
-- Einmal im Supabase SQL Editor ausführen (schema.sql enthält die Änderung bereits für Neuinstallationen).
alter table public.wunschliste
  drop column if exists prioritaet;
