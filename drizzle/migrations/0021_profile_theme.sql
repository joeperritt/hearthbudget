ALTER TABLE public.profiles ADD COLUMN theme text CHECK (theme IN ('classic','joe','katie'));
UPDATE public.profiles SET theme = 'katie' WHERE lower(split_part(btrim(display_name), ' ', 1)) = 'katie';
UPDATE public.profiles SET theme = 'joe' WHERE lower(split_part(btrim(display_name), ' ', 1)) = 'joe';