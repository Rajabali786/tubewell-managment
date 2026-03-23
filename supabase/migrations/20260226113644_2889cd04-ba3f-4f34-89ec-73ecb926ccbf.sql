
-- Create daily_records table
CREATE TABLE public.daily_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  record_date DATE NOT NULL DEFAULT CURRENT_DATE,
  small_tanker_count INTEGER NOT NULL DEFAULT 0,
  large_tanker_count INTEGER NOT NULL DEFAULT 0,
  price_per_small NUMERIC(10,2) NOT NULL DEFAULT 0,
  price_per_large NUMERIC(10,2) NOT NULL DEFAULT 0,
  electricity_units NUMERIC(10,2) NOT NULL DEFAULT 0,
  electricity_price_per_unit NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_tankers INTEGER GENERATED ALWAYS AS (small_tanker_count + large_tanker_count) STORED,
  total_income NUMERIC(12,2) GENERATED ALWAYS AS ((small_tanker_count * price_per_small) + (large_tanker_count * price_per_large)) STORED,
  electricity_cost NUMERIC(12,2) GENERATED ALWAYS AS (electricity_units * electricity_price_per_unit) STORED,
  net_profit NUMERIC(12,2) GENERATED ALWAYS AS (((small_tanker_count * price_per_small) + (large_tanker_count * price_per_large)) - (electricity_units * electricity_price_per_unit)) STORED,
  meter_image_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.daily_records ENABLE ROW LEVEL SECURITY;

-- Public read/write for now (no auth required as per business use)
CREATE POLICY "Allow all operations on daily_records"
  ON public.daily_records
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Create storage bucket for meter images
INSERT INTO storage.buckets (id, name, public) VALUES ('meter-images', 'meter-images', true);

-- Storage policy for meter images
CREATE POLICY "Allow public read on meter images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'meter-images');

CREATE POLICY "Allow public insert on meter images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'meter-images');

CREATE POLICY "Allow public delete on meter images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'meter-images');

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_daily_records_updated_at
  BEFORE UPDATE ON public.daily_records
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
