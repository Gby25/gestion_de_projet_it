import { pool } from '../../config/db';

export const SUPPORTED_COUNTRIES = {
  CM: { name: 'Cameroun', currency_code: 'XAF', currency_symbol: 'FCFA', tax_rate: 19.25 },
  FR: { name: 'France', currency_code: 'EUR', currency_symbol: '€', tax_rate: 20 },
  SN: { name: 'Sénégal', currency_code: 'XOF', currency_symbol: 'FCFA', tax_rate: 18 },
  CI: { name: 'Côte d’Ivoire', currency_code: 'XOF', currency_symbol: 'FCFA', tax_rate: 18 },
  BE: { name: 'Belgique', currency_code: 'EUR', currency_symbol: '€', tax_rate: 21 },
  MA: { name: 'Maroc', currency_code: 'MAD', currency_symbol: 'DH', tax_rate: 20 },
  CH: { name: 'Suisse', currency_code: 'CHF', currency_symbol: 'CHF', tax_rate: 8.1 },
  US: { name: 'États-Unis', currency_code: 'USD', currency_symbol: '$', tax_rate: 0 },
  GB: { name: 'Royaume-Uni', currency_code: 'GBP', currency_symbol: '£', tax_rate: 20 },
  CA: { name: 'Canada', currency_code: 'CAD', currency_symbol: '$', tax_rate: 5 },
} as const;

export type PlatformCountryCode = keyof typeof SUPPORTED_COUNTRIES;

export interface PlatformCountry {
  country_code: PlatformCountryCode;
  name: string;
  currency_code: string;
  currency_symbol: string;
  tax_rate: number;
}

export async function ensurePlatformSettingsSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS platform_settings (
      setting_key VARCHAR(100) PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(
    `INSERT INTO platform_settings (setting_key, setting_value)
     VALUES ('country_code', 'CM')
     ON CONFLICT (setting_key) DO NOTHING`
  );
}

export async function getPlatformCountry(): Promise<PlatformCountry> {
  await ensurePlatformSettingsSchema();
  const result = await pool.query(
    `SELECT setting_value FROM platform_settings WHERE setting_key = 'country_code'`
  );
  const storedCode = result.rows[0]?.setting_value as string | undefined;
  const countryCode = storedCode && storedCode in SUPPORTED_COUNTRIES
    ? storedCode as PlatformCountryCode
    : 'CM';
  return {
    country_code: countryCode,
    ...SUPPORTED_COUNTRIES[countryCode],
  };
}

export async function savePlatformCountry(value: unknown): Promise<PlatformCountry | null> {
  if (typeof value !== 'string' || !(value in SUPPORTED_COUNTRIES)) {
    return null;
  }
  const countryCode = value as PlatformCountryCode;
  await ensurePlatformSettingsSchema();
  await pool.query(
    `INSERT INTO platform_settings (setting_key, setting_value, updated_at)
     VALUES ('country_code', $1, NOW())
     ON CONFLICT (setting_key)
     DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW()`,
    [countryCode]
  );
  return {
    country_code: countryCode,
    ...SUPPORTED_COUNTRIES[countryCode],
  };
}
