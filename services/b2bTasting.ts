/**
 * Retired direct database intake. Kept only for compatibility with older
 * imports. Public submissions must use the guarded public inquiry endpoint
 * (services/publicInquiry.ts), or the explicit email fallback.
 */
export interface B2BTastingRequestInput {
  company: string;
  contactRole: string;
  email: string;
  deliveryAddress: string;
  locale: string;
}

/** @deprecated Use the guarded public inquiry flow. Never bypass Turnstile. */
export async function createB2BTastingRequest(_input: B2BTastingRequestInput): Promise<void> {
  throw new Error('Denne eldre henvendelsesmetoden er avsluttet. Bruk kontaktskjemaet på Doña Anna.');
}
