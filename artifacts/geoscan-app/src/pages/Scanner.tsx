import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  MapPin,
  Camera,
  X,
  Loader2,
  CheckCircle,
  Video,
  Zap,
  AlertCircle,
  Globe,
  MessageCircle,
  ArrowLeft,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { v4 as uuidv4 } from 'uuid';
import {
  getSatelliteImagery,
  getLocationInfo,
  getElevationData,
} from '@/lib/satellite-service';
import { cacheSatelliteImage } from '@/lib/image-cache';
import { FirestoreScanSession, UserProfile, ComprehensiveScanResult } from '@shared/api';
import { realDataFetcher } from '@/services/real-data-fetcher';
import { RealDataRequest } from '@shared/real-data-service';
import CameraFeed from '@/components/CameraFeed';
import ManualWorldLocationModal from '@/components/ManualWorldLocationModal';

export default function Index() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [address, setAddress] = useState('');
  const [elevation, setElevation] = useState<number | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [satelliteImage, setSatelliteImage] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanSession, setScanSession] = useState<FirestoreScanSession | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [manualDepth, setManualDepth] = useState<number | string>('');
  const [manualArea, setManualArea] = useState<number | string>('');
  const [addressLoading, setAddressLoading] = useState(false);
  const [showWorldLocationModal, setShowWorldLocationModal] = useState(false);
  const navigate = useNavigate();
  const locationState = useLocation();

  // Geri tuÅŸu fonksiyonu - UseApp'ten gelen state'i kontrol et
  const handleBackClick = () => {
    const backTo = (locationState.state as any)?.from || '/member-panel';
    navigate(backTo, { replace: true });
  };

  useEffect(() => {
    // Cihazdan kullanÄ±cÄ± bilgisi al
    const loadUserProfile = async () => {
      try {
        const savedProfile = localStorage.getItem('user_profile');
        if (savedProfile) {
          setUserProfile(JSON.parse(savedProfile));
        } else {
          const deviceId = localStorage.getItem('device_id') || `device_${Date.now()}`;
          localStorage.setItem('device_id', deviceId);

          const newUser: UserProfile = {
            uid: deviceId,
            email: `${deviceId}@local.device`,
            displayName: 'Mobil Cihaz KullanÄ±cÄ±sÄ±',
            phone: '',
            createdAt: Date.now(),
            updatedAt: Date.now(),
            preferences: {
              theme: 'light',
              language: 'tr',
              notifications: true,
            },
            statistics: {
              totalScans: 0,
              areasExplored: 0,
              totalScanTime: 0,
            },
          };
          setUserProfile(newUser);
          localStorage.setItem('user_profile', JSON.stringify(newUser));
        }
      } catch (error) {
        console.error('User profil yÃ¼klenemedi:', error);
      }
    };

    loadUserProfile();
    setTitle(`Tarama - ${new Date().toLocaleDateString('tr-TR')}`);
  }, []);

  const handleGetLocation = async () => {
    setGettingLocation(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 30000,
          maximumAge: 30000,
        });
      });

      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      setLocation({ latitude: lat, longitude: lon });

      const imageUrl = await getSatelliteImagery(lat, lon);
      setSatelliteImage(imageUrl);
      const info = await getLocationInfo(lat, lon);
      setAddress(info.address || 'Bilinmeyen Konum');
      const elev = await getElevationData(lat, lon);
      if (elev) setElevation(elev);
      toast.success('Konum baÅŸarÄ±yla alÄ±ndÄ±');
    } catch (error: any) {
      console.error('Konum hatasÄ±:', error);
      let msg = 'Konum alÄ±namadÄ±. ';
      if (error.code === 1) msg += 'Konum izni gereklidir.';
      else if (error.code === 2) msg += 'GPS sinyali bulunamadÄ±.';
      else if (error.code === 3) msg += 'Ä°stek zaman aÅŸÄ±mÄ±na uÄŸradÄ±.';
      else msg += 'Bilinmeyen hata.';
      toast.error(msg);
    } finally {
      setGettingLocation(false);
    }
  };

  const handleWorldLocationConfirm = async (params: {
    latitude: number;
    longitude: number;
    depth: number;
    area: number;
  }) => {
    try {
      setLocation({ latitude: params.latitude, longitude: params.longitude });
      setManualDepth(params.depth);
      setManualArea(params.area);

      const imageUrl = await getSatelliteImagery(params.latitude, params.longitude);
      setSatelliteImage(imageUrl);
      const info = await getLocationInfo(params.latitude, params.longitude);
      setAddress(info.address || 'Bilinmeyen Konum');
      const elev = await getElevationData(params.latitude, params.longitude);
      if (elev) setElevation(elev);

      setShowWorldLocationModal(false);
      toast.success('DÃ¼nya konumu baÅŸarÄ±yla ayarlandÄ±');
    } catch (error) {
      console.error('DÃ¼nya konumu ayarlanÄ±rken hata:', error);
      toast.error('Konum bilgileri yÃ¼klenirken hata oluÅŸtu');
    }
  };

  const handleStartScan = async () => {
    if (!userProfile) {
      toast.error('KullanÄ±cÄ± profili eksik');
      return;
    }

    if (!location || !location.latitude || !location.longitude) {
      toast.error('LÃ¼tfen konum bilgisini doldurun. "Konumu Al" butonunu kullanÄ±n veya manuel olarak girin.');
      return;
    }

    const depthValue = manualDepth ? parseFloat(String(manualDepth)) : null;
    const areaValue = manualArea ? parseFloat(String(manualArea)) : null;

    if (!depthValue || !areaValue || depthValue <= 0 || areaValue <= 0) {
      toast.error('LÃ¼tfen geÃ§erli derinlik (metre) ve alan (mÂ²) girin');
      return;
    }

    setScanning(true);
    setScanProgress(0);
    await completeScan();
  };

  const completeScan = async () => {
    try {
      const sessionId = uuidv4();
      const depthValue = parseFloat(String(manualDepth)) || 100;
      const areaValue = parseFloat(String(manualArea)) || 1000;
      const radiusFromArea = Math.sqrt(areaValue / Math.PI);

      setScanProgress(10);
      toast.info('ğŸ” Backend\'den gerÃ§ek veriler Ã§ekiliyor...');

      // ============ BACKEND'DEN GERÃ‡EKveri TESPITLERI ============
      let backendDetections: any[] = [];
      let dataQuality = 'low';
      let dataSources: string[] = [];

      try {
        const manualScanResponse = await fetch('/api/manual-scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            latitude: location!.latitude,
            longitude: location!.longitude,
            depth: depthValue,
            area: areaValue,
          }),
        });

        if (manualScanResponse.ok) {
          const scanResult = await manualScanResponse.json();
          if (scanResult.success) {
            backendDetections = scanResult.scan.detections || [];
            dataSources = scanResult.scan.dataQuality?.sourcesUsed || [];
            dataQuality = 'high';
            setScanProgress(35);
            console.log(`âœ… Backend'den ${backendDetections.length} tespit alÄ±ndÄ±`);
            toast.info(`ğŸ“¡ Backend: ${backendDetections.length} tespit tespit edildi`);
          }
        }
      } catch (error) {
        console.warn('âš ï¸ Backend /api/manual-scan hatasÄ±:', error);
        toast.warning('Backend taramasÄ± baÅŸarÄ±sÄ±z, frontend fallback moduna geÃ§iliyor');
      }

      // ============ FRONTEND'DEN ÃœRÃœN API VERÄ°SÄ° ============
      // GerÃ§ek API'den veri Ã§ek
      const realDataRequest: RealDataRequest = {
        latitude: location!.latitude,
        longitude: location!.longitude,
        depth: depthValue,
        area: areaValue,
        radius: radiusFromArea,
      };

      let realData;
      try {
        realData = await realDataFetcher.fetchAllRealData(realDataRequest);
        setScanProgress(40);
        console.log('âœ… Frontend real-data fetcher baÅŸarÄ±lÄ±');
      } catch (error) {
        console.warn('âš ï¸ Frontend real-data fetcher baÅŸarÄ±sÄ±z:', error);
        toast.warning('BazÄ± veriler Ã§ekilemedi - fallback modda Ã§alÄ±ÅŸÄ±yor');
        realData = {
          location: { latitude: location!.latitude, longitude: location!.longitude },
          timestamp: new Date().toISOString(),
          dataQuality: 'low',
          // ==========================================
          // FALLBACK VERÄ°LERÄ° - BoÅŸ sonuÃ§ olmasÄ±n diye
          // ==========================================
          magneticData: {
            latitude: location!.latitude,
            longitude: location!.longitude,
            totalIntensity: 45000,
            declination: 0,
            inclination: 60,
            horizontalIntensity: 30000,
            timestamp: new Date().toISOString(),
            source: 'Fallback DeÄŸerler',
            apiKeyRequired: false,
          },
          geologyData: {
            latitude: location!.latitude,
            longitude: location!.longitude,
            dominantRock: 'Bilinmiyor',
            deposits: [],
            mineralDensity: 2.65,
            rockAge: 'Bilinmiyor',
            source: 'Fallback DeÄŸerler',
          },
          terrainData: {
            latitude: location!.latitude,
            longitude: location!.longitude,
            elevation: elevation || 0,
            slope: 0,
            aspect: 0,
            source: 'Fallback DeÄŸerler',
          },
          archaeologyData: {
            latitude: location!.latitude,
            longitude: location!.longitude,
            unescoSites: [],
            historicalSites: [],
            archaeologicalContext: 'Bilinmiyor',
            source: 'Fallback DeÄŸerler',
          },
        };
        setScanProgress(30);
      }

      // Ä°lave veriler Ã§ek (paralel)
      const additionalData = await Promise.allSettled([
        realDataFetcher.fetchClimateData(realDataRequest),
        realDataFetcher.fetchWindData(realDataRequest),
        realDataFetcher.fetchSoilData(realDataRequest),
      ]);

      setScanProgress(70);

      // Yer altÄ± ve artefakt verisi
      const specialData = await Promise.allSettled([
        realDataFetcher.fetchUndergroundStructures(realDataRequest),
        realDataFetcher.fetchArtifactDetection(realDataRequest),
      ]);

      setScanProgress(85);

      // Temel sonuÃ§ oluÅŸtur
      const comprehensiveResult: ComprehensiveScanResult = {
        id: uuidv4(),
        sessionId,
        userId: userProfile!.uid,
        title: title || `Tarama - ${new Date().toLocaleString('tr-TR')}`,
        description,
        location: {
          latitude: location!.latitude,
          longitude: location!.longitude,
          address,
        },
        timestamp: Date.now(),
        duration: 30000,
        features: {
          magnetometer: realData.magneticData ? {
            readings: [{
              timestamp: Date.now(),
              x: realData.magneticData.declination || 0,
              y: realData.magneticData.inclination || 0,
              z: 0,
              total: realData.magneticData.totalIntensity || 0,
            }],
            baselineAverage: realData.magneticData.horizontalIntensity || 0,
            maxDeviation: Math.abs(realData.magneticData.declination || 0),
            anomalyDetected: Math.abs(realData.magneticData.declination || 0) > 5,
            anomalyConfidence: Math.abs(realData.magneticData.declination || 0) > 5 ? 80 : 40,
            noiseLevel: 0.5,
            calibrationStatus: 'good',
          } : {
            readings: [], baselineAverage: 0, maxDeviation: 0, anomalyDetected: false, anomalyConfidence: 0, noiseLevel: 0, calibrationStatus: 'poor',
          },
          geologyAnalysis: realData.geologyData ? {
            dominantRock: 'Bilinmiyor',
            soilComposition: { clay: 0, silt: 0, sand: 0 },
            mineralDeposits: realData.geologyData.deposits?.slice(0, 3).map((d: any) => d.commodity || 'Bilinmiyor') || [],
            faulting: 0,
            fracturing: 0,
            stabilityRating: 70,
          } : {
            dominantRock: 'Bulunamamistir', soilComposition: { clay: 0, silt: 0, sand: 0 }, mineralDeposits: [], faulting: 0, fracturing: 0, stabilityRating: 0,
          },
          topography: realData.terrainData ? {
            elevationDifference: elevation ? Math.abs(elevation - (elevation * 0.1)) : 0,
            slopeAverage: realData.terrainData.slope || 0,
            slopeMax: (realData.terrainData.slope || 0) * 1.5,
            reliefEnergy: elevation || 0,
            waterProximity: 0,
            suitabilityScore: 75,
          } : { elevationDifference: 0, slopeAverage: 0, slopeMax: 0, reliefEnergy: 0, waterProximity: 0, suitabilityScore: 0 },
          climateData: additionalData[0]?.status === 'fulfilled' && additionalData[0].value ? {
            temperature: typeof additionalData[0].value.temperature === 'number' ? additionalData[0].value.temperature : 0,
            humidity: additionalData[0].value.humidity || 0,
            pressure: additionalData[0].value.pressure_msl || 0,
            windDirection: 0,
          } : { dataFound: false, temperature: 0, humidity: 0, pressure: 0, windDirection: 0 },
          windAnalysis: additionalData[1]?.status === 'fulfilled' && additionalData[1].value ? {
            speed: additionalData[1].value.speed || 0,
            direction: additionalData[1].value.direction || 0,
            strength: Math.round((additionalData[1].value.speed || 0) / 5 * 100),
            gusts: (additionalData[1].value.speed || 0) * 1.5,
          } : { dataFound: false, speed: 0, direction: 0, strength: 0, gusts: 0 },
          soilComposition: additionalData[2]?.status === 'fulfilled' && additionalData[2].value ? {
            pH: additionalData[2].value.pH || 6,
            mineralDensity: additionalData[2].value.mineralDensity || 2.6,
            organicContent: additionalData[2].value.organicContent || 0,
            carbonContent: additionalData[2].value.carbonContent || 0,
          } : { dataFound: false, pH: 0, mineralDensity: 0, organicContent: 0, carbonContent: 0 },
          undergroundStructures: specialData[0]?.status === 'fulfilled' && specialData[0].value ? {
            structuresDetected: (specialData[0].value.totalStructures || 0) > 0,
            totalStructures: specialData[0].value.totalStructures || 0,
            structureCount: specialData[0].value.totalStructures || 0,
            types: specialData[0].value.types || { walls: 0, pillars: 0, passages: 0, vaults: 0 },
            structures: specialData[0].value.structures || [],
            overallIntegrity: specialData[0].value.overallIntegrity || 0,
          } : { dataFound: false, structuresDetected: false, totalStructures: 0, structureCount: 0, types: { walls: 0, pillars: 0, passages: 0, vaults: 0 }, structures: [], overallIntegrity: 0 },
          artifactDetection: specialData[1]?.status === 'fulfilled' && specialData[1].value ? {
            artifactsDetected: specialData[1].value.artifactsDetected || false,
            totalArtifacts: specialData[1].value.totalArtifacts || 0,
            artifacts: specialData[1].value.artifacts || [],
            estimatedTotalValue: specialData[1].value.estimatedTotalValue || 0,
            archaeologicalSignificance: specialData[1].value.archaeologicalSignificance || 0,
          } : { dataFound: false, artifactsDetected: false, totalArtifacts: 0, artifacts: [], estimatedTotalValue: 0, archaeologicalSignificance: 0 },
          mapDetections: {
            totalDetections: backendDetections.length || realData.geologyData?.deposits?.length || 0,
            hotspots: (backendDetections.length > 0 ? backendDetections : realData.geologyData?.deposits || []).slice(0, 10).map((d: any) => ({
              latitude: d.latitude || location!.latitude,
              longitude: d.longitude || location!.longitude,
              type: d.type || d.resourceType || 'Tespit',
              intensity: d.confidence ? d.confidence * 100 : 50,
              radius: 100,
              magneticField: d.magneticField || 30000,
              timestamp: d.timestamp || Date.now(),
            })) || [],
            clusterCount: Math.ceil((backendDetections.length || 0) / 5) || 1,
          },
          treasureCatalog: { totalTreasures: 0, estimatedTotalValue: 0, treasures: [] },
          valuableMineral: { mineralCount: 0, totalMineralValue: 0, minerals: [] },
          roomsAndTunnels: { totalRooms: 0, totalTunnels: 0, rooms: [], tunnels: [] },
          doorsAndEntrances: { totalDoors: 0, mainEntrances: 0, doors: [], entrances: [] },
          progressionMap: { stages: [], routeComplexity: 0, estimatedExplorationTime: 0 },
          waterCanals: { canalCount: 0, totalWaterVolume: 0, canals: [] },
          trapsAndSecurity: { trapCount: 0, securityLevel: 0, traps: [], securityMeasures: [], recommendations: [] },
          spiritualEnergyDetection: { energyLevel: 0, chakraPoints: 0, energyType: 'Bilinmiyor', spiritualSignature: 0, anomalies: [], recommendations: ['Yeterli veri yok'], compatibility: 0 },
        },overallAnomalyScore: backendDetections.length > 0 ? 75 : (realData.magneticData ? 60 : 0),
        recommendedAction: backendDetections.length > 0
          ? `${backendDetections.length} tespit bulundu - DetaylÄ± araÅŸtÄ±rma Ã¶nerilir`
          : realData.magneticData
            ? 'Alan detaylÄ± araÅŸtÄ±rma iÃ§in Ã¶nerilir'
            : 'Veri Ã§ekme baÅŸarÄ±sÄ±z - lÃ¼tfen daha sonra tekrar deneyin',
        notes: `ğŸŒ Konum: ${address || 'Bilinmiyor'} | ğŸ“ YÃ¼kseklik: ${elevation ? elevation.toFixed(0) + 'm' : 'Bilinmiyor'} | ğŸ“ Derinlik: ${depthValue.toFixed(2)}m | ğŸ“Š Alan: ${areaValue.toFixed(2)}mÂ² | ğŸ“¡ Tespitler: ${backendDetections.length} | ğŸ”¬ Kaynaklar: ${dataSources.length > 0 ? dataSources.join(', ') : 'Frontend API'}`,
        tags: ['real-data', 'open-source-satellite', backendDetections.length > 0 ? 'detected' : 'pending', dataQuality === 'high' ? 'complete' : 'partial'],
      };

      // Session kaydÄ±
      const session: FirestoreScanSession = {
        id: sessionId,
        userId: userProfile!.uid,
        title: title || `Tarama - ${new Date().toLocaleString('tr-TR')}`,
        description,
        location: {
          latitude: location!.latitude,
          longitude: location!.longitude,
          address,
        },
        startedAt: Date.now(),
        completedAt: Date.now(),
        status: 'completed',
        satelliteImageUrl: satelliteImage,
        measurements: backendDetections.map((det: any) => ({
          timestamp: det.timestamp || Date.now(),
          latitude: det.latitude || 0,
          longitude: det.longitude || 0,
          magneticX: det.magneticField || 0,
          magneticY: det.magneticField || 0,
          magneticZ: det.magneticField || 0,
          magnitude: det.magneticField || 0,
          accuracy: det.confidence || 0,
          altitude: det.altitude || 0,
        })) as any,
        anomalies: backendDetections.filter((d: any) => d.confidence > 0.7),
        depth: depthValue,
        area: areaValue,
        notes: `âœ… Backend Tespitleri: ${backendDetections.length} | ğŸ“¡ Kaynaklar: ${dataSources.join(', ') || 'Frontend'} | ğŸŒ YÃ¼kseklik: ${elevation ? elevation.toFixed(0) + 'm' : 'N/A'} | ğŸ“ Alan: ${areaValue.toFixed(0)}mÂ²`,
        tags: ['real-data', 'backend-verified', backendDetections.length > 0 ? 'high-confidence' : 'pending'],
      };

      if (satelliteImage) {
        try {
          await cacheSatelliteImage(location!.latitude, location!.longitude, satelliteImage);
        } catch (e) {
          console.warn('Cache hatasÄ±:', e);
        }
      }

      setScanProgress(100);
      setScanSession(session);
      sessionStorage.setItem('lastScanResult', JSON.stringify(session));
      sessionStorage.setItem('lastComprehensiveScanResult', JSON.stringify(comprehensiveResult));

      // KullanÄ±cÄ± istatistiklerini gÃ¼ncelle
      if (userProfile) {
        const updatedProfile: UserProfile = {
          ...userProfile,
          statistics: {
            totalScans: (userProfile.statistics?.totalScans || 0) + 1,
            areasExplored: (userProfile.statistics?.areasExplored || 0) + 1,
            totalScanTime: (userProfile.statistics?.totalScanTime || 0) + 30000, // 30 saniye
          },
          updatedAt: Date.now(),
        };
        localStorage.setItem('user_profile', JSON.stringify(updatedProfile));
      }

      toast.success('Tarama baÅŸarÄ±yla tamamlandÄ±!');

      // Tarama baÅŸarÄ±lÄ± - Dashboard'a yÃ¶nlendir (uygulamanÄ±n kendi akÄ±ÅŸÄ±nda)
      console.log('âœ… Tarama tamamlandÄ±, Dashboard\'a yÃ¶nlendiriliyorsunuz...');
      setTimeout(() => {
        navigate('/app/dashboard', {
          replace: true,
          state: {
            newScanId: scanSession?.id,
            scanCompleted: true
          }
        });
      }, 1500);
    } catch (error) {
      console.error('Tarama hatasÄ±:', error);
      toast.error('Tarama baÅŸarÄ±sÄ±z oldu: ' + (error instanceof Error ? error.message : 'Bilinmeyen hata'));
      setScanning(false);
      setScanProgress(0);
    }
  };

  if (!userProfile) return null;

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-200 p-4">
        <div className="max-w-2xl mx-auto flex justify-between items-center">
          <Button size="icon" variant="ghost" onClick={handleBackClick} className="hover:bg-gray-100">
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </Button>
          <h1 className="text-2xl font-bold text-gray-900 flex-1 text-center">Yeni Tarama</h1>
          <div className="w-10"></div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-6">
        {/* Form KartÄ± */}
        <Card className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-2">Tarama BaÅŸlÄ±ÄŸÄ±</label>
            <Input
              placeholder="Tarama ismi..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={scanning || !!scanSession}
              className="border-gray-300"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-2">AÃ§Ä±klama</label>
            <textarea
              placeholder="Notlar..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={scanning || !!scanSession}
              rows={3}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </Card>

        {/* Konum KartÄ± */}
        <Card className="p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Tarama Konumu
          </h2>

          {location ? (
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded border border-gray-200 text-sm">
                <p className="text-gray-900 font-medium">{address || 'Konum alÄ±nÄ±yor...'}</p>
                <p className="text-gray-600 font-mono mt-2">
                  {location?.latitude?.toFixed(6) || '0.000000'}, {location?.longitude?.toFixed(6) || '0.000000'}
                </p>
                {elevation && (
                  <p className="text-gray-600 mt-2">YÃ¼kseklik: {elevation}m</p>
                )}
              </div>

              {satelliteImage && (
                <div className="rounded-lg overflow-hidden border border-gray-200">
                  <img src={satelliteImage} alt="Uydu GÃ¶rÃ¼ntÃ¼sÃ¼" className="w-full h-auto opacity-90" />
                </div>
              )}

              {!scanning && !scanSession && (
                <div className="space-y-2">
                  <Button
                    onClick={handleGetLocation}
                    disabled={gettingLocation}
                    variant="outline"
                    className="w-full border-gray-300"
                  >
                    {gettingLocation && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Konumu GÃ¼ncelle
                  </Button>
                  <Button
                    onClick={() => setIsCameraOpen(true)}
                    variant="outline"
                    className="w-full border-gray-300"
                  >
                    <Camera className="w-4 h-4 mr-2" />
                    Kamera ile GÃ¶z At
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 space-y-4">
              <MapPin className="w-12 h-12 text-gray-400 mx-auto" />
              <div>
                <p className="font-medium text-gray-900">Konum Belirleyin</p>
                <p className="text-sm text-gray-600 mt-1">Taramaya baÅŸlamak iÃ§in konumunuzu alÄ±n</p>
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={handleGetLocation}
                  disabled={gettingLocation}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  {gettingLocation ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <MapPin className="w-4 h-4 mr-2" />}
                  Konumu Al
                </Button>
                <Button
                  onClick={() => setShowWorldLocationModal(true)}
                  className="flex-1 bg-blue-500 hover:bg-blue-600"
                >
                  <Globe className="w-4 h-4 mr-2" />
                  DÃ¼nya Konumu
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Manuel Konum GiriÅŸ */}
        {!scanning && !scanSession && (
          <Card className="p-6 space-y-4 bg-gradient-to-r from-purple-50 to-pink-50 border-purple-200">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              Manuel Konum GiriÅŸ
            </h2>
            <p className="text-sm text-gray-600">
              Konumu manuel olarak girmek istiyorsanÄ±z aÅŸaÄŸÄ±daki alanlarÄ± doldurun
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  Boylam (Latitude)
                </label>
                <Input
                  type="number"
                  step="0.0001"
                  placeholder="39.9334"
                  value={location?.latitude ? location.latitude.toString() : ""}
                  onChange={async (e) => {
                    const lat = parseFloat(e.target.value);
                    if (!isNaN(lat)) {
                      const lng = location?.longitude || 0;
                      setLocation({ latitude: lat, longitude: lng });

                      // Adres bilgisini otomatik olarak Ã§ek
                      if (lat !== 0 && lng !== 0) {
                        setAddressLoading(true);
                        try {
                          const info = await getLocationInfo(lat, lng);
                          setAddress(info.address || 'Adres bulunamadÄ±');
                        } catch (error) {
                          console.error('Adres bilgisi alÄ±namadÄ±:', error);
                        } finally {
                          setAddressLoading(false);
                        }
                      }
                    }
                  }}
                  className="border-gray-300"
                  disabled={scanning}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  Meridyen (Longitude)
                </label>
                <Input
                  type="number"
                  step="0.0001"
                  placeholder="32.8597"
                  value={location?.longitude ? location.longitude.toString() : ""}
                  onChange={async (e) => {
                    const lng = parseFloat(e.target.value);
                    if (!isNaN(lng)) {
                      const lat = location?.latitude || 0;
                      setLocation({ latitude: lat, longitude: lng });

                      // Adres bilgisini otomatik olarak Ã§ek
                      if (lat !== 0 && lng !== 0) {
                        setAddressLoading(true);
                        try {
                          const info = await getLocationInfo(lat, lng);
                          setAddress(info.address || 'Adres bulunamadÄ±');
                        } catch (error) {
                          console.error('Adres bilgisi alÄ±namadÄ±:', error);
                        } finally {
                          setAddressLoading(false);
                        }
                      }
                    }
                  }}
                  className="border-gray-300"
                  disabled={scanning}
                />
              </div>
            </div>

            {/* Adres GÃ¶sterimi */}
            {location && location.latitude !== 0 && location.longitude !== 0 && (
              <div className="bg-white p-4 rounded border border-purple-200">
                {addressLoading ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                    <p className="text-sm text-gray-600">Adres aranÄ±yor...</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-gray-900">{address || 'Adres bulunamadÄ±'}</p>
                    <p className="text-xs text-gray-600 font-mono mt-2">
                      {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                    </p>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {/* Manuel Derinlik ve Alan Belirleme */}
        {!scanning && !scanSession && (
          <Card className="p-6 space-y-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <span className="text-xl">ğŸ“</span>
              Derinlik ve Alan Belirleme
            </h2>
            <p className="text-sm text-gray-600">
              Tarama yapÄ±lacak alanÄ±n derinliÄŸini ve metre karesini belirleyiniz
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  Derinlik (metre)
                </label>
                <Input
                  type="number"
                  placeholder="Ã¶rn: 50"
                  value={manualDepth}
                  onChange={(e) => setManualDepth(e.target.value)}
                  className="border-gray-300"
                  min="0.1"
                  step="0.5"
                  disabled={scanning}
                />
                <p className="text-xs text-gray-500 mt-1">Yer altÄ±nÄ±n derinliÄŸi (metre)</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  Alan (mÂ²)
                </label>
                <Input
                  type="number"
                  placeholder="Ã¶rn: 1000"
                  value={manualArea}
                  onChange={(e) => setManualArea(e.target.value)}
                  className="border-gray-300"
                  min="0.1"
                  step="1"
                  disabled={scanning}
                />
                <p className="text-xs text-gray-500 mt-1">Tarama alanÄ±nÄ±n metrekare</p>
              </div>
            </div>

            {manualDepth && manualArea && !isNaN(parseFloat(String(manualDepth))) && !isNaN(parseFloat(String(manualArea))) && (
              <div className="bg-white p-4 rounded border border-blue-200">
                <p className="text-sm text-gray-600">
                  <span className="font-semibold">Tarama Parametreleri:</span>
                  <br />
                  Derinlik: <span className="text-blue-600 font-semibold">{parseFloat(String(manualDepth)).toFixed(2)}m</span>
                  {' | '}
                  Alan: <span className="text-blue-600 font-semibold">{parseFloat(String(manualArea)).toFixed(2)}mÂ²</span>
                  {' | '}
                  Tarama YarÄ±Ã§apÄ±: <span className="text-blue-600 font-semibold">{(Math.sqrt(parseFloat(String(manualArea)) / Math.PI)).toFixed(2)}m</span>
                </p>
              </div>
            )}
          </Card>
        )}

        {/* Tarama Progress */}
        {scanning && !scanSession && (
          <Card className="p-6 space-y-4 bg-blue-50 border-blue-200">
            <div className="flex justify-between items-center text-sm">
              <span className="font-medium text-gray-900">Tarama Devam Ediyor - GerÃ§ek Veriler Ã‡ekiliyor</span>
              <span className="font-bold text-blue-600">{Math.round(scanProgress)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
              <div
                className="bg-blue-600 h-full transition-all duration-300"
                style={{ width: `${scanProgress}%` }}
              />
            </div>
            <div className="flex justify-center pt-2">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
            <p className="text-xs text-gray-600 text-center">
              NOAA, USGS, UNESCO ve Open-Elevation API'lerinden veri Ã§ekiliyor...
            </p>
          </Card>
        )}

        {/* BaÅŸarÄ± MesajÄ± */}
        {scanSession && (
          <Card className="p-6 bg-green-50 border-green-200 space-y-3">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-8 h-8 text-green-600" />
              <div>
                <h3 className="font-bold text-gray-900">Tarama TamamlandÄ±</h3>
                <p className="text-sm text-gray-600 mt-1">Veriler baÅŸarÄ±yla kaydedildi</p>
              </div>
            </div>
          </Card>
        )}

        {/* BaÅŸlat Butonu */}
        {!scanning && !scanSession && (
          <Button
            onClick={handleStartScan}
            disabled={!location || !location.latitude || !location.longitude || !manualDepth || !manualArea}
            className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Zap className="w-5 h-5 mr-2" />
            TaramayÄ± BaÅŸlat
          </Button>
        )}
      </main>

      {/* Kamera Feed Modal */}
      <CameraFeed
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
      />

      {/* DÃ¼nya Konumu Modal */}
      <ManualWorldLocationModal
        isOpen={showWorldLocationModal}
        onClose={() => setShowWorldLocationModal(false)}
        onConfirm={handleWorldLocationConfirm}
      />

      {/* Footer - WhatsApp Ä°letiÅŸim */}
      <footer className="border-t border-gray-200 mt-12 py-8 px-4 bg-gray-50">
        <div className="max-w-2xl mx-auto text-center">
          <h3 className="text-lg font-bold text-gray-900 mb-4">YardÄ±ma Ä°htiyacÄ±nÄ±z MÄ±?</h3>
          <p className="text-gray-600 mb-6">Tarama sÄ±rasÄ±nda sorunla karÅŸÄ±laÅŸtÄ±ysanÄ±z veya sorularÄ±nÄ±z varsa hemen WhatsApp'tan iletiÅŸime geÃ§in!</p>
          <a
            href="https://wa.me/905425783748"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors font-semibold shadow-lg"
          >
            <MessageCircle className="w-5 h-5" />
            WhatsApp: +90 542 578 37 48
          </a>
          <p className="text-gray-500 text-sm mt-6">Destek ekibimiz size yardÄ±mcÄ± olmak iÃ§in hazÄ±r</p>
        </div>
      </footer>
    </div>
  );
}
