import { MagneticReading, CalibrationData } from "@shared/magnetometer";

export class NoiseFilter {
  private filteredValue = 0;
  private readonly alpha: number;

  constructor(alpha: number = 0.1) {
    this.alpha = alpha;
  }

  filter(input: number): number {
    this.filteredValue = this.filteredValue + this.alpha * (input - this.filteredValue);
    return this.filteredValue;
  }

  reset(): void {
    this.filteredValue = 0;
  }
}

export function calculateTotalMagneticField(x: number, y: number, z: number): number {
  return Math.sqrt(x * x + y * y + z * z);
}

export class CalibrationManager {
  private calibrationData: CalibrationData | null = null;
  private readings: number[] = [];

  startCalibration(): void {
    this.readings = [];
  }

  addReading(magneticStrength: number): void {
    this.readings.push(magneticStrength);
  }

  completeCalibration(): CalibrationData {
    if (this.readings.length === 0) {
      throw new Error("Kalibrasyon icin hic veri yok");
    }

    const baseline = this.readings.reduce((a, b) => a + b, 0) / this.readings.length;
    this.calibrationData = {
      baseline,
      calibratedAt: Date.now(),
      readings: this.readings.length,
    };
    return this.calibrationData;
  }

  getCalibrationData(): CalibrationData | null {
    return this.calibrationData;
  }

  setCalibrationData(data: CalibrationData): void {
    this.calibrationData = data;
  }

  calculateAnomaly(magneticStrength: number): number {
    if (!this.calibrationData) return magneticStrength;
    return magneticStrength - this.calibrationData.baseline;
  }
}

export async function readMagnetometer(): Promise<MagneticReading | null> {
  if (typeof window === "undefined") return null;
  if (!("ondevicemotion" in window) && !("ondeviceorientation" in window)) return null;

  return new Promise((resolve) => {
    let settled = false;

    const cleanup = () => {
      window.removeEventListener("devicemotion", motionHandler as EventListener);
      window.removeEventListener("deviceorientation", orientationHandler as EventListener);
    };

    const finalize = (x: number, y: number, z: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      cleanup();
      const total = calculateTotalMagneticField(x, y, z);
      resolve({
        x: parseFloat((x || 0).toFixed(2)),
        y: parseFloat((y || 0).toFixed(2)),
        z: parseFloat((z || 0).toFixed(2)),
        total: parseFloat(total.toFixed(2)),
        timestamp: Date.now(),
      });
    };

    const motionHandler = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;
      finalize(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
    };

    const orientationHandler = (event: DeviceOrientationEvent) => {
      if (event.alpha == null && event.beta == null && event.gamma == null) return;
      finalize(event.beta ?? 0, event.gamma ?? 0, event.alpha ?? 0);
    };

    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(null);
    }, 1500);

    window.addEventListener("devicemotion", motionHandler as EventListener, { passive: true });
    window.addEventListener("deviceorientation", orientationHandler as EventListener, { passive: true });
  });
}

export async function getRealMagneticData(): Promise<MagneticReading> {
  const reading = await readMagnetometer();
  if (!reading) {
    throw new Error("Manyetometre/devicemotion verisi alinamadi");
  }
  return reading;
}

export function detectAnomaly(currentStrength: number, baselineStrength: number, threshold: number = 10): boolean {
  return Math.abs(currentStrength - baselineStrength) > threshold;
}

export function saveCalibrationData(data: CalibrationData): void {
  localStorage.setItem("magnetometer_calibration", JSON.stringify(data));
}

export function loadCalibrationData(): CalibrationData | null {
  const data = localStorage.getItem("magnetometer_calibration");
  return data ? JSON.parse(data) : null;
}

export function clearCalibrationData(): void {
  localStorage.removeItem("magnetometer_calibration");
}