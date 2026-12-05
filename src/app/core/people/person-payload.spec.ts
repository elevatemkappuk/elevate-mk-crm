import { buildPersonUpdatePayload } from './person-payload';
import { PersonListItem } from './people.types';

const baseline: Pick<PersonListItem, 'first_name' | 'last_name' | 'primary_email' | 'mobile' | 'location' | 'age_range' | 'gender'> = {
  first_name: 'Ama', last_name: 'Amoah', primary_email: 'ama@example.com', mobile: '077000001', location: 'Milton Keynes', age_range: '30_34', gender: 'FEMALE',
};

describe('person update payload construction', () => {
  it('includes only changed accessible fields', () => {
    expect(buildPersonUpdatePayload({ first_name: 'Amara', last_name: 'Amoah', primary_email: 'ama@example.com', mobile: '077000001', location: 'Milton Keynes', age_range: '30_34', gender: 'FEMALE' }, baseline)).toEqual({ first_name: 'Amara' });
  });

  it('preserves explicit clears while omitting inaccessible fields', () => {
    expect(buildPersonUpdatePayload({ first_name: 'Ama', last_name: 'Amoah', primary_email: null, mobile: '', location: '', age_range: '', gender: '' }, baseline)).toEqual({ primary_email: null, mobile: '', location: '', age_range: '', gender: '' });
  });
});
