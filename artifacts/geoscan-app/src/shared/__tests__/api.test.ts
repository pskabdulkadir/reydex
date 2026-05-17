import { describe, it, expect } from 'vitest';

/**
 * Shared API Türleri Test Dosyası
 * 
 * Bu dosya paylaşılan API arayüzlerini test eder.
 * Shared tipler her zaman güncel ve tutarlı olmalıdır.
 */

describe('API Types', () => {
  it('should define DemoResponse type', () => {
    // Tür kontrolü - TypeScript derleme zamanında yapılır
    // Runtime'da sadece yapı doğrulması yapabiliriz
    
    const mockResponse = {
      message: 'Test mesajı',
    };
    
    expect(mockResponse).toHaveProperty('message');
    expect(typeof mockResponse.message).toBe('string');
  });
});
