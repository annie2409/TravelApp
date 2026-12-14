ALTER TABLE public.itinerary_items ADD COLUMN "budgetCurrency" text;
ALTER TABLE public.itinerary_items ALTER COLUMN budget DROP DEFAULT;

ALTER TABLE public.itinerary_items ADD CONSTRAINT itinerary_items_budget_currency_supported
  CHECK ("budgetCurrency" IS NULL OR "budgetCurrency" IN ('AED', 'AFN', 'ALL', 'AMD', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN', 'BAM', 'BBD', 'BDT', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BRL', 'BSD', 'BTN', 'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHF', 'CLP', 'CNY', 'COP', 'CRC', 'CUP', 'CVE', 'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP', 'ERN', 'ETB', 'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD', 'GNF', 'GTQ', 'GYD', 'HKD', 'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR', 'IQD', 'IRR', 'ISK', 'JMD', 'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF', 'KPW', 'KRW', 'KWD', 'KYD', 'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'LYD', 'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR', 'MVR', 'MWK', 'MXN', 'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD', 'OMR', 'PAB', 'PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'PYG', 'QAR', 'RON', 'RSD', 'RUB', 'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP', 'SLE', 'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL', 'THB', 'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX', 'USD', 'UYU', 'UZS', 'VES', 'VND', 'VUV', 'WST', 'XAF', 'XCD', 'XCG', 'XOF', 'XPF', 'YER', 'ZAR', 'ZMW', 'ZWG'));

ALTER TABLE public.itinerary_items ADD COLUMN "budgetWriteVersion" smallint
  CHECK ("budgetWriteVersion" IS NULL);

GRANT UPDATE ("budgetCurrency", "budgetWriteVersion") ON public.itinerary_items TO authenticated;

CREATE FUNCTION public.preserve_legacy_budget_writes()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Older clients resend stale amounts on unrelated edits; only explicit pair-aware writes may replace them.
  IF NEW."budgetWriteVersion" IS NULL THEN
    NEW.budget := OLD.budget;
    NEW."budgetCurrency" := OLD."budgetCurrency";
  ELSIF NEW."budgetWriteVersion" <> 1 THEN
    RAISE EXCEPTION 'Unsupported budget write version';
  END IF;
  NEW."budgetWriteVersion" := NULL;
  RETURN NEW;
END;
$$;

CREATE TRIGGER itinerary_items_protect_legacy_budget
BEFORE UPDATE ON public.itinerary_items
FOR EACH ROW EXECUTE FUNCTION public.preserve_legacy_budget_writes();

CREATE FUNCTION public.valid_coded_budget(budget double precision, "budgetCurrency" text)
RETURNS boolean
LANGUAGE sql IMMUTABLE
SET extra_float_digits = 3
AS $$
  SELECT (
    budget IS NOT NULL AND budget >= 0
    AND budget::text NOT IN ('NaN', 'Infinity', '-Infinity')
    AND budget::text::numeric = round(budget::text::numeric, CASE
      WHEN "budgetCurrency" IN ('BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF') THEN 0
      WHEN "budgetCurrency" IN ('BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND') THEN 3
      ELSE 2 END)
  );
$$;

ALTER TABLE public.itinerary_items ADD CONSTRAINT itinerary_items_coded_budget_valid
  CHECK ("budgetCurrency" IS NULL OR public.valid_coded_budget(budget, "budgetCurrency"));
