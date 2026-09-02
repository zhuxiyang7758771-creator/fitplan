import { useState } from 'react';
import { Card, Segmented } from '@/components/ui';
import { CardioForm, StrengthForm } from '@/components/WorkoutForm';

type Tab = 'cardio' | 'strength';

export default function AddWorkout() {
  const [tab, setTab] = useState<Tab>('cardio');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { label: '有氧运动', value: 'cardio' },
          { label: '力量训练', value: 'strength' },
        ]}
      />
      <Card>
        {tab === 'cardio' ? <CardioForm /> : <StrengthForm />}
      </Card>
    </div>
  );
}
