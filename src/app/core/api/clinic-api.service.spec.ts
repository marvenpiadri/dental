import { toDentist } from './clinic-api.service';

describe('toDentist (unit)', () => {
  it('shows the stored photo through the authorized file address, and none when there is no file', () => {
    const url = (id: string) => `/v1/files/${id}/content`;
    expect(toDentist({ id: 'd1', name: 'Dr A', photoFileId: 'f9' }, url).photo).toBe('/v1/files/f9/content');
    expect(toDentist({ id: 'd1', name: 'Dr A', photoFileId: null }, url).photo).toBeUndefined();
  });
});
