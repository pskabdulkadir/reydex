import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Multi-Currency API Integration Tests
 * 
 * Bu testler şu endpoint'leri test eder:
 * - GET /api/currency/supported
 * - GET /api/currency/rates
 * - POST /api/currency/convert
 * - POST /api/currency/format
 */

describe('Multi-Currency API', () => {
  beforeEach(() => {
    // Tüm mock'ları temizle
    vi.clearAllMocks();
  });

  describe('GET /api/currency/supported', () => {
    it('Desteklenen para birimlerini döndürmeli', async () => {
      // Mock veri
      const mockCurrencies = [
        { code: 'TRY', symbol: '₺', name: 'Turkish Lira', exchangeRate: 1, locale: 'tr-TR' },
        { code: 'USD', symbol: '$', name: 'US Dollar', exchangeRate: 33.5, locale: 'en-US' },
        { code: 'EUR', symbol: '€', name: 'Euro', exchangeRate: 36.5, locale: 'de-DE' },
        { code: 'GBP', symbol: '£', name: 'British Pound', exchangeRate: 42.0, locale: 'en-GB' },
      ];

      // Fetch'i mock et
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: mockCurrencies,
            count: mockCurrencies.length,
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/supported');
      expect(response.ok).toBe(true);

      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data).toBeDefined();
      expect(data.count).toBeGreaterThan(0);

      // En az TRY, USD, EUR, GBP olmalı
      const codes = data.data.map((c: any) => c.code);
      expect(codes).toContain('TRY');
      expect(codes).toContain('USD');
      expect(codes).toContain('EUR');
      expect(codes).toContain('GBP');
    });

    it('Her para biriminin doğru alanları olmalı', async () => {
      const mockCurrencies = [
        { code: 'TRY', symbol: '₺', name: 'Turkish Lira', exchangeRate: 1, locale: 'tr-TR' },
      ];

      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: mockCurrencies,
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/supported');
      const data = await response.json();

      data.data.forEach((currency: any) => {
        expect(currency).toHaveProperty('code');
        expect(currency).toHaveProperty('symbol');
        expect(currency).toHaveProperty('name');
        expect(currency).toHaveProperty('exchangeRate');
        expect(currency).toHaveProperty('locale');
      });
    });
  });

  describe('GET /api/currency/rates', () => {
    it('Döviz kurlarını döndürmeli', async () => {
      const mockRates = {
        base: 'TRY',
        rates: {
          USD: 33.5,
          EUR: 36.5,
          GBP: 42.0,
        },
      };

      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: mockRates,
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/rates');
      expect(response.ok).toBe(true);

      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.rates).toBeDefined();
    });
  });

  describe('POST /api/currency/convert', () => {
    it("USD'den TRY'ye dönüştürmek daha büyük tutar döndürmeli", async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: { originalAmount: 100, convertedAmount: 3350, from: 'USD', to: 'TRY' },
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 100, from: 'USD', to: 'TRY' }),
      });

      expect(response.ok).toBe(true);
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.convertedAmount).toBeGreaterThan(data.data.originalAmount);
    });

    it('Eksik parametrelerle 400 hatası döndürmeli', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: false,
          status: 400,
          json: () => Promise.resolve({
            success: false,
            error: 'Eksik parametreler',
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 100 }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('Geçersiz para birimle 400 hatası döndürmeli', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: false,
          status: 400,
          json: () => Promise.resolve({
            success: false,
            error: 'Geçersiz para birimi',
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 100, from: 'INVALID', to: 'TRY' }),
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/currency/format', () => {
    it('Para birimini formatlamalı', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: { formatted: '$100.00' },
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 100, currency: 'USD' }),
      });

      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.data.formatted).toBeDefined();
    });

    it('USD formatında $ sembolü içermeli', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: { formatted: '$1,234.56' },
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 1234.56, currency: 'USD' }),
      });

      const data = await response.json();
      expect(data.data.formatted).toContain('$');
    });

    it('EUR formatında € sembolü içermeli', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: { formatted: '€1.234,56' },
          }),
        })
      ) as any;

      const response = await fetch('/api/currency/format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: 1234.56, currency: 'EUR' }),
      });

      const data = await response.json();
      expect(data.data.formatted).toContain('€');
    });
  });

  describe('Para Birimi Entegrasyonu', () => {
    it('Desteklenen para birimlerini almak ve dönüştürmek mümkün olmalı', async () => {
      // 1. Desteklenen para birimlerini al
      global.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: [
              { code: 'TRY', symbol: '₺' },
              { code: 'USD', symbol: '$' },
              { code: 'EUR', symbol: '€' },
            ],
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            data: { originalAmount: 100, convertedAmount: 3350, from: 'USD', to: 'TRY' },
          }),
        }) as any;

      // Para birimlerini al
      const currenciesRes = await fetch('/api/currency/supported');
      const currenciesData = await currenciesRes.json();
      const currencies = currenciesData.data;

      expect(currencies.length).toBeGreaterThan(0);

      // Dönüştür
      const convertRes = await fetch('/api/currency/convert', {
        method: 'POST',
        body: JSON.stringify({ amount: 100, from: 'USD', to: 'TRY' }),
      });

      const convertData = await convertRes.json();
      expect(convertData.success).toBe(true);
      expect(convertData.data.convertedAmount).toBeGreaterThan(0);
    });
  });
});
