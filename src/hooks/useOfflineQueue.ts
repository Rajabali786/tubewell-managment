import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

const QUEUE_KEY = "offline_daily_entries";

interface QueuedEntry {
  id: string;
  data: Record<string, any>;
  timestamp: number;
  imageBlob?: string; // base64
  imageName?: string;
}

export function useOfflineQueue() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queueCount, setQueueCount] = useState(0);

  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      syncQueue();
    };
    const goOffline = () => setIsOnline(false);

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    updateCount();

    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const updateCount = () => {
    const queue = getQueue();
    setQueueCount(queue.length);
  };

  const getQueue = (): QueuedEntry[] => {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch {
      return [];
    }
  };

  const addToQueue = useCallback((data: Record<string, any>, imageBlob?: string, imageName?: string) => {
    const queue = getQueue();
    queue.push({ id: crypto.randomUUID(), data, timestamp: Date.now(), imageBlob, imageName });
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    updateCount();
    toast({ title: "Saved offline", description: "Will sync when internet returns." });
  }, []);

  const syncQueue = async () => {
    const queue = getQueue();
    if (queue.length === 0) return;

    let synced = 0;
    const remaining: QueuedEntry[] = [];

    for (const entry of queue) {
      try {
        let meterImagePath: string | null = null;

        if (entry.imageBlob && entry.imageName) {
          const byteString = atob(entry.imageBlob.split(",")[1]);
          const ab = new ArrayBuffer(byteString.length);
          const ia = new Uint8Array(ab);
          for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
          const blob = new Blob([ab], { type: "image/jpeg" });
          const fileName = `${entry.data.record_date}/${Date.now()}.jpg`;
          const { error: uploadError } = await supabase.storage.from("meter-images").upload(fileName, blob);
          if (uploadError) throw uploadError;
          meterImagePath = fileName;
        }

        const { error } = await supabase.from("daily_records").insert({
          ...entry.data,
          meter_image_path: meterImagePath,
        });
        if (error) throw error;
        synced++;
      } catch {
        remaining.push(entry);
      }
    }

    localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
    updateCount();

    if (synced > 0) {
      toast({ title: `Synced ${synced} record(s)`, description: "Offline entries have been saved." });
    }
  };

  return { isOnline, queueCount, addToQueue, syncQueue };
}
