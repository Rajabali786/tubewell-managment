import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

interface DailyRecord {
  id: string;
  record_date: string;
  small_tanker_count: number;
  large_tanker_count: number;
  price_per_small: number;
  price_per_large: number;
  electricity_units: number;
  electricity_price_per_unit: number;
  total_tankers: number;
  total_income: number;
  electricity_cost: number;
  net_profit: number;
  meter_image_path: string | null;
}

interface ViewRecordModalProps {
  record: DailyRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ViewRecordModal({ record, open, onOpenChange }: ViewRecordModalProps) {
  if (!record) return null;

  const meterImageUrl = record.meter_image_path
    ? supabase.storage.from("meter-images").getPublicUrl(record.meter_image_path).data.publicUrl
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Record Details — {record.record_date}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Tanker Details */}
          <section>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Tanker Details</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-muted rounded-lg p-3">
                <p className="text-muted-foreground text-xs">Small Tankers</p>
                <p className="font-semibold text-lg">{record.small_tanker_count}</p>
                <p className="text-xs text-muted-foreground">@ Rs. {record.price_per_small}</p>
              </div>
              <div className="bg-muted rounded-lg p-3">
                <p className="text-muted-foreground text-xs">Large Tankers</p>
                <p className="font-semibold text-lg">{record.large_tanker_count}</p>
                <p className="text-xs text-muted-foreground">@ Rs. {record.price_per_large}</p>
              </div>
            </div>
          </section>

          {/* Financial Summary */}
          <section>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Financial Summary</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1.5 border-b border-border">
                <span className="text-muted-foreground">Total Tankers</span>
                <span className="font-medium">{record.total_tankers}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border">
                <span className="text-muted-foreground">Total Income</span>
                <span className="font-medium text-primary">Rs. {Number(record.total_income).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border">
                <span className="text-muted-foreground">Electricity Cost</span>
                <span className="font-medium text-destructive">Rs. {Number(record.electricity_cost).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="font-semibold">Net Profit</span>
                <span className="font-bold text-primary">Rs. {Number(record.net_profit).toLocaleString()}</span>
              </div>
            </div>
          </section>

          {/* Electricity */}
          <section>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Electricity Details</h3>
            <div className="text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Units Used</span>
                <span className="font-medium">{record.electricity_units}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Price per Unit</span>
                <span className="font-medium">Rs. {record.electricity_price_per_unit}</span>
              </div>
            </div>
          </section>

          {/* Meter Image */}
          {meterImageUrl && (
            <section>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Meter Image</h3>
              <img
                src={meterImageUrl}
                alt="Electricity meter reading"
                className="w-full max-h-64 object-contain rounded-lg border border-border"
              />
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
