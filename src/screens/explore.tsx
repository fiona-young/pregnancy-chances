import { useState } from 'react';
import { AdArea } from '../ads/AdArea.tsx';
import { FATHER_MAX, MOTHER_MAX, MOTHER_MIN, FATHER_MIN, suggestedMotherAge } from '../model/parents.ts';
import { Body, Card, Screen, SegmentedChoice, Title } from '../ui/components.tsx';
import { Dropdown } from '../ui/Dropdown.tsx';
import { range } from '../ui/format.ts';
import { BirthRecords } from './birthRecords.tsx';
import type { PointOfView } from './birthRecords.tsx';
import { Footer, TryingContent } from './results.tsx';
import type { ResultProps } from './results.tsx';

const HIS_AGES = range(FATHER_MIN, FATHER_MAX);
const HER_AGES = range(MOTHER_MIN, MOTHER_MAX);

/** The dropdown choice for all ages, first in the list. It is not an age, so it cannot be mistaken for one. */
const ALL = 0;
const HIS_CHOICES = [ALL, ...HIS_AGES];
const HER_CHOICES = [ALL, ...HER_AGES];
const ageChoice = (n: number): string => (n === ALL ? 'All ages' : String(n));

type Data = 'births' | 'conception';

/** His age when the explorer opens, and hers is the most common age of mothers for fathers of that age. */
const START_HIS_AGE = 44;

/**
 * The third path: explore the data, with no questions about a person. A selector at the top chooses which data to look
 * at, like the choice of "for me" or "theoretical" does at the start:
 *
 * - First births (NCHS 2025): from his point of view or from hers, with both his and her age chosen on the page. The
 *   same figures and plots as for a man with no partner, and the same from her side.
 * - Conception: the chances to conceive for any age of hers, the same page as for a woman who is not pregnant.
 *
 * Nothing is saved or sent: the ages and choices are only on this screen.
 */
export function ExploreScreen(props: ResultProps) {
  const [data, setData] = useState<Data>('births');
  const [pov, setPov] = useState<PointOfView>('his');
  // An age is kept apart from the choice of all ages, so choosing all and then an age again, or moving to the conception
  // data (which needs an age), keeps the age that was last chosen.
  const [hisAge, setHisAge] = useState<number>(START_HIS_AGE);
  const [hisAll, setHisAll] = useState(false);
  const [herAge, setHerAge] = useState<number>(() => suggestedMotherAge(START_HIS_AGE));
  const [herAll, setHerAll] = useState(false);
  const his = hisAll ? null : hisAge;
  const her = herAll ? null : herAge;
  return (
    <Screen>
      <Title>Explore the data</Title>
      <Body muted>No questions about you. Choose which data to look at, and change the ages on this page.</Body>
      <SegmentedChoice
        label="Which data?"
        value={data}
        onChange={(v) => setData(v as Data)}
        options={[
          { value: 'births', label: 'First births' },
          { value: 'conception', label: 'Conception' },
        ]}
      />
      {data === 'births' ? (
        <>
          <SegmentedChoice
            label="Whose point of view?"
            value={pov}
            onChange={(v) => setPov(v as PointOfView)}
            options={[
              { value: 'his', label: 'His' },
              { value: 'hers', label: 'Hers' },
            ]}
          />
          <Card>
            <Dropdown
              label="His age"
              value={hisAll ? ALL : hisAge}
              options={HIS_CHOICES}
              format={ageChoice}
              placeholder="Choose his age"
              onChange={(v) => {
                if (v === null) return;
                setHisAll(v === ALL);
                if (v !== ALL) setHisAge(v);
              }}
            />
            <Dropdown
              label="Her age"
              value={herAll ? ALL : herAge}
              options={HER_CHOICES}
              format={ageChoice}
              placeholder="Choose her age"
              onChange={(v) => {
                if (v === null) return;
                setHerAll(v === ALL);
                if (v !== ALL) setHerAge(v);
              }}
            />
          </Card>
          <Body muted>{`His age: ${his ?? 'all ages'}. Her age: ${her ?? 'all ages'}. Shares of US first births in 2025 (NCHS). A first birth is the mother's first child; the father may already have children. These are not the chance for one person.`}</Body>
          {/* One age and individual years first and selected: the detailed view is where exploring starts. */}
          <BirthRecords his={his} her={her} pov={pov} detailFirst />
        </>
      ) : (
        <>
          <Card>
            <Dropdown
              label="Her age"
              value={herAge}
              options={HER_AGES}
              placeholder="Choose her age"
              onChange={(v) => {
                if (v === null) return;
                setHerAge(v);
                setHerAll(false);
              }}
            />
          </Card>
          <Body muted>{`Age ${herAge}, using the typical fertility for that age.`}</Body>
          {/* Keyed by her age, so a new age starts again from the standard rate and the same age to compare with. */}
          <TryingContent key={herAge} age={herAge} currentLabel="her age" />
        </>
      )}
      <AdArea page="explore" />
      <Footer {...props} />
    </Screen>
  );
}
