import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { failure } from './whatsapp-api.service';

const err = (status: number, code?: string) => new HttpErrorResponse({ status, error: code ? { error: { code } } : null });
describe('WhatsApp failure mapping', () => {
  it.each([[409, 'setup_required', 'setup'], [422, 'asset_mismatch', 'mismatch'], [422, 'meta_rejected', 'meta'], [502, 'upstream', 'upstream'], [403, undefined, 'denied'], [500, undefined, 'failed']] as const)('%i %s -> %s', (s, c, want) => expect(failure(err(s, c))).toBe(want));
  it('anything else is a plain failure', () => expect(failure(new Error('x'))).toBe('failed'));
});
