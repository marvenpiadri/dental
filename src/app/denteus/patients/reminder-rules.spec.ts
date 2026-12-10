import { messageLink, reminderLink, whatsappNumber } from './reminder-rules';

describe('whatsappNumber', () => {
  it('turns local Moroccan numbers into international ones', () => {
    expect(whatsappNumber('06 12 34 56 78')).toBe('212612345678');
    expect(whatsappNumber('0612-345678')).toBe('212612345678');
  });
  it('keeps numbers that already carry a country code', () => {
    expect(whatsappNumber('+212 612345678')).toBe('212612345678');
    expect(whatsappNumber('00212612345678')).toBe('212612345678');
    expect(whatsappNumber('+33 6 12 34 56 78')).toBe('33612345678');
  });
  it('rejects what cannot be a phone number', () => {
    for (const bad of ['', '123', 'abc', '06123']) expect(whatsappNumber(bad)).toBeNull();
  });
});

describe('reminderLink', () => {
  it('encodes the message', () => {
    expect(reminderLink('0612345678', 'Hi & bye')).toBe('https://wa.me/212612345678?text=Hi%20%26%20bye');
  });
  it('is null without a usable number', () => {
    expect(reminderLink('12', 'x')).toBeNull();
  });
});

describe('messageLink', () => {
  it('blocks a patient who declined, allows the rest', () => {
    expect(messageLink({ phone: '0612345678', whatsappConsent: 'declined' }, 'hi')).toBeNull();
    expect(messageLink({ phone: '0612345678' }, 'hi')).toContain('https://wa.me/212612345678');
    expect(messageLink({ phone: '0612345678', whatsappConsent: 'granted' }, 'hi')).not.toBeNull();
  });
});

describe('a patient without a phone number', () => {
  it('has no WhatsApp number and no link, and does not throw', () => {
    expect(whatsappNumber(undefined)).toBeNull();
    expect(whatsappNumber(null)).toBeNull();
    expect(messageLink({}, 'hello')).toBeNull();
  });
});
