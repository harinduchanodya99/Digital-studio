import { useEffect, useState } from "react";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import type { ContentItem, SiteSettings } from "./types";

export function useContent(collectionName: "services" | "pricing" | "portfolio", publicOnly = true) {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(Boolean(db));
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(Boolean(db));
    if (!db) {
      setItems([]);
      setLoading(false);
      return;
    }
    const contentQuery = publicOnly
      ? query(collection(db, collectionName), where("enabled", "==", true))
      : query(collection(db, collectionName));
    return onSnapshot(
      contentQuery,
      (snapshot) => {
        setItems(
          snapshot.docs
            .map((item) => ({ id: item.id, ...(item.data() as Omit<ContentItem, "id">) }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
        );
        setError("");
        setLoading(false);
      },
      (reason) => {
        setError(reason.message);
        setLoading(false);
      },
    );
  }, [collectionName, publicOnly]);

  return { items, loading, error };
}

export function usePublicSettings(initial: SiteSettings) {
  const [settings, setSettings] = useState(initial);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, "settings", "public"),
      (snapshot) => {
        setSettings({ ...initial, ...(snapshot.exists() ? (snapshot.data() as Partial<SiteSettings>) : {}) });
        setError("");
      },
      (reason) => setError(reason.message),
    );
  }, [initial]);

  return { settings, error };
}

export async function getAllContent(collectionName: string) {
  if (!db) throw new Error("Firebase is not configured.");
  const snapshot = await getDocs(query(collection(db, collectionName), orderBy("order")));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}
