import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Eye, Pencil, Trash2, Download, FileSpreadsheet, Filter } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import ViewRecordModal from "@/components/ViewRecordModal";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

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

export default function Reports() {
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewRecord, setViewRecord] = useState<DailyRecord | null>(null);
  const [editRecord, setEditRecord] = useState<DailyRecord | null>(null);
  const [editForm, setEditForm] = useState<any>({});

  const today = new Date().toISOString().split("T")[0];
  const monthStart = today.slice(0, 7) + "-01";
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);

  useEffect(() => {
    fetchRecords();
  }, []);

  const fetchRecords = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("daily_records")
      .select("*")
      .gte("record_date", startDate)
      .lte("record_date", endDate)
      .order("record_date", { ascending: false });

    if (error) {
      toast({ title: "Error fetching records", description: error.message, variant: "destructive" });
    } else {
      setRecords((data as DailyRecord[]) || []);
    }
    setLoading(false);
  };

  const handleFilter = () => fetchRecords();

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this record?")) return;
    const { error } = await supabase.from("daily_records").delete().eq("id", id);
    if (error) {
      toast({ title: "Error deleting", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Record deleted" });
      fetchRecords();
    }
  };

  const handleEditOpen = (record: DailyRecord) => {
    setEditRecord(record);
    setEditForm({
      small_tanker_count: record.small_tanker_count,
      large_tanker_count: record.large_tanker_count,
      price_per_small: record.price_per_small,
      price_per_large: record.price_per_large,
      electricity_units: record.electricity_units,
      electricity_price_per_unit: record.electricity_price_per_unit,
    });
  };

  const handleEditSave = async () => {
    if (!editRecord) return;
    const { error } = await supabase
      .from("daily_records")
      .update({
        small_tanker_count: Number(editForm.small_tanker_count),
        large_tanker_count: Number(editForm.large_tanker_count),
        price_per_small: Number(editForm.price_per_small),
        price_per_large: Number(editForm.price_per_large),
        electricity_units: Number(editForm.electricity_units),
        electricity_price_per_unit: Number(editForm.electricity_price_per_unit),
      })
      .eq("id", editRecord.id);

    if (error) {
      toast({ title: "Error updating", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Record updated" });
      setEditRecord(null);
      fetchRecords();
    }
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Tube Well Water Report", 14, 15);
    doc.setFontSize(10);
    doc.text(`${startDate} to ${endDate}`, 14, 23);
    autoTable(doc, {
      startY: 28,
      head: [["Date", "Small", "Large", "Total", "Income", "Elec", "Profit"]],
      body: records.map((r) => [
        r.record_date, r.small_tanker_count, r.large_tanker_count, r.total_tankers,
        `Rs.${Number(r.total_income).toLocaleString()}`,
        `Rs.${Number(r.electricity_cost).toLocaleString()}`,
        `Rs.${Number(r.net_profit).toLocaleString()}`,
      ]),
      styles: { fontSize: 8 },
    });
    doc.save(`report_${startDate}_to_${endDate}.pdf`);
  };

  const exportExcel = () => {
    const wsData = records.map((r) => ({
      Date: r.record_date,
      "Small Tankers": r.small_tanker_count,
      "Large Tankers": r.large_tanker_count,
      "Total Tankers": r.total_tankers,
      "Price/Small": r.price_per_small,
      "Price/Large": r.price_per_large,
      "Total Income": Number(r.total_income),
      "Elec Units": Number(r.electricity_units),
      "Elec Price/Unit": Number(r.electricity_price_per_unit),
      "Elec Cost": Number(r.electricity_cost),
      "Net Profit": Number(r.net_profit),
    }));
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(wb, `report_${startDate}_to_${endDate}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Reports</h2>
          <p className="text-xs text-muted-foreground mt-0.5">View and export records</p>
        </div>
        <div className="flex gap-1.5">
          <Button variant="outline" size="sm" className="h-9 px-2.5" onClick={exportPDF}>
            <Download className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" className="h-9 px-2.5" onClick={exportExcel}>
            <FileSpreadsheet className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Date Filter */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">From</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 h-11 text-sm" />
            </div>
            <div>
              <Label className="text-xs">To</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 h-11 text-sm" />
            </div>
          </div>
          <Button onClick={handleFilter} className="w-full mt-3 h-11">
            <Filter className="mr-1.5 h-4 w-4" /> Filter
          </Button>
        </CardContent>
      </Card>

      {/* Mobile Card List */}
      <div className="space-y-2">
        {loading ? (
          <p className="text-center py-8 text-muted-foreground text-sm">Loading...</p>
        ) : records.length === 0 ? (
          <p className="text-center py-8 text-muted-foreground text-sm">No records found</p>
        ) : (
          records.map((r) => (
            <Card key={r.id}>
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm">{r.record_date}</p>
                    <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                      <span>S:{r.small_tanker_count}</span>
                      <span>L:{r.large_tanker_count}</span>
                      <span>T:{r.total_tankers}</span>
                    </div>
                    <div className="flex gap-3 mt-1 text-xs">
                      <span className="text-primary font-medium">Rs.{Number(r.total_income).toLocaleString()}</span>
                      <span className="text-destructive">-Rs.{Number(r.electricity_cost).toLocaleString()}</span>
                      <span className="font-bold">=Rs.{Number(r.net_profit).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex gap-0.5 flex-shrink-0">
                    <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setViewRecord(r)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => handleEditOpen(r)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => handleDelete(r.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <ViewRecordModal record={viewRecord} open={!!viewRecord} onOpenChange={(open) => !open && setViewRecord(null)} />

      {/* Edit Modal */}
      <Dialog open={!!editRecord} onOpenChange={(open) => !open && setEditRecord(null)}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Edit — {editRecord?.record_date}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {[
                { key: "small_tanker_count", label: "Small" },
                { key: "large_tanker_count", label: "Large" },
                { key: "price_per_small", label: "Price/S" },
                { key: "price_per_large", label: "Price/L" },
                { key: "electricity_units", label: "Elec Units" },
                { key: "electricity_price_per_unit", label: "Elec ₹/u" },
              ].map((f) => (
                <div key={f.key}>
                  <Label className="text-xs">{f.label}</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={editForm[f.key] ?? ""}
                    onChange={(e) => setEditForm((prev: any) => ({ ...prev, [f.key]: e.target.value }))}
                    className="mt-1 h-11 text-base"
                  />
                </div>
              ))}
            </div>
            <Button className="w-full h-12 text-base" onClick={handleEditSave}>Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
