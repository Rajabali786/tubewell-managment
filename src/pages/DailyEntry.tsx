import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Camera, Save, Loader2, WifiOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";

export default function DailyEntry() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [capturedImage, setCapturedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const { isOnline, addToQueue } = useOfflineQueue();

  const today = new Date().toISOString().split("T")[0];
  const [form, setForm] = useState({
    record_date: today,
    small_tanker_count: "",
    large_tanker_count: "",
    price_per_small: "",
    price_per_large: "",
    electricity_units: "",
    electricity_price_per_unit: "",
  });

  const smallCount = Number(form.small_tanker_count) || 0;
  const largeCount = Number(form.large_tanker_count) || 0;
  const priceSmall = Number(form.price_per_small) || 0;
  const priceLarge = Number(form.price_per_large) || 0;
  const elecUnits = Number(form.electricity_units) || 0;
  const elecPrice = Number(form.electricity_price_per_unit) || 0;

  const totalTankers = smallCount + largeCount;
  const totalIncome = smallCount * priceSmall + largeCount * priceLarge;
  const electricityCost = elecUnits * elecPrice;
  const netProfit = totalIncome - electricityCost;

  const handleChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCapture = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Image must be under 5MB.", variant: "destructive" });
      return;
    }
    setCapturedImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const toBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const recordData = {
      record_date: form.record_date,
      small_tanker_count: smallCount,
      large_tanker_count: largeCount,
      price_per_small: priceSmall,
      price_per_large: priceLarge,
      electricity_units: elecUnits,
      electricity_price_per_unit: elecPrice,
    };

    // If offline, queue the entry
    if (!isOnline) {
      let imageBlob: string | undefined;
      if (capturedImage) imageBlob = await toBase64(capturedImage);
      addToQueue(recordData, imageBlob, capturedImage?.name);
      setSaving(false);
      navigate("/");
      return;
    }

    try {
      let meterImagePath: string | null = null;
      if (capturedImage) {
        const ext = capturedImage.name.split(".").pop();
        const fileName = `${form.record_date}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("meter-images").upload(fileName, capturedImage);
        if (uploadError) throw uploadError;
        meterImagePath = fileName;
      }

      const { error } = await supabase.from("daily_records").insert({
        ...recordData,
        meter_image_path: meterImagePath,
      });
      if (error) throw error;

      toast({ title: "Record saved successfully!" });
      navigate("/reports");
    } catch (err: any) {
      toast({ title: "Error saving record", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div>
        <h2 className="text-xl font-bold text-foreground">Daily Entry</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Record today's sales and electricity</p>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 bg-warning/10 text-warning rounded-lg px-3 py-2 text-sm">
          <WifiOff className="h-4 w-4 flex-shrink-0" />
          <span>Offline — entry will be synced later</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Date */}
        <Card>
          <CardContent className="pt-4 pb-4">
            <Label htmlFor="record_date">Date</Label>
            <Input id="record_date" type="date" value={form.record_date} onChange={(e) => handleChange("record_date", e.target.value)} className="mt-1 h-12 text-base" />
          </CardContent>
        </Card>

        {/* Tanker Details */}
        <Card>
          <CardHeader className="pb-2 pt-4">
            <CardTitle className="text-sm">Tanker Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="small_count" className="text-xs">Small Count</Label>
                <Input id="small_count" type="number" inputMode="numeric" min="0" value={form.small_tanker_count} onChange={(e) => handleChange("small_tanker_count", e.target.value)} className="mt-1 h-12 text-base" placeholder="0" />
              </div>
              <div>
                <Label htmlFor="large_count" className="text-xs">Large Count</Label>
                <Input id="large_count" type="number" inputMode="numeric" min="0" value={form.large_tanker_count} onChange={(e) => handleChange("large_tanker_count", e.target.value)} className="mt-1 h-12 text-base" placeholder="0" />
              </div>
              <div>
                <Label htmlFor="price_small" className="text-xs">Price/Small (Rs.)</Label>
                <Input id="price_small" type="number" inputMode="decimal" min="0" step="0.01" value={form.price_per_small} onChange={(e) => handleChange("price_per_small", e.target.value)} className="mt-1 h-12 text-base" placeholder="0" />
              </div>
              <div>
                <Label htmlFor="price_large" className="text-xs">Price/Large (Rs.)</Label>
                <Input id="price_large" type="number" inputMode="decimal" min="0" step="0.01" value={form.price_per_large} onChange={(e) => handleChange("price_per_large", e.target.value)} className="mt-1 h-12 text-base" placeholder="0" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Electricity */}
        <Card>
          <CardHeader className="pb-2 pt-4">
            <CardTitle className="text-sm">Electricity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pb-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="elec_units" className="text-xs">Units Used</Label>
                <Input id="elec_units" type="number" inputMode="decimal" min="0" step="0.01" value={form.electricity_units} onChange={(e) => handleChange("electricity_units", e.target.value)} className="mt-1 h-12 text-base" placeholder="0" />
              </div>
              <div>
                <Label htmlFor="elec_price" className="text-xs">Price/Unit (Rs.)</Label>
                <Input id="elec_price" type="number" inputMode="decimal" min="0" step="0.01" value={form.electricity_price_per_unit} onChange={(e) => handleChange("electricity_price_per_unit", e.target.value)} className="mt-1 h-12 text-base" placeholder="0" />
              </div>
            </div>

            {/* Meter Image */}
            <div>
              <Label className="text-xs">Meter Image</Label>
              <input ref={fileInputRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />
              <Button type="button" variant="outline" className="mt-1 w-full h-12 text-sm" onClick={handleCapture}>
                <Camera className="mr-2 h-5 w-5" />
                Capture Meter Image
              </Button>
              {imagePreview && (
                <img src={imagePreview} alt="Meter preview" className="mt-2 w-full max-h-40 object-contain rounded-lg border border-border" />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Summary */}
        <Card className="bg-accent/50">
          <CardHeader className="pb-2 pt-4">
            <CardTitle className="text-sm">Summary</CardTitle>
          </CardHeader>
          <CardContent className="pb-4">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="bg-card rounded-lg p-3">
                <p className="text-muted-foreground text-[10px]">Total Tankers</p>
                <p className="font-bold text-lg">{totalTankers}</p>
              </div>
              <div className="bg-card rounded-lg p-3">
                <p className="text-muted-foreground text-[10px]">Income</p>
                <p className="font-bold text-lg text-primary">Rs. {totalIncome.toLocaleString()}</p>
              </div>
              <div className="bg-card rounded-lg p-3">
                <p className="text-muted-foreground text-[10px]">Elec Cost</p>
                <p className="font-bold text-lg text-destructive">Rs. {electricityCost.toLocaleString()}</p>
              </div>
              <div className="bg-card rounded-lg p-3">
                <p className="text-muted-foreground text-[10px]">Net Profit</p>
                <p className="font-bold text-lg text-primary">Rs. {netProfit.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="w-full h-14 text-base font-semibold" disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
          Save Record
        </Button>
      </form>
    </div>
  );
}
