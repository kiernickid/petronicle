-- A short name for what's missing, so the same gap found in several documents shows once,
-- and whether it takes another document or just an answer to settle it.
ALTER TABLE open_questions
  ADD COLUMN topic text,
  ADD COLUMN needs text CHECK (needs IN ('document', 'answer'));
