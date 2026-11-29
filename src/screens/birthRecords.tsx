import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  fatherAgeDistribution,
  fatherAgeFigures,
  firstBirthSharesFromHer,
  groupFatherAges,
  groupMotherAges,
  mostCommonFatherAge,
  mostCommonMotherAge,
  motherAgeDistribution,
  overallFatherAges,
  overallMotherAges,
} from '../model/parents.ts';
import { Bar, Body, Card, Heading, Row, SegmentedChoice } from '../ui/components.tsx';
import { pct } from '../ui/format.ts';
import { space, useTheme } from '../ui/theme.ts';

/** Whose side of the first-births table is shown: his (fathers' ages, with the mothers' ages for them) or hers. */
export type PointOfView = 'his' | 'hers';

interface PlotBar {
  key: string;
  name: string;
  percent: number;
  /** The age (or group) of the person whose age was chosen on the page: it is highlighted. */
  highlighted: boolean;
}

/** The two choices of a switch, the grouped one first, or the detailed one first when `detailFirst`. */
function inOrder<T>(detailFirst: boolean | undefined, grouped: T, detailed: T): T[] {
  return detailFirst ? [detailed, grouped] : [grouped, detailed];
}

const SOURCE_NOTE_HIS =
  "These are shares of the 1.3 million US first births in 2025 with a recorded father age. A first birth is the mother's first child, and the father may already have children. They describe who had a first birth. They are not the chance for one man or one woman, which would need population counts by age.";

const SOURCE_NOTE_HERS =
  "The share of mothers is out of all 1.4 million US first births in 2025. The other figures use the 1.3 million with a recorded father age. A first birth is the mother's first child, and the father may already have children. They describe who had a first birth. They are not the chance for one woman or one man, which would need population counts by age.";

/**
 * The first-births table (NCHS 2025) for a pair of ages, from his side or from hers. Both sides show the same two
 * panels, the father's and the mother's, and differ in which is on top and in the plot below: from his side the father's
 * panel is first and the plot is the ages of the mothers for fathers of his age; from hers the mother's panel is first
 * and the plot is the ages of the fathers for mothers of her age. Both ages are given, so either side can show the pair.
 *
 * An age of null means all ages. For him that shows all the male data: the most common age of fathers at a first
 * birth, and a plot of every father's age. For her it is the same for mothers. The plot below the panels then
 * follows the person whose age is all (from his side with his age all, the plot is of fathers, and so on).
 */
export function BirthRecords({
  his,
  her,
  pov,
  detailFirst,
}: {
  /** His age, or null for all ages. */
  his: number | null;
  /** Her age, or null for all ages. */
  her: number | null;
  pov: PointOfView;
  /**
   * Start on the most detailed view of each plot, and list it first: only the one age (not the age group), and
   * individual years (not five-year groups). Without it the groups come first and are the start.
   */
  detailFirst?: boolean;
}) {
  if (pov === 'his') {
    return his === null ? <AllFathersView her={her} detailFirst={detailFirst} /> : <FromHisSide his={his} her={her} detailFirst={detailFirst} />;
  }
  return her === null ? <AllMothersView his={his} detailFirst={detailFirst} /> : <FromHerSide his={his} her={her} detailFirst={detailFirst} />;
}

function FromHisSide({ his, her, detailFirst }: { his: number; her: number | null; detailFirst?: boolean }) {
  // The plot of mothers' ages: his age group (his age and two years either side) or only his exact age, and her age
  // as five-year groups or as individual years.
  const [group, setGroup] = useState<'group' | 'exact'>(detailFirst ? 'exact' : 'group');
  const [shownAs, setShownAs] = useState<'groups' | 'years'>(detailFirst ? 'years' : 'groups');
  const dist = motherAgeDistribution(his, group === 'group' ? 2 : 0);
  const groupFrom = Math.max(18, his - 2);
  const groupTo = Math.min(86, his + 2);
  const bars: PlotBar[] =
    shownAs === 'groups'
      ? groupMotherAges(dist.shares).map((g) => ({ key: g.label, name: g.label, percent: g.percent, highlighted: her !== null && g.fromAge <= her && her <= g.toAge }))
      : dist.shares.map((x) => ({
          key: String(x.motherAge),
          name: x.motherAge === 17 ? '17 or under' : x.motherAge === 50 ? '50 or over' : String(x.motherAge),
          percent: x.percent,
          highlighted: her !== null && x.motherAge === her,
        }));
  return (
    <>
      <FatherPanel his={his} />
      {her === null ? <AllMothersPanel /> : <MotherPanel her={her} />}
      <Heading>
        {group === 'group' ? `Ages of mothers when the father is ${dist.fromAge} to ${dist.toAge}` : `Ages of mothers when the father is ${his}`}
      </Heading>
      <SegmentedChoice
        label="Which fathers?"
        value={group}
        onChange={(v) => setGroup(v as 'group' | 'exact')}
        options={inOrder(detailFirst, { value: 'group', label: `His age group (${groupFrom} to ${groupTo})` }, { value: 'exact', label: `Only age ${his}` })}
      />
      <SegmentedChoice
        label="Ages of mothers shown as"
        value={shownAs}
        onChange={(v) => setShownAs(v as 'groups' | 'years')}
        options={inOrder(detailFirst, { value: 'groups', label: 'Her age group (5-year groups)' }, { value: 'years', label: 'Individual years' })}
      />
      <AgePlot
        bars={bars}
        total={dist.total}
        empty={`No first births with a father aged ${his} were recorded.`}
        unit={shownAs === 'groups' ? 'five-year group' : 'age'}
        mother
        highlightName={her === null ? undefined : shownAs === 'groups' ? 'Her age group' : 'Her age'}
        highlightNote={shownAs === 'groups' ? 'her age group' : 'her age'}
      />
      <Body muted>{SOURCE_NOTE_HIS}</Body>
    </>
  );
}

function FromHerSide({ his, her, detailFirst }: { his: number | null; her: number; detailFirst?: boolean }) {
  // The plot of fathers' ages: her age group (her age and two years either side) or only her exact age, and his age
  // as five-year groups or as individual years.
  const [group, setGroup] = useState<'group' | 'exact'>(detailFirst ? 'exact' : 'group');
  const [shownAs, setShownAs] = useState<'groups' | 'years'>(detailFirst ? 'years' : 'groups');
  const dist = fatherAgeDistribution(her, group === 'group' ? 2 : 0);
  const groupFrom = Math.max(18, her - 2);
  const groupTo = Math.min(50, her + 2);
  const bars: PlotBar[] =
    shownAs === 'groups'
      ? groupFatherAges(dist.shares).map((g) => ({ key: g.label, name: g.label, percent: g.percent, highlighted: his !== null && g.fromAge <= his && his <= g.toAge }))
      : dist.shares.map((x) => ({
          key: String(x.fatherAge),
          name: x.fatherAge === 17 ? '17 or under' : String(x.fatherAge),
          percent: x.percent,
          highlighted: his !== null && x.fatherAge === his,
        }));
  return (
    <>
      <MotherPanel her={her} />
      {his === null ? <AllFathersPanel /> : <FatherPanel his={his} />}
      <Heading>
        {group === 'group' ? `Ages of fathers when the mother is ${dist.fromAge} to ${dist.toAge}` : `Ages of fathers when the mother is ${her}`}
      </Heading>
      <SegmentedChoice
        label="Which mothers?"
        value={group}
        onChange={(v) => setGroup(v as 'group' | 'exact')}
        options={inOrder(detailFirst, { value: 'group', label: `Her age group (${groupFrom} to ${groupTo})` }, { value: 'exact', label: `Only age ${her}` })}
      />
      <SegmentedChoice
        label="Ages of fathers shown as"
        value={shownAs}
        onChange={(v) => setShownAs(v as 'groups' | 'years')}
        options={inOrder(detailFirst, { value: 'groups', label: 'His age group (5-year groups)' }, { value: 'years', label: 'Individual years' })}
      />
      <AgePlot
        bars={bars}
        total={dist.total}
        empty={`No first births to mothers aged ${her} with a recorded father age.`}
        unit={shownAs === 'groups' ? 'five-year group' : 'age'}
        highlightName={his === null ? undefined : shownAs === 'groups' ? 'His age group' : 'His age'}
        highlightNote={shownAs === 'groups' ? 'his age group' : 'his age'}
      />
      <Body muted>{SOURCE_NOTE_HERS}</Body>
    </>
  );
}

/**
 * The father's panel: where his age sits among fathers at a first birth (the share aged his age or older, and exactly his
 * age) and the most common mother age for fathers of his age. The mother's panel below is its counterpart.
 */
function FatherPanel({ his }: { his: number }) {
  const t = useTheme();
  const o = fatherAgeFigures(his);
  return (
    <Card>
      <Heading>{`Fathers aged ${his} at a first birth`}</Heading>
      <Text accessibilityRole="header" style={{ fontSize: 36, fontWeight: '800', color: t.text }}>
        {pct(o.fatherAgeOrOlderShare)}
      </Text>
      <Body>{`of fathers at a first birth were aged ${his} or older. ${pct(o.fatherAgeShare)} were exactly ${his}.`}</Body>
      {o.commonMother ? (
        <Body muted>
          {`For men aged ${his}, the most common mother age is ${o.commonMother.age}${o.commonMother.age === 50 ? ' or older' : ''}: ${pct(o.commonMother.percent)} of first births to men aged ${his} (${o.commonMother.births.toLocaleString()} of ${o.fatherAgeBirths.toLocaleString()}).`}
        </Body>
      ) : (
        <Body muted>{`No first births with a father aged ${his} were recorded.`}</Body>
      )}
    </Card>
  );
}

/**
 * The mother's panel: where her age sits among mothers at a first birth (the share aged her age or older, and exactly
 * her age) and the most common father age for mothers of her age. The father's panel is its counterpart.
 */
function MotherPanel({ her }: { her: number }) {
  const t = useTheme();
  const o = firstBirthSharesFromHer(her);
  // Mothers aged 50 are "50 or over" in the table, so there is no exact share for them.
  const olderText = her === 50 ? 'were aged 50 or older.' : `were aged ${her} or older. ${pct(o.motherAgeShare)} were exactly ${her}.`;
  return (
    <Card>
      <Heading>{`Mothers aged ${her} at a first birth`}</Heading>
      <Text accessibilityRole="header" style={{ fontSize: 36, fontWeight: '800', color: t.text }}>
        {pct(o.motherAgeOrOlderShare)}
      </Text>
      <Body>{`of first-time mothers ${olderText}`}</Body>
      {o.commonFather ? (
        <Body muted>
          {`For mothers aged ${her}, the most common father age is ${o.commonFather.age === 17 ? '17 or under' : o.commonFather.age}: ${pct(o.commonFather.percent)} of first births to mothers aged ${her} with a recorded father age (${o.commonFather.births.toLocaleString()} of ${o.motherAgeKnownFatherBirths.toLocaleString()}).`}
        </Body>
      ) : (
        <Body muted>{`No first births to mothers aged ${her} with a recorded father age.`}</Body>
      )}
    </Card>
  );
}

/** All fathers: the whole of the male data, with her age (or all ages) for the mother's panel. */
function AllFathersView({ her, detailFirst }: { her: number | null; detailFirst?: boolean }) {
  return (
    <>
      <AllFathersPanel />
      {her === null ? <AllMothersPanel /> : <MotherPanel her={her} />}
      <OverallPlot who="fathers" detailFirst={detailFirst} />
      <Body muted>{SOURCE_NOTE_HIS}</Body>
    </>
  );
}

/** All mothers: the whole of the female data, with his age (or all ages) for the father's panel. */
function AllMothersView({ his, detailFirst }: { his: number | null; detailFirst?: boolean }) {
  return (
    <>
      <AllMothersPanel />
      {his === null ? <AllFathersPanel /> : <FatherPanel his={his} />}
      <OverallPlot who="mothers" detailFirst={detailFirst} />
      <Body muted>{SOURCE_NOTE_HERS}</Body>
    </>
  );
}

/** "17 or under" for the first row of the table, otherwise the age. */
const ageName = (age: number): string => (age === 17 ? '17 or under' : String(age));

/** Which age is most common for a father to have a first child, from all the first births with a recorded father age. */
function AllFathersPanel() {
  const t = useTheme();
  const m = mostCommonFatherAge();
  return (
    <Card>
      <Heading>Fathers at a first birth, all ages</Heading>
      <Text accessibilityRole="header" style={{ fontSize: 36, fontWeight: '800', color: t.text }}>
        {ageName(m.age)}
      </Text>
      <Body>{`is the most common age of fathers at a first birth: ${pct(m.percent)} of first births with a recorded father age (${m.births.toLocaleString()} of ${m.total.toLocaleString()}).`}</Body>
    </Card>
  );
}

/** Which age is most common for a mother to have a first child, from all first births. */
function AllMothersPanel() {
  const t = useTheme();
  const m = mostCommonMotherAge();
  return (
    <Card>
      <Heading>Mothers at a first birth, all ages</Heading>
      <Text accessibilityRole="header" style={{ fontSize: 36, fontWeight: '800', color: t.text }}>
        {m.age === 50 ? '50 or over' : ageName(m.age)}
      </Text>
      <Body>{`is the most common age of mothers at a first birth: ${pct(m.percent)} of all first births (${m.births.toLocaleString()} of ${m.total.toLocaleString()}).`}</Body>
    </Card>
  );
}

/**
 * The plot of every age: the share of first births at each age of the fathers (or of the mothers), the whole of the male
 * (or the female) data, with the most common age or group highlighted. Shown in five-year groups or individual years.
 */
function OverallPlot({ who, detailFirst }: { who: 'fathers' | 'mothers'; detailFirst?: boolean }) {
  const [shownAs, setShownAs] = useState<'groups' | 'years'>(detailFirst ? 'years' : 'groups');
  const mothers = who === 'mothers';
  const all = mothers ? overallMotherAges() : overallFatherAges();
  const plain: PlotBar[] = mothers
    ? overallMotherAges().shares.map((x) => ({ key: String(x.motherAge), name: x.motherAge === 50 ? '50 or over' : ageName(x.motherAge), percent: x.percent, highlighted: false }))
    : overallFatherAges().shares.map((x) => ({ key: String(x.fatherAge), name: ageName(x.fatherAge), percent: x.percent, highlighted: false }));
  const grouped: PlotBar[] = mothers
    ? groupMotherAges(overallMotherAges().shares).map((g) => ({ key: g.label, name: g.label, percent: g.percent, highlighted: false }))
    : groupFatherAges(overallFatherAges().shares).map((g) => ({ key: g.label, name: g.label, percent: g.percent, highlighted: false }));
  const base = shownAs === 'groups' ? grouped : plain;
  const top = Math.max(...base.map((x) => x.percent));
  const bars = base.map((x) => ({ ...x, highlighted: x.percent === top }));
  return (
    <>
      <Heading>{`Ages of ${who} at a first birth`}</Heading>
      <SegmentedChoice
        label={`Ages of ${who} shown as`}
        value={shownAs}
        onChange={(v) => setShownAs(v as 'groups' | 'years')}
        options={inOrder(detailFirst, { value: 'groups', label: '5-year groups' }, { value: 'years', label: 'Individual years' })}
      />
      <AgePlot
        bars={bars}
        total={all.total}
        empty="No first births were recorded."
        unit={shownAs === 'groups' ? 'five-year group' : 'age'}
        mother={mothers}
        highlightName={shownAs === 'groups' ? 'The most common group' : 'The most common age'}
        highlightNote="most common"
      />
    </>
  );
}

/** One bar for each age or group: the share of the births counted, scaled to the largest, with one highlighted. */
function AgePlot(props: {
  bars: PlotBar[];
  total: number;
  empty: string;
  unit: string;
  /** True when the bars are mothers' ages (the label says "Mother aged"), otherwise fathers'. */
  mother?: boolean;
  /** Named in the sentence above the bars. Left out when nothing is highlighted. */
  highlightName?: string;
  highlightNote: string;
}) {
  const t = useTheme();
  if (props.total === 0) return <Body muted>{props.empty}</Body>;
  const top = Math.max(...props.bars.map((x) => x.percent));
  const who = props.mother ? 'Mother' : 'Father';
  const byAge = props.unit === 'age';
  return (
    <>
      <Body muted>
        {`${props.total.toLocaleString()} first births. Each bar is the share of those births with a ${who.toLowerCase()} ${byAge ? 'of that age' : 'in that five-year group'}, and the bars are scaled to the most common ${byAge ? 'age' : 'group'}.${props.highlightName ? ` ${props.highlightName} is highlighted.` : ''}`}
      </Body>
      <View style={{ gap: space.sm }}>
        {props.bars.map((x) => (
          <View key={x.key} style={{ gap: 2 }}>
            <Row label={x.name} note={x.highlighted ? props.highlightNote : undefined} value={pct(x.percent)} />
            <Bar
              value={top === 0 ? 0 : (100 * x.percent) / top}
              color={x.highlighted ? t.accent : undefined}
              label={`${who} aged ${x.name}: ${pct(x.percent)} of these first births`}
            />
          </View>
        ))}
      </View>
    </>
  );
}
