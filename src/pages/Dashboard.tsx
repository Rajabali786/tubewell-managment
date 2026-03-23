import { useEffect, useState, useMemo } from "react";
import { Truck, DollarSign, Zap, TrendingUp, WifiOff, Eye, Pencil, Trash2, Plus, CheckCircle2, ImageIcon, Edit3, Clock, CalendarIcon, ChevronDown } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import ViewRecordModal from "@/components/ViewRecordModal";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";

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
  created_at: string;
  updated_at: string;
}

interface Summary {
  totalSmall: number;
  totalLarge: number;
  totalTankers: number;
  totalIncome: number;
  totalElectricity: number;
  totalElecCost: number;
  totalProfit: number;
}

const emptySummary: Summary = { totalSmall: 0, totalLarge: 0, totalTankers: 0, totalIncome: 0, totalElectricity: 0, totalElecCost: 0, totalProfit: 0 };

const incomeChartConfig: ChartConfig = {
  income: { label: "Income", color: "hsl(152 56% 28%)" },
};

const profitChartConfig: ChartConfig = {
  profit: { label: "Profit", color: "hsl(152 56% 38%)" },
};

export default function Dashboard() {
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"today" | "monthly">("today");
  const [viewRecord, setViewRecord] = useState<DailyRecord | null>(null);
  const [customFrom, setCustomFrom] = useState<Date | undefined>(undefined);
  const [customTo, setCustomTo] = useState<Date | undefined>(undefined);
  const [customSummary, setCustomSummary] = useState<Summary | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customLoading, setCustomLoading] = useState(false);
  const { isOnline, queueCount } = useOfflineQueue();
  const navigate = useNavigate();

  const todayStr = new Date().toISOString().split("T")[0];
  const monthStart = todayStr.slice(0, 7) + "-01";

  useEffect(() => {
    if (isOnline) fetchData();
  }, [isOnline]);

  const fetchData = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("daily_records")
      .select("*")
      .gte("record_date", monthStart)
      .lte("record_date", todayStr)
      .order("record_date", { ascending: true });

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setRecords((data as DailyRecord[]) || []);
    }
    setLoading(false);
  };

  const aggregate = (recs: DailyRecord[]): Summary => ({
    totalSmall: recs.reduce((s, r) => s + r.small_tanker_count, 0),
    totalLarge: recs.reduce((s, r) => s + r.large_tanker_count, 0),
    totalTankers: recs.reduce((s, r) => s + (r.total_tankers || 0), 0),
    totalIncome: recs.reduce((s, r) => s + Number(r.total_income || 0), 0),
    totalElectricity: recs.reduce((s, r) => s + Number(r.electricity_units || 0), 0),
    totalElecCost: recs.reduce((s, r) => s + Number(r.electricity_cost || 0), 0),
    totalProfit: recs.reduce((s, r) => s + Number(r.net_profit || 0), 0),
  });

  const todayRecords = useMemo(() => records.filter((r) => r.record_date === todayStr), [records, todayStr]);
  const summary = useMemo(() => aggregate(viewMode === "today" ? todayRecords : records), [viewMode, todayRecords, records]);

  // Chart data: daily income trend
  const incomeChartData = useMemo(
    () =>
      records.map((r) => ({
        date: r.record_date.slice(5), // MM-DD
        income: Number(r.total_income || 0),
      })),
    [records]
  );

  const profitChartData = useMemo(
    () =>
      records.map((r) => ({
        date: r.record_date.slice(5),
        profit: Number(r.net_profit || 0),
      })),
    [records]
  );

  const applyCustomFilter = async () => {
    if (!customFrom || !customTo) {
      toast({ title: "Select both dates", variant: "destructive" });
      return;
    }
    setCustomLoading(true);
    const fromStr = format(customFrom, "yyyy-MM-dd");
    const toStr = format(customTo, "yyyy-MM-dd");
    const { data, error } = await supabase
      .from("daily_records")
      .select("*")
      .gte("record_date", fromStr)
      .lte("record_date", toStr)
      .order("record_date", { ascending: true });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setCustomSummary(aggregate((data as DailyRecord[]) || []));
    }
    setCustomLoading(false);
  };

  const clearCustomFilter = () => {
    setCustomFrom(undefined);
    setCustomTo(undefined);
    setCustomSummary(null);
    setCustomOpen(false);
  };

  // Recent 5 records (descending)
  const recentRecords = useMemo(() => [...records].reverse().slice(0, 5), [records]);

  // Recent activity from created_at / updated_at
  const activities = useMemo(() => {
    const acts: { type: string; date: string; label: string; icon: typeof CheckCircle2 }[] = [];
    records.forEach((r) => {
      acts.push({ type: "added", date: r.created_at, label: `Record added — ${r.record_date}`, icon: CheckCircle2 });
      if (r.updated_at !== r.created_at) {
        acts.push({ type: "edited", date: r.updated_at, label: `Record edited — ${r.record_date}`, icon: Edit3 });
      }
      if (r.meter_image_path) {
        acts.push({ type: "image", date: r.created_at, label: `Meter image uploaded — ${r.record_date}`, icon: ImageIcon });
      }
    });
    acts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return acts.slice(0, 10);
  }, [records]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this record?")) return;
    const { error } = await supabase.from("daily_records").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Record deleted" });
      fetchData();
    }
  };

  const kpiCards = [
    { title: "Total Tankers", value: summary.totalTankers, icon: Truck, format: (v: number) => v.toLocaleString() },
    { title: "Total Income", value: summary.totalIncome, icon: DollarSign, format: (v: number) => `Rs. ${v.toLocaleString()}`, highlight: "primary" as const },
    { title: "Electricity Cost", value: summary.totalElecCost, icon: Zap, format: (v: number) => `Rs. ${v.toLocaleString()}`, highlight: "destructive" as const },
    { title: "Net Profit", value: summary.totalProfit, icon: TrendingUp, format: (v: number) => `Rs. ${v.toLocaleString()}`, highlight: summary.totalProfit >= 0 ? ("success" as const) : ("destructive" as const) },
  ];

  const highlightColor: Record<string, string> = {
    primary: "text-primary",
    success: "text-success",
    destructive: "text-destructive",
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-foreground">Dashboard</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Tube Well Business Overview</p>
        </div>
        <div className="flex items-center gap-1.5 bg-muted rounded-lg p-0.5">
          <button
            onClick={() => setViewMode("today")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === "today" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            Today
          </button>
          <button
            onClick={() => setViewMode("monthly")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === "monthly" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {/* Offline indicator */}
      {(!isOnline || queueCount > 0) && (
        <div className="flex items-center gap-2 bg-warning/10 text-warning rounded-lg px-3 py-2 text-sm">
          <WifiOff className="h-4 w-4 flex-shrink-0" />
          <span>
            {!isOnline ? "You're offline." : ""}
            {queueCount > 0 ? ` ${queueCount} record(s) pending sync.` : ""}
          </span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((kpi) => (
          <Card key={kpi.title} className="group hover:shadow-md transition-shadow duration-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="rounded-lg bg-muted p-2">
                  <kpi.icon className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{kpi.title}</p>
              <p className={`mt-1 text-xl font-bold ${kpi.highlight ? highlightColor[kpi.highlight] : "text-foreground"}`}>
                {kpi.format(kpi.value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Income Trend */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-foreground">Income Trend</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {incomeChartData.length > 0 ? (
              <ChartContainer config={incomeChartConfig} className="h-[200px] w-full">
                <LineChart data={incomeChartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} className="text-muted-foreground" tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10 }} className="text-muted-foreground" tickLine={false} axisLine={false} width={45} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Line type="monotone" dataKey="income" stroke="var(--color-income)" strokeWidth={2} dot={false} />
                </LineChart>
              </ChartContainer>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground">No data yet</div>
            )}
          </CardContent>
        </Card>

        {/* Profit Bar Chart */}
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-foreground">Profit Summary</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {profitChartData.length > 0 ? (
              <ChartContainer config={profitChartConfig} className="h-[200px] w-full">
                <BarChart data={profitChartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} className="text-muted-foreground" tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10 }} className="text-muted-foreground" tickLine={false} axisLine={false} width={45} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="profit" fill="var(--color-profit)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground">No data yet</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Custom Date Range Summary */}
      <Card>
        <CardHeader className="pb-2 pt-4 px-4">
          <button
            onClick={() => setCustomOpen(!customOpen)}
            className="flex items-center gap-2 w-full text-left"
          >
            <CalendarIcon className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold text-foreground flex-1">Custom Date Range</CardTitle>
            <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform duration-200", customOpen && "rotate-180")} />
          </button>
        </CardHeader>
        <div className={cn("grid transition-all duration-300 ease-in-out", customOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
          <div className="overflow-hidden">
            <CardContent className="px-4 pb-4 pt-2">
              {/* Date pickers */}
              <div className="flex flex-wrap items-end gap-2 mb-4">
                <div className="flex-1 min-w-[120px]">
                  <p className="text-[10px] font-medium text-muted-foreground mb-1">Start Date</p>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full justify-start text-left text-xs h-9", !customFrom && "text-muted-foreground")}>
                        <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
                        {customFrom ? format(customFrom, "dd MMM yyyy") : "Start date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={customFrom} onSelect={setCustomFrom} initialFocus className="p-3 pointer-events-auto" />
                    </PopoverContent>
                  </Popover>
                </div>
                <span className="text-xs text-muted-foreground pb-2">to</span>
                <div className="flex-1 min-w-[120px]">
                  <p className="text-[10px] font-medium text-muted-foreground mb-1">End Date</p>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full justify-start text-left text-xs h-9", !customTo && "text-muted-foreground")}>
                        <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
                        {customTo ? format(customTo, "dd MMM yyyy") : "End date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={customTo} onSelect={setCustomTo} initialFocus className="p-3 pointer-events-auto" />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" className="h-9 text-xs" onClick={applyCustomFilter} disabled={customLoading}>
                    {customLoading ? "Loading..." : "Apply"}
                  </Button>
                  {customSummary && (
                    <Button size="sm" variant="ghost" className="h-9 text-xs" onClick={clearCustomFilter}>Clear</Button>
                  )}
                </div>
              </div>

              {/* Summary cards */}
              {customSummary ? (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { title: "Total Tankers", value: customSummary.totalTankers, icon: Truck, format: (v: number) => v.toLocaleString() },
                    { title: "Total Income", value: customSummary.totalIncome, icon: DollarSign, format: (v: number) => `Rs. ${v.toLocaleString()}`, highlight: "primary" as const },
                    { title: "Electricity Cost", value: customSummary.totalElecCost, icon: Zap, format: (v: number) => `Rs. ${v.toLocaleString()}`, highlight: "destructive" as const },
                    { title: "Net Profit", value: customSummary.totalProfit, icon: TrendingUp, format: (v: number) => `Rs. ${v.toLocaleString()}`, highlight: customSummary.totalProfit >= 0 ? ("success" as const) : ("destructive" as const) },
                  ].map((kpi) => (
                    <Card key={kpi.title} className="group hover:shadow-md transition-shadow duration-200">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="rounded-lg bg-muted p-2">
                            <kpi.icon className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{kpi.title}</p>
                        <p className={`mt-1 text-xl font-bold ${kpi.highlight ? highlightColor[kpi.highlight] : "text-foreground"}`}>
                          {kpi.format(kpi.value)}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg bg-muted/30 border border-border/40 py-6 text-center text-sm text-muted-foreground">
                  Select both start and end dates to see a custom summary
                </div>
              )}
            </CardContent>
          </div>
        </div>
      </Card>

      {/* Recent Records */}
      <Card>
        <CardHeader className="pb-2 pt-4 px-4 flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold text-foreground">Recent Records</CardTitle>
          <Link to="/reports" className="text-xs text-primary font-medium hover:underline">View All</Link>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {loading ? (
            <p className="text-center py-6 text-sm text-muted-foreground">Loading...</p>
          ) : recentRecords.length === 0 ? (
            <p className="text-center py-6 text-sm text-muted-foreground">No records yet</p>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-2 font-medium text-xs">Date</th>
                      <th className="text-right py-2 font-medium text-xs">Small</th>
                      <th className="text-right py-2 font-medium text-xs">Large</th>
                      <th className="text-right py-2 font-medium text-xs">Income</th>
                      <th className="text-right py-2 font-medium text-xs">Profit</th>
                      <th className="text-right py-2 font-medium text-xs">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentRecords.map((r) => (
                      <tr key={r.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="py-2.5">{r.record_date}</td>
                        <td className="py-2.5 text-right">{r.small_tanker_count}</td>
                        <td className="py-2.5 text-right">{r.large_tanker_count}</td>
                        <td className="py-2.5 text-right font-medium text-primary">Rs. {Number(r.total_income).toLocaleString()}</td>
                        <td className={`py-2.5 text-right font-medium ${Number(r.net_profit) >= 0 ? "text-success" : "text-destructive"}`}>
                          Rs. {Number(r.net_profit).toLocaleString()}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="flex justify-end gap-0.5">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setViewRecord(r)}>
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/reports`)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(r.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list */}
              <div className="md:hidden space-y-2">
                {recentRecords.map((r) => (
                  <div key={r.id} className="flex items-start justify-between border border-border/50 rounded-lg p-3 hover:bg-muted/30 transition-colors">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{r.record_date}</p>
                      <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                        <span>S:{r.small_tanker_count}</span>
                        <span>L:{r.large_tanker_count}</span>
                      </div>
                      <div className="flex gap-3 mt-1 text-xs">
                        <span className="text-primary font-medium">Rs.{Number(r.total_income).toLocaleString()}</span>
                        <span className={`font-bold ${Number(r.net_profit) >= 0 ? "text-success" : "text-destructive"}`}>
                          Rs.{Number(r.net_profit).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-0.5 flex-shrink-0">
                      <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setViewRecord(r)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => handleDelete(r.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {activities.length === 0 ? (
            <p className="text-center py-6 text-sm text-muted-foreground">No activity yet</p>
          ) : (
            <div className="space-y-0">
              {activities.map((act, i) => (
                <div key={i} className="flex items-start gap-3 py-2.5 border-b border-border/30 last:border-0">
                  <div className="mt-0.5 rounded-full bg-muted p-1.5">
                    <act.icon className="h-3 w-3 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground">{act.label}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {new Date(act.date).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sticky Add Record FAB for mobile */}
      <div className="md:hidden fixed bottom-20 right-4 z-40">
        <Button
          size="lg"
          className="h-14 w-14 rounded-full shadow-lg"
          onClick={() => navigate("/daily-entry")}
        >
          <Plus className="h-6 w-6" />
        </Button>
      </div>

      <ViewRecordModal record={viewRecord} open={!!viewRecord} onOpenChange={(open) => !open && setViewRecord(null)} />
    </div>
  );
}
