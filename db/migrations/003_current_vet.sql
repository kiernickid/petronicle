-- The vet a pet sees now, entered by the owner. Visits keep whichever vet was seen that day.
ALTER TABLE pets
  ADD COLUMN vet_clinic text,
  ADD COLUMN vet_name text,
  ADD COLUMN vet_phone text,
  ADD COLUMN vet_email text;
