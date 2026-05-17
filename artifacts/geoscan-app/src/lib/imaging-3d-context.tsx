import React, { createContext, useContext, useState, useEffect } from 'react';
import { db } from './firebase';
import { 
  collection, 
  getDocs, 
  doc, 
  getDoc, 
  addDoc, 
  updateDoc,
  query,
  where,
  orderBy
} from 'firebase/firestore';

/**
 * 3D Görüntüleme Veri Yapıları
 * Firestore koleksiyonları: imaging_3d -> scans -> cross_sections, anomalies
 */

export interface CrossSection {
  id: string;
  name: string;
  depth: number; // Metre cinsinden
  width: number;
  length: number;
  imageUrl?: string;
  data: number[][]; // 2D array - raster data
  createdAt: number;
  updatedAt: number;
}

export interface Anomaly {
  id: string;
  type: 'cavity' | 'structure' | 'void' | 'mineral' | 'water'; // Anomali tipi
  name: string;
  position: {
    x: number;
    y: number;
    z: number; // Derinlik
  };
  dimensions: {
    width: number;
    height: number;
    depth: number;
  };
  confidence: number; // 0-100 arası güven skoru
  description?: string;
  metadata?: Record<string, any>;
  createdAt: number;
  updatedAt: number;
}

export interface Scan3D {
  id: string;
  name: string;
  location: string;
  latitude: number;
  longitude: number;
  depth: number; // Maksimum tarama derinliği
  scanType: 'ground_penetrating_radar' | 'magnetometer' | 'satellite' | 'thermal' | 'composite';
  status: 'completed' | 'in_progress' | 'failed';
  crossSections: CrossSection[];
  anomalies: Anomaly[];
  quality: number; // 0-100 arası kalite skoru
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

interface Imaging3DContextType {
  scans: Scan3D[];
  loading: boolean;
  error: string | null;
  
  // Fonksiyonlar
  loadScans: () => Promise<void>;
  loadScan: (scanId: string) => Promise<Scan3D | null>;
  createScan: (scan: Omit<Scan3D, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateScan: (scanId: string, updates: Partial<Scan3D>) => Promise<void>;
  addCrossSection: (scanId: string, section: Omit<CrossSection, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  addAnomaly: (scanId: string, anomaly: Omit<Anomaly, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  getAnomalies: (scanId: string) => Promise<Anomaly[]>;
  getCrossSections: (scanId: string) => Promise<CrossSection[]>;
}

const Imaging3DContext = createContext<Imaging3DContextType | undefined>(undefined);

export function Imaging3DProvider({ children }: { children: React.ReactNode }) {
  const [scans, setScans] = useState<Scan3D[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tüm taramaları yükle
  const loadScans = async () => {
    setLoading(true);
    setError(null);

    try {
      const scansRef = collection(db, 'imaging_3d', 'scans', 'data');
      const q = query(scansRef, orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(q);

      const loadedScans: Scan3D[] = [];

      for (const doc of snapshot.docs) {
        const scanData = doc.data();
        
        // Anomali verilerini yükle
        const anomaliesRef = collection(db, `imaging_3d/scans/${doc.id}/anomalies`);
        const anomaliesSnapshot = await getDocs(anomaliesRef);
        const anomalies = anomaliesSnapshot.docs.map(ad => ({
          id: ad.id,
          ...ad.data()
        })) as Anomaly[];

        // Kesit verilerini yükle
        const sectionsRef = collection(db, `imaging_3d/scans/${doc.id}/cross_sections`);
        const sectionsSnapshot = await getDocs(sectionsRef);
        const crossSections = sectionsSnapshot.docs.map(sd => ({
          id: sd.id,
          ...sd.data()
        })) as CrossSection[];

        loadedScans.push({
          id: doc.id,
          ...scanData,
          anomalies,
          crossSections,
        } as Scan3D);
      }

      setScans(loadedScans);
      console.log(`✅ ${loadedScans.length} tarama yüklendi`);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Taramalar yüklenirken hata oluştu';
      setError(errorMsg);
      console.error('❌ Taramalar yükleme hatası:', err);
    } finally {
      setLoading(false);
    }
  };

  // Tekil tarama yükle
  const loadScan = async (scanId: string): Promise<Scan3D | null> => {
    setLoading(true);
    setError(null);

    try {
      const scanRef = doc(db, 'imaging_3d/scans', scanId);
      const scanSnap = await getDoc(scanRef);

      if (!scanSnap.exists()) {
        throw new Error('Tarama bulunamadı');
      }

      const scanData = scanSnap.data();

      // Anomali ve kesit verilerini yükle
      const anomaliesRef = collection(db, `imaging_3d/scans/${scanId}/anomalies`);
      const anomaliesSnapshot = await getDocs(anomaliesRef);
      const anomalies = anomaliesSnapshot.docs.map(ad => ({
        id: ad.id,
        ...ad.data()
      })) as Anomaly[];

      const sectionsRef = collection(db, `imaging_3d/scans/${scanId}/cross_sections`);
      const sectionsSnapshot = await getDocs(sectionsRef);
      const crossSections = sectionsSnapshot.docs.map(sd => ({
        id: sd.id,
        ...sd.data()
      })) as CrossSection[];

      const scan: Scan3D = {
        id: scanId,
        ...scanData,
        anomalies,
        crossSections,
      } as Scan3D;

      console.log('✅ Tarama yüklendi:', scan.name);
      return scan;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Tarama yüklenirken hata oluştu';
      setError(errorMsg);
      console.error('❌ Tarama yükleme hatası:', err);
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Yeni tarama oluştur
  const createScan = async (scan: Omit<Scan3D, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    setLoading(true);
    setError(null);

    try {
      const scansRef = collection(db, 'imaging_3d/scans/data');
      const now = Date.now();

      const newScan = {
        ...scan,
        createdAt: now,
        updatedAt: now,
      };

      const docRef = await addDoc(scansRef, newScan);
      console.log('✅ Yeni tarama oluşturuldu:', docRef.id);
      
      // Yerel state'i güncelle
      await loadScans();
      
      return docRef.id;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Tarama oluşturulurken hata oluştu';
      setError(errorMsg);
      console.error('❌ Tarama oluşturma hatası:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Taramayı güncelle
  const updateScan = async (scanId: string, updates: Partial<Scan3D>) => {
    setLoading(true);
    setError(null);

    try {
      const scanRef = doc(db, 'imaging_3d/scans', scanId);
      
      const updateData = {
        ...updates,
        updatedAt: Date.now(),
      };

      await updateDoc(scanRef, updateData);
      console.log('✅ Tarama güncellendi:', scanId);
      
      // Yerel state'i güncelle
      await loadScans();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Tarama güncellenirken hata oluştu';
      setError(errorMsg);
      console.error('❌ Tarama güncelleme hatası:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Taramaya kesit ekle
  const addCrossSection = async (scanId: string, section: Omit<CrossSection, 'id' | 'createdAt' | 'updatedAt'>) => {
    setLoading(true);
    setError(null);

    try {
      const sectionsRef = collection(db, `imaging_3d/scans/${scanId}/cross_sections`);
      const now = Date.now();

      const newSection = {
        ...section,
        createdAt: now,
        updatedAt: now,
      };

      const docRef = await addDoc(sectionsRef, newSection);
      console.log('✅ Kesit eklendi:', docRef.id);
      
      await loadScans();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Kesit eklenirken hata oluştu';
      setError(errorMsg);
      console.error('❌ Kesit ekleme hatası:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Taramaya anomali ekle
  const addAnomaly = async (scanId: string, anomaly: Omit<Anomaly, 'id' | 'createdAt' | 'updatedAt'>) => {
    setLoading(true);
    setError(null);

    try {
      const anomaliesRef = collection(db, `imaging_3d/scans/${scanId}/anomalies`);
      const now = Date.now();

      const newAnomaly = {
        ...anomaly,
        createdAt: now,
        updatedAt: now,
      };

      const docRef = await addDoc(anomaliesRef, newAnomaly);
      console.log('✅ Anomali eklendi:', docRef.id);
      
      await loadScans();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Anomali eklenirken hata oluştu';
      setError(errorMsg);
      console.error('❌ Anomali ekleme hatası:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Taramanın anomalilerini getir
  const getAnomalies = async (scanId: string): Promise<Anomaly[]> => {
    try {
      const anomaliesRef = collection(db, `imaging_3d/scans/${scanId}/anomalies`);
      const snapshot = await getDocs(anomaliesRef);
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Anomaly[];
    } catch (err) {
      console.error('❌ Anomaliler getirme hatası:', err);
      return [];
    }
  };

  // Taramanın kesitlerini getir
  const getCrossSections = async (scanId: string): Promise<CrossSection[]> => {
    try {
      const sectionsRef = collection(db, `imaging_3d/scans/${scanId}/cross_sections`);
      const snapshot = await getDocs(sectionsRef);
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CrossSection[];
    } catch (err) {
      console.error('❌ Kesitler getirme hatası:', err);
      return [];
    }
  };

  return (
    <Imaging3DContext.Provider
      value={{
        scans,
        loading,
        error,
        loadScans,
        loadScan,
        createScan,
        updateScan,
        addCrossSection,
        addAnomaly,
        getAnomalies,
        getCrossSections,
      }}
    >
      {children}
    </Imaging3DContext.Provider>
  );
}

export function useImaging3D() {
  const context = useContext(Imaging3DContext);
  if (context === undefined) {
    throw new Error('useImaging3D, Imaging3DProvider içinde kullanılmalıdır');
  }
  return context;
}

export default Imaging3DProvider;
